"use client"

import React, { useState } from "react"
import { useRouter } from "next/navigation"
import { HttpTypes } from "@medusajs/types"
import { manageCustomerOrder } from "@lib/data/orders"

const STEPS = ["Placed", "Confirmed", "Shipped", "Delivered"]

function getProgressIndex(order: HttpTypes.StoreOrder): number {
  const f = (order.fulfillment_status || "").toLowerCase()
  if (f === "delivered") return 3
  if (f === "shipped" || f === "partially_shipped") return 2
  if (f === "fulfilled" || order.payment_status === "captured") return 1
  return 0
}

export default function OrderActionsPanel({
  order,
}: {
  order: HttpTypes.StoreOrder
}) {
  const router = useRouter()
  const meta = (order.metadata || {}) as Record<string, any>
  const [status, setStatus] = useState<string>(order.status || "pending")
  const [returnReq, setReturnReq] = useState<any>(meta.return_request || null)
  const [mode, setMode] = useState<"none" | "cancel" | "return">("none")
  const [reason, setReason] = useState("")
  const [loading, setLoading] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const isCanceled = status === "canceled"
  const progressIdx = getProgressIndex(order)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (mode === "none") return
    setLoading(true)
    setError(null)
    setFeedback(null)

    const res = await manageCustomerOrder({
      orderId: order.id,
      action: mode === "cancel" ? "cancel" : "return_request",
      reason: reason.trim(),
    })

    setLoading(false)
    if (!res.ok) {
      setError(res.error || "Could not process request.")
      return
    }

    if (mode === "cancel") {
      setStatus("canceled")
    } else {
      setReturnReq({
        status: "requested",
        reason: reason.trim() || "Return / exchange requested",
        requested_at: new Date().toISOString(),
      })
    }
    setFeedback(res.message || "Order updated successfully.")
    setMode("none")
    setReason("")
    router.refresh()
  }

  return (
    <div className="rounded-2xl bg-zinc-50 border border-zinc-200 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-extrabold text-[#0D0D10] uppercase tracking-wider">
          Order Status &amp; Management
        </h3>
        <span
          className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider ${
            isCanceled
              ? "bg-rose-100 text-rose-700"
              : returnReq
              ? "bg-amber-100 text-amber-800"
              : "bg-emerald-100 text-emerald-800"
          }`}
        >
          {isCanceled
            ? "Canceled"
            : returnReq
            ? "Return Requested"
            : STEPS[progressIdx]}
        </span>
      </div>

      {/* Visual Order Progress Bar */}
      {!isCanceled && (
        <div className="grid grid-cols-4 gap-2 pt-1">
          {STEPS.map((label, idx) => {
            const reached = idx <= progressIdx
            return (
              <div key={label} className="space-y-1.5">
                <div
                  className="h-2 rounded-full transition-colors"
                  style={{
                    backgroundColor: reached ? "var(--imotora-red)" : "#e4e4e7",
                  }}
                />
                <p
                  className={`text-[11px] font-bold ${
                    reached ? "text-[#0D0D10]" : "text-zinc-400"
                  }`}
                >
                  {label}
                </p>
              </div>
            )
          })}
        </div>
      )}

      {feedback && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
          ✓ {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      {returnReq && !isCanceled && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
          <strong>Return / Exchange Requested:</strong> {returnReq.reason}
        </div>
      )}

      {/* Action Buttons */}
      {!isCanceled && mode === "none" && (
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          {progressIdx < 2 && (
            <button
              type="button"
              onClick={() => setMode("cancel")}
              className="px-4 py-2 rounded-lg border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 text-xs font-extrabold transition-colors"
            >
              Cancel Order
            </button>
          )}
          {!returnReq && (
            <button
              type="button"
              onClick={() => setMode("return")}
              className="px-4 py-2 rounded-lg border border-zinc-300 bg-white hover:bg-zinc-100 text-zinc-800 text-xs font-extrabold transition-colors"
            >
              Request Return / Exchange
            </button>
          )}
        </div>
      )}

      {/* Confirmation Form */}
      {mode !== "none" && (
        <form onSubmit={handleSubmit} className="space-y-3 pt-2 border-t border-zinc-200">
          <label className="block text-xs font-bold text-zinc-800">
            {mode === "cancel"
              ? "Reason for canceling this order (optional)"
              : "Tell us why you'd like a return or exchange *"}
          </label>
          <input
            type="text"
            required={mode === "return"}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={
              mode === "cancel"
                ? "e.g. Ordered wrong scale / changed my mind"
                : "e.g. Damaged packaging / would like 1:43 instead"
            }
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-[var(--imotora-red)]"
          />
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={loading}
              className={`px-4 py-2 rounded-lg text-xs font-extrabold text-white transition-colors disabled:opacity-60 ${
                mode === "cancel"
                  ? "bg-rose-600 hover:bg-rose-700"
                  : "bg-[#0D0D10] hover:bg-black"
              }`}
            >
              {loading
                ? "Processing..."
                : mode === "cancel"
                ? "Confirm Cancellation"
                : "Submit Return Request"}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("none")
                setReason("")
              }}
              className="px-3.5 py-2 rounded-lg border border-zinc-300 bg-white text-xs font-bold text-zinc-700"
            >
              Never mind
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
