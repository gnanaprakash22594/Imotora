"use client"

import React, { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import {
  firebasePhoneSignIn,
  getFirebasePhoneConfig,
  requestOtp,
  verifyOtpLogin,
} from "@lib/data/customer"

declare global {
  interface Window {
    firebase?: any
    __imotoraRecaptchaVerifier?: any
  }
}

function loadScriptOnce(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof document === "undefined") return resolve()
    const existing = document.querySelector(`script[src="${src}"]`)
    if (existing) {
      if ((existing as any).dataset.loaded === "1") return resolve()
      existing.addEventListener("load", () => resolve())
      existing.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)))
      return
    }
    const script = document.createElement("script")
    script.src = src
    script.async = true
    script.onload = () => {
      script.dataset.loaded = "1"
      resolve()
    }
    script.onerror = () => reject(new Error(`Failed to load ${src}`))
    document.head.appendChild(script)
  })
}

async function ensureFirebaseAuth(config: {
  apiKey: string
  authDomain: string
  projectId: string
  appId?: string
}) {
  await loadScriptOnce("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js")
  await loadScriptOnce("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js")
  const fb = window.firebase
  if (!fb) throw new Error("Firebase SDK failed to initialize")
  if (!fb.apps?.length) {
    fb.initializeApp(config)
  }
  return fb
}

