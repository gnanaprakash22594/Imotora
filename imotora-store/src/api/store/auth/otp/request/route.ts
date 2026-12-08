import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { generateOtpCode, normalizeIdentifier, otpStore } from "../../_helpers"

async function sendEmailOtpViaResend(to: string, code: string): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) return false

  const from = process.env.OTP_FROM_EMAIL || "iMotora <onboarding@resend.dev>"
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: `${code} is your iMotora Sign-In Code`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;max-width:460px;margin:0 auto;padding:24px;background:#ffffff;border:1px solid #e4e4e7;border-radius:12px;">
          <h2 style="margin:0 0 8px;color:#0d0d10;font-size:20px;">iMotora — Own the Grid</h2>
          <p style="margin:0 0 16px;color:#52525b;font-size:14px;">Use this one-time verification code to sign in to your iMotora Collector Account. It expires in 5 minutes.</p>
          <div style="background:#0d0d10;color:#ffffff;font-size:30px;font-weight:800;letter-spacing:8px;text-align:center;padding:16px;border-radius:10px;border-bottom:4px solid #f01e00;">
            ${code}
          </div>
          <p style="margin:16px 0 0;color:#71717a;font-size:12px;">If you didn't request this code, you can safely ignore this email.</p>
        </div>
      `,
    }),
  })
  return res.ok
}

async function sendSmsOtpViaMsg91(phone: string, code: string): Promise<boolean> {
  const authKey = process.env.MSG91_AUTH_KEY
  const templateId = process.env.MSG91_TEMPLATE_ID
  if (!authKey || !templateId) return false

  const mobile = phone.replace(/\D/g, "")
  const res = await fetch(
    `https://control.msg91.com/api/v5/otp?template_id=${encodeURIComponent(
      templateId
    )}&mobile=${encodeURIComponent(mobile)}&otp=${encodeURIComponent(code)}`,
    {
      method: "POST",
      headers: { authkey: authKey },
    }
  )
  return res.ok
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  try {
    const body = (req.body || {}) as { identifier?: string }
    if (!body.identifier || !body.identifier.trim()) {
      return res.status(400).json({ message: "Please enter an email or mobile number." })
    }

    const { key, channel } = normalizeIdentifier(body.identifier)
    if (channel === "phone" && key.replace(/\D/g, "").length < 10) {
      return res.status(400).json({ message: "Please enter a valid 10-digit mobile number." })
    }

    const code = generateOtpCode()
    otpStore.set(key, {
      code,
      channel,
      expiresAt: Date.now() + 5 * 60 * 1000,
    })

    let delivered = false
    if (channel === "email") {
      delivered = await sendEmailOtpViaResend(key, code).catch(() => false)
    } else if (channel === "phone") {
      delivered = await sendSmsOtpViaMsg91(key, code).catch(() => false)
    }

    console.log(
      `[iMotora OTP] ${delivered ? "Delivered" : "Generated (no provider key)"} ${code} -> ${key} (${channel})`
    )

    return res.status(200).json({
      ok: true,
      channel,
      destination: key,
      expires_in: 300,
      delivered,
      // Show dev_otp only when no live email/SMS provider is configured yet
      ...(!delivered ? { dev_otp: code } : {}),
    })
  } catch (err: any) {
    return res.status(500).json({ message: err?.message || "Failed to generate OTP" })
  }
}
