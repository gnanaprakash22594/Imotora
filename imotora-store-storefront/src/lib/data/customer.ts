"use server"

import { sdk } from "@lib/config"
import medusaError from "@lib/util/medusa-error"
import { HttpTypes } from "@medusajs/types"
import { revalidateTag } from "next/cache"
import { redirect } from "next/navigation"
import {
  getAuthHeaders,
  getCacheOptions,
  getCacheTag,
  getCartId,
  removeAuthToken,
  removeCartId,
  setAuthToken,
} from "./cookies"

export const retrieveCustomer =
  async (): Promise<HttpTypes.StoreCustomer | null> => {
    const authHeaders = await getAuthHeaders()

    if (!authHeaders) return null

    const headers = {
      ...authHeaders,
    }

    const next = {
      ...(await getCacheOptions("customers")),
    }

    return await sdk.client
      .fetch<{ customer: HttpTypes.StoreCustomer }>(`/store/customers/me`, {
        method: "GET",
        query: {
          fields: "*orders",
        },
        headers,
        next,
        cache: "no-store",
      })
      .then(({ customer }) => customer)
      .catch(() => null)
  }

export const updateCustomer = async (body: HttpTypes.StoreUpdateCustomer) => {
  const headers = {
    ...(await getAuthHeaders()),
  }

  const updateRes = await sdk.store.customer
    .update(body, {}, headers)
    .then(({ customer }) => customer)
    .catch(medusaError)

  const cacheTag = await getCacheTag("customers")
  revalidateTag(cacheTag)

  return updateRes
}

export async function signup(_currentState: unknown, formData: FormData) {
  const password = formData.get("password") as string
  const customerForm = {
    email: formData.get("email") as string,
    first_name: formData.get("first_name") as string,
    last_name: formData.get("last_name") as string,
    phone: formData.get("phone") as string,
  }

  try {
    const token = await sdk.auth.register("customer", "emailpass", {
      email: customerForm.email,
      password: password,
    })

    await setAuthToken(token as string)

    const headers = {
      ...(await getAuthHeaders()),
    }

    const { customer: createdCustomer } = await sdk.store.customer.create(
      customerForm,
      {},
      headers
    )

    const loginToken = await sdk.auth.login("customer", "emailpass", {
      email: customerForm.email,
      password,
    })

    await setAuthToken(loginToken as string)

    const customerCacheTag = await getCacheTag("customers")
    revalidateTag(customerCacheTag)

    await transferCart().catch(() => {})
  } catch (error: any) {
    return error.toString()
  }

  redirect("/account")
}

export async function login(_currentState: unknown, formData: FormData) {
  const email = formData.get("email") as string
  const password = formData.get("password") as string

  try {
    await sdk.auth
      .login("customer", "emailpass", { email, password })
      .then(async (token) => {
        await setAuthToken(token as string)
        const customerCacheTag = await getCacheTag("customers")
        revalidateTag(customerCacheTag)
      })
  } catch (error: any) {
    return error.toString()
  }

  try {
    await transferCart()
  } catch {
    // non-fatal if no guest cart exists
  }

  redirect("/account")
}

export const updateCustomerProfileMeta = async (
  updates: Record<string, unknown>
): Promise<{ ok: boolean; error?: string }> => {
  try {
    const existing = await retrieveCustomer()
    const mergedMeta = {
      ...((existing?.metadata as Record<string, unknown>) || {}),
      ...updates,
    }
    await updateCustomer({ metadata: mergedMeta })
    return { ok: true }
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to save profile" }
  }
}

export async function signout(countryCode: string) {
  await sdk.auth.logout()

  await removeAuthToken()

  const customerCacheTag = await getCacheTag("customers")
  revalidateTag(customerCacheTag)

  await removeCartId()

  const cartCacheTag = await getCacheTag("carts")
  revalidateTag(cartCacheTag)

  const prefix =
    countryCode && countryCode.toLowerCase() !== "in" ? `/${countryCode}` : ""
  redirect(`${prefix}/account`)
}

export async function transferCart() {
  const cartId = await getCartId()

  if (!cartId) {
    return
  }

  const headers = await getAuthHeaders()

  await sdk.store.cart.transferCart(cartId, {}, headers)

  const cartCacheTag = await getCacheTag("carts")
  revalidateTag(cartCacheTag)
}