function formatIndianPhoneE164(raw: string): string {
  const digits = raw.replace(/\D/g, "")
  if (raw.trim().startsWith("+")) return `+${digits}`
  if (digits.length === 10) return `+91${digits}`
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`
  return `+${digits}`
}

export default function OtpLogin() {
  const router = useRouter()
  const [step, setStep] = useState<"request" | "verify">("request")
  const [identifier, setIdentifier] = useState("")
  const [destination, setDestination] = useState("")
  const [authChannel, setAuthChannel] = useState<"backend" | "firebase">("backend")
  const [devOtp, setDevOtp] = useState<string | null>(null)
  const [code, setCode] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resendTimer, setResendTimer] = useState(0)

  const confirmationRef = useRef<any>(null)

  useEffect(() => {
    if (resendTimer <= 0) return
    const id = setInterval(() => setResendTimer((t) => Math.max(0, t - 1)), 1000)
    return () => clearInterval(id)
  }, [resendTimer])

  const sendViaFirebasePhone = async (rawPhone: string) => {
    const fbCfg = await getFirebasePhoneConfig()
    if (!fbCfg.configured || !fbCfg.config) {
      return false
    }

    const e164 = formatIndianPhoneE164(rawPhone)
    if (e164.replace(/\D/g, "").length < 10) {
      setError("Please enter a valid 10-digit mobile number.")
      return true
    }

    const fb = await ensureFirebaseAuth(fbCfg.config)
    const auth = fb.auth()

    // Clear any previous reCAPTCHA widget cleanly
    if (window.__imotoraRecaptchaVerifier) {
      try {
        window.__imotoraRecaptchaVerifier.clear()
      } catch {}
      window.__imotoraRecaptchaVerifier = null
    }

    const container = document.getElementById("imotora-recaptcha-container")
    if (container) container.innerHTML = ""

    const verifier = new fb.auth.RecaptchaVerifier("imotora-recaptcha-container", {
      size: "invisible",
    })
    window.__imotoraRecaptchaVerifier = verifier

    const confirmationResult = await auth.signInWithPhoneNumber(e164, verifier)
    confirmationRef.current = confirmationResult
    setAuthChannel("firebase")
    setDestination(e164)
    setDevOtp(null)
    setStep("verify")
    setResendTimer(30)
    return true
  }

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = identifier.trim()
    if (!trimmed) return

    setLoading(true)
    setError(null)

    const isEmail = trimmed.includes("@")

    try {
      // For mobile numbers, use Firebase Phone Auth when configured on Render
      if (!isEmail) {
        const handledByFirebase = await sendViaFirebasePhone(trimmed)
        if (handledByFirebase) {
          setLoading(false)
          return
        }
      }

      // Email OTP (Resend) or fallback backend OTP
      const res = await requestOtp(trimmed)
      setLoading(false)

      if (!res.ok) {
        setError(res.error || "Could not send OTP")
        return
      }

      setAuthChannel("backend")
      setDestination(res.destination || trimmed)
      setDevOtp(res.dev_otp || null)
      setStep("verify")
      setResendTimer(30)
    } catch (err: any) {
      setLoading(false)
      setError(
        err?.message ||
          "Could not send SMS OTP. Check your mobile number or try Email OTP."
      )
    }
  }

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    if (code.trim().length < 6) {
      setError("Please enter the 6-digit OTP code.")
      return
    }
    setLoading(true)
    setError(null)

    try {
      if (authChannel === "firebase" && confirmationRef.current) {
        const credential = await confirmationRef.current.confirm(code.trim())
        const idToken = await credential.user.getIdToken()
        const res = await firebasePhoneSignIn(idToken)
        setLoading(false)
        if (!res.ok) {
          setError(res.error || "Phone sign-in failed.")
          return
        }
        window.location.assign("/account")
        return
      }

      const res = await verifyOtpLogin({
        identifier: destination || identifier,
        code: code.trim(),
      })
      setLoading(false)

      if (!res.ok) {
        setError(res.error || "Invalid OTP code")
        return
      }

      window.location.assign("/account")
    } catch (err: any) {
      setLoading(false)
      setError(
        err?.code === "auth/invalid-verification-code"
          ? "Incorrect 6-digit SMS code. Please check and try again."
          : err?.message || "Invalid or expired OTP code."
      )
    }
  }

  return (
    <div className="w-full space-y-4">
      {/* Invisible reCAPTCHA mount for Firebase Phone Auth */}
      <div id="imotora-recaptcha-container" />

      {step === "request" ? (
        <form onSubmit={handleRequestOtp} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1.5">
              Mobile Number or Email Address
            </label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="+91 98765 43210 or collector@email.com"
              className="w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[var(--imotora-red)] outline-none"
            />
            <p className="mt-1.5 text-[11px] text-zinc-500">
              We&apos;ll send a 6-digit one-time passcode via SMS or Email to sign you in
              instantly.
            </p>
          </div>

          {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="imotora-btn-primary w-full py-2.5 text-sm"
          >
            {loading ? "Sending OTP..." : "Send 6-Digit OTP →"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-4">
          <div className="rounded-lg bg-zinc-50 border border-zinc-200 p-3 text-xs text-zinc-700 flex items-center justify-between gap-2">
            <span>
              OTP sent to <strong className="text-zinc-950">{destination}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setStep("request")
                setCode("")
                setError(null)
              }}
              className="font-bold underline"
              style={{ color: "var(--imotora-red)" }}
            >
              Change
            </button>
          </div>

          {devOtp && (
            <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900 flex items-center justify-between">
              <span>
                Dev Mode OTP:{" "}
                <strong className="font-mono text-sm tracking-widest">{devOtp}</strong>
              </span>
              <button
                type="button"
                onClick={() => setCode(devOtp)}
                className="text-[11px] font-bold underline text-amber-800"
              >
                Auto-fill
              </button>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1.5">
              Enter 6-Digit OTP
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              placeholder="• • • • • •"
              className="w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-center font-mono text-lg font-extrabold tracking-[0.4em] text-zinc-900 focus:border-[var(--imotora-red)] outline-none"
            />
          </div>

          {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}

          <button
            type="submit"
            disabled={loading || code.length < 6}
            className="imotora-btn-primary w-full py-2.5 text-sm disabled:opacity-60"
          >
            {loading ? "Verifying..." : "Verify & Sign In"}
          </button>

          <div className="text-center text-xs text-zinc-500">
            {resendTimer > 0 ? (
              <span>Resend OTP in {resendTimer}s</span>
            ) : (
              <button
                type="button"
                onClick={handleRequestOtp}
                className="font-bold underline text-zinc-900 hover:text-[var(--imotora-red)]"
              >
                Resend OTP
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  )
}
