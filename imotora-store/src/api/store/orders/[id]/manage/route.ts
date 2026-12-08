import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  try {
    const customerId = req.auth_context?.actor_id
    if (!customerId) {
      return res.status(401).json({ message: "Please sign in to manage your order." })
    }

    const orderId = req.params.id
    const body = (req.body || {}) as {
      action?: "cancel" | "return_request"
      reason?: string
    }

    if (!body.action || !["cancel", "return_request"].includes(body.action)) {
      return res.status(400).json({ message: "Invalid order action." })
    }

    const orderModule = req.scope.resolve(Modules.ORDER)
    const order = await orderModule.retrieveOrder(orderId)

    if (!order || order.customer_id !== customerId) {
      return res.status(404).json({ message: "Order not found." })
    }

    const existingMeta = (order.metadata || {}) as Record<string, any>

    if (body.action === "cancel") {
      if (order.status === "canceled") {
        return res.status(200).json({ ok: true, status: "canceled", order })
      }
      if (order.status === "completed") {
        return res.status(400).json({
          message: "Completed orders cannot be canceled. Please submit a return request instead.",
        })
      }

      await orderModule.updateOrders(orderId, {
        status: "canceled" as any,
        metadata: {
          ...existingMeta,
          canceled_by_customer: true,
          cancel_reason: body.reason?.trim() || "Canceled by customer",
          canceled_at: new Date().toISOString(),
        },
      })

      return res.status(200).json({
        ok: true,
        status: "canceled",
        message: "Your order has been canceled.",
      })
    }

    // return_request
    await orderModule.updateOrders(orderId, {
      metadata: {
        ...existingMeta,
        return_request: {
          status: "requested",
          reason: body.reason?.trim() || "Customer requested return / exchange",
          requested_at: new Date().toISOString(),
        },
      },
    })

    return res.status(200).json({
      ok: true,
      status: "return_requested",
      message: "Return / exchange request submitted. Our support team will contact you within 24 hours.",
    })
  } catch (err: any) {
    return res.status(500).json({ message: err?.message || "Failed to update order." })
  }
}
