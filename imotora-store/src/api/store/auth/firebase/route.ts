import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  findOrCreateCustomerAndIssueToken,
  normalizeIdentifier,
} from "../_helpers"

export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  const apiKey = process.env.FIREBASE_API_KEY
  const authDomain = process.env.FIREBASE_AUTH_DOMAIN
  const projectId = process.env.FIREBASE_PROJECT_ID
  const appId = process.env.FIREBASE_APP_ID

  if (apiKey && authDomain && projectId) {
    return res.status(200).json({
      configured: true,
      config: {
        apiKey,
        authDomain,
        projectId,
        ...(appId ? { appId } : {}),
      },
    })
  }

  return res.status(200).json({ configured: false })
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  try {
    const apiKey = process.env.FIREBASE_API_KEY
    if (!apiKey) {
      return res
        .status(400)
        .json({ message: "Firebase Phone Auth is not configured on the server." })
    }

    const body = (req.body || {}) as { id_token?: string }
    if (!body.id_token) {
      return res.status(400).json({ message: "Missing Firebase ID token." })
    }

    // Verify Firebase ID token directly with Google Identity Toolkit
    const verifyRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: body.id_token }),
      }
    )

    if (!verifyRes.ok) {
      return res
        .status(401)
        .json({ message: "Invalid or expired Firebase phone verification token." })
    }

    const data = (await verifyRes.json()) as {
      users?: Array<{ phoneNumber?: string; email?: string; displayName?: string }>
    }

    const fbUser = data.users?.[0]
    const rawPhone = fbUser?.phoneNumber
    if (!rawPhone) {
      return res
        .status(400)
        .json({ message: "Verified Firebase account has no phone number." })
    }

    const normalized = normalizeIdentifier(rawPhone)
    const { token, customer } = await findOrCreateCustomerAndIssueToken(req.scope, {
      email: fbUser?.email || normalized.email,
      phone: normalized.phone || rawPhone,
      first_name: fbUser?.displayName?.split(" ")[0] || "iMotora",
      last_name: fbUser?.displayName?.split(" ").slice(1).join(" ") || "Collector",
      provider: "otp",
    })

    return res.status(200).json({ token, customer })
  } catch (err: any) {
    return res
      .status(500)
      .json({ message: err?.message || "Firebase phone verification failed." })
  }
}