export const addCustomerAddress = async (
  currentState: Record<string, unknown>,
  formData: FormData
): Promise<any> => {
  const isDefaultBilling = (currentState.isDefaultBilling as boolean) || false
  const isDefaultShipping = (currentState.isDefaultShipping as boolean) || false

  const address = {
    first_name: formData.get("first_name") as string,
    last_name: formData.get("last_name") as string,
    company: formData.get("company") as string,
    address_1: formData.get("address_1") as string,
    address_2: formData.get("address_2") as string,
    city: formData.get("city") as string,
    postal_code: formData.get("postal_code") as string,
    province: formData.get("province") as string,
    country_code: formData.get("country_code") as string,
    phone: formData.get("phone") as string,
    is_default_billing: isDefaultBilling,
    is_default_shipping: isDefaultShipping,
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.customer
    .createAddress(address, {}, headers)
    .then(async ({ customer }) => {
      const customerCacheTag = await getCacheTag("customers")
      revalidateTag(customerCacheTag)
      return { success: true, error: null }
    })
    .catch((err) => {
      return { success: false, error: err.toString() }
    })
}

export const deleteCustomerAddress = async (
  addressId: string
): Promise<void> => {
  const headers = {
    ...(await getAuthHeaders()),
  }

  await sdk.store.customer
    .deleteAddress(addressId, headers)
    .then(async () => {
      const customerCacheTag = await getCacheTag("customers")
      revalidateTag(customerCacheTag)
      return { success: true, error: null }
    })
    .catch((err) => {
      return { success: false, error: err.toString() }
    })
}

export const updateCustomerAddress = async (
  currentState: Record<string, unknown>,
  formData: FormData
): Promise<any> => {
  const addressId =
    (currentState.addressId as string) || (formData.get("addressId") as string)

  if (!addressId) {
    return { success: false, error: "Address ID is required" }
  }

  const address = {
    first_name: formData.get("first_name") as string,
    last_name: formData.get("last_name") as string,
    company: formData.get("company") as string,
    address_1: formData.get("address_1") as string,
    address_2: formData.get("address_2") as string,
    city: formData.get("city") as string,
    postal_code: formData.get("postal_code") as string,
    province: formData.get("province") as string,
    country_code: formData.get("country_code") as string,
  } as HttpTypes.StoreUpdateCustomerAddress

  const phone = formData.get("phone") as string

  if (phone) {
    address.phone = phone
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.customer
    .updateAddress(addressId, address, {}, headers)
    .then(async () => {
      const customerCacheTag = await getCacheTag("customers")
      revalidateTag(customerCacheTag)
      return { success: true, error: null }
    })
    .catch((err) => {
      return { success: false, error: err.toString() }
    })
}

export async function requestOtp(identifier: string): Promise<{
  ok: boolean
  channel?: "email" | "phone"
  destination?: string
  dev_otp?: string
  error?: string
}> {
  try {
    const res = await sdk.client.fetch<{
      ok: boolean
      channel: "email" | "phone"
      destination: string
      dev_otp?: string
      message?: string
    }>(`/store/auth/otp/request`, {
      method: "POST",
      body: { identifier },
    })
    return {
      ok: true,
      channel: res.channel,
      destination: res.destination,
      dev_otp: res.dev_otp,
    }
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to send OTP" }
  }
}

export async function verifyOtpLogin(input: {
  identifier: string
  code: string
  first_name?: string
  last_name?: string
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await sdk.client.fetch<{
      token: string
      customer: HttpTypes.StoreCustomer
    }>(`/store/auth/otp/verify`, {
      method: "POST",
      body: input,
    })

    if (!res?.token) {
      return { ok: false, error: "Invalid OTP verification response" }
    }

    await setAuthToken(res.token)
    const customerCacheTag = await getCacheTag("customers")
    revalidateTag(customerCacheTag)
    await transferCart().catch(() => {})

    return { ok: true }
  } catch (err: any) {
    return { ok: false, error: err?.message || "Invalid or expired OTP" }
  }
}

export async function getGoogleAuthConfig(): Promise<{
  configured: boolean
  auth_url?: string
}> {
  try {
    return await sdk.client.fetch<{ configured: boolean; auth_url?: string }>(
      `/store/auth/google`,
      { method: "GET", cache: "no-store" }
    )
  } catch {
    return { configured: false }
  }
}

export async function getFirebasePhoneConfig(): Promise<{
  configured: boolean
  config?: {
    apiKey: string
    authDomain: string
    projectId: string
    appId?: string
  }
}> {
  try {
    return await sdk.client.fetch<{
      configured: boolean
      config?: {
        apiKey: string
        authDomain: string
        projectId: string
        appId?: string
      }
    }>(`/store/auth/firebase`, { method: "GET", cache: "no-store" })
  } catch {
    return { configured: false }
  }
}

export async function firebasePhoneSignIn(
  idToken: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await sdk.client.fetch<{
      token: string
      customer: HttpTypes.StoreCustomer
    }>(`/store/auth/firebase`, {
      method: "POST",
      body: { id_token: idToken },
    })

    if (!res?.token) {
      return { ok: false, error: "Phone sign-in failed" }
    }

    await setAuthToken(res.token)
    const customerCacheTag = await getCacheTag("customers")
    revalidateTag(customerCacheTag)
    await transferCart().catch(() => {})

    return { ok: true }
  } catch (err: any) {
    return { ok: false, error: err?.message || "Phone sign-in failed" }
  }
}

export async function googleSignIn(input: {
  id_token?: string
  email?: string
  first_name?: string
  last_name?: string
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await sdk.client.fetch<{
      token: string
      customer: HttpTypes.StoreCustomer
    }>(`/store/auth/google`, {
      method: "POST",
      body: input,
    })

    if (!res?.token) {
      return { ok: false, error: "Google sign-in failed" }
    }

    await setAuthToken(res.token)
    const customerCacheTag = await getCacheTag("customers")
    revalidateTag(customerCacheTag)
    await transferCart().catch(() => {})

    return { ok: true }
  } catch (err: any) {
    return { ok: false, error: err?.message || "Google sign-in failed" }
  }
}
