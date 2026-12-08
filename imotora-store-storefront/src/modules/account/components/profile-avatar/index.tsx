"use client"

import React, { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { HttpTypes } from "@medusajs/types"
import { updateCustomerProfileMeta } from "@lib/data/customer"

const COLLECTOR_ROLES = [
  "Hobbyist",
  "Collector",
  "Wholesaler",
  "Retailer",
  "Track Builder",
  "Reseller / Trader",
]

const SCALES = ["1:64 Scale", "1:43 Motorsport / F1", "1:18 Centerpieces", "All Scales"]

function resizeImageToAvatarDataUrl(file: File, size = 240): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error("Could not read file"))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error("Invalid image file"))
      img.onload = () => {
        const canvas = document.createElement("canvas")
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext("2d")
        if (!ctx) return reject(new Error("Canvas not supported"))

        const minSide = Math.min(img.width, img.height)
        const sx = (img.width - minSide) / 2
        const sy = (img.height - minSide) / 2

        ctx.fillStyle = "#ffffff"
        ctx.fillRect(0, 0, size, size)
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size)
        resolve(canvas.toDataURL("image/jpeg", 0.82))
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

export default function ProfileAvatar({
  customer,
}: {
  customer: HttpTypes.StoreCustomer
}) {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const meta = (customer.metadata || {}) as Record<string, any>

  const [avatarUrl, setAvatarUrl] = useState<string>(meta.avatar_url || "")
  const [collectorRole, setCollectorRole] = useState<string>(
    meta.collector_role || "Collector"
  )
  const [favoriteScale, setFavoriteScale] = useState<string>(
    meta.favorite_scale || "1:64 Scale"
  )
  const [bio, setBio] = useState<string>(meta.bio || "")
  const [savingAvatar, setSavingAvatar] = useState(false)
  const [savingDetails, setSavingDetails] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const initials = (
    `${customer.first_name?.[0] || ""}${customer.last_name?.[0] || ""}` ||
    customer.email?.[0] ||
    "I"
  ).toUpperCase()

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setError(null)
    setMessage(null)

    if (!file.type.startsWith("image/")) {
      setError("Please select a JPG, PNG, or WebP image.")
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Image must be under 5 MB.")
      return
    }

    setSavingAvatar(true)
    try {
      const dataUrl = await resizeImageToAvatarDataUrl(file, 240)
      const res = await updateCustomerProfileMeta({ avatar_url: dataUrl })
      if (!res.ok) {
        setError(res.error || "Could not save profile picture.")
      } else {
        setAvatarUrl(dataUrl)
        setMessage("Profile photo updated!")
        router.refresh()
      }
    } catch (err: any) {
      setError(err?.message || "Failed to process image.")
    } finally {
      setSavingAvatar(false)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  const handleRemovePhoto = async () => {
    setError(null)
    setMessage(null)
    setSavingAvatar(true)
    const res = await updateCustomerProfileMeta({ avatar_url: "" })
    setSavingAvatar(false)
    if (res.ok) {
      setAvatarUrl("")
      setMessage("Profile photo removed.")
      router.refresh()
    } else {
      setError(res.error || "Could not remove photo.")
    }
  }

  const handleSaveCollectorProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setMessage(null)
    setSavingDetails(true)
    const res = await updateCustomerProfileMeta({
      collector_role: collectorRole,
      favorite_scale: favoriteScale,
      bio: bio.trim(),
    })
    setSavingDetails(false)
    if (res.ok) {
      setMessage("Collector profile saved!")
      router.refresh()
    } else {
      setError(res.error || "Could not save collector profile.")
    }
  }

  return (
    <div className="rounded-2xl bg-zinc-50 border border-zinc-200 p-5 sm:p-6 space-y-5">
      {/* Avatar Upload Row */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="relative w-20 h-20 rounded-full overflow-hidden border-2 border-[var(--imotora-red)] bg-[#0D0D10] text-white flex items-center justify-center shrink-0 shadow-md">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={customer.first_name || "Profile photo"}
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="font-racing text-2xl font-black">{initials}</span>
          )}
        </div>

        <div className="flex-1 space-y-2">
          <div>
            <h2 className="text-sm font-extrabold text-zinc-900">Profile Picture</h2>
            <p className="text-xs text-zinc-500">
              JPG, PNG, or WebP (auto-cropped to a crisp square avatar).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={savingAvatar}
              className="imotora-btn-primary px-4 py-2 text-xs"
            >
              {savingAvatar
                ? "Uploading..."
                : avatarUrl
                ? "Change Photo"
                : "Upload Profile Photo"}
            </button>
            {avatarUrl && (
              <button
                type="button"
                onClick={handleRemovePhoto}
                disabled={savingAvatar}
                className="px-3.5 py-2 rounded-md border border-zinc-300 bg-white hover:bg-zinc-100 text-xs font-bold text-zinc-700"
              >
                Remove
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Collector Profile Meta Form */}
      <form
        onSubmit={handleSaveCollectorProfile}
        className="pt-4 border-t border-zinc-200 space-y-3.5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">
              Collector / Member Category
            </label>
            <select
              value={collectorRole}
              onChange={(e) => setCollectorRole(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-[var(--imotora-red)]"
            >
              {COLLECTOR_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">
              Favorite Scale
            </label>
            <select
              value={favoriteScale}
              onChange={(e) => setFavoriteScale(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-[var(--imotora-red)]"
            >
              {SCALES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-zinc-700 mb-1">
            Garage Bio (optional)
          </label>
          <input
            type="text"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={160}
            placeholder="e.g. Collecting 1:43 Ferrari F1 & Porsche GT3 models since 2021"
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-[var(--imotora-red)]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold">
            {message && <span className="text-emerald-700">✓ {message}</span>}
            {error && <span className="text-rose-600">{error}</span>}
          </div>
          <button
            type="submit"
            disabled={savingDetails}
            className="px-4 py-2 rounded-md bg-[#0D0D10] hover:bg-black text-white text-xs font-bold transition-colors disabled:opacity-60"
          >
            {savingDetails ? "Saving..." : "Save Collector Details"}
          </button>
        </div>
      </form>
    </div>
  )
}
