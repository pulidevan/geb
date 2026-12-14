"use server"

import type { HttpTypes } from "@medusajs/types"
import { revalidatePath } from "next/cache"
import { cookies } from "next/headers"
import { MEDUSA_BACKEND_URL } from "../medusa"

const CUSTOMER_TOKEN_COOKIE = "geb_customer_token"
const CART_COOKIE = "geb_cart_id"

export type CustomerAddressView = {
  id: string
  name: string
  phone: string
  address1: string
  address2: string
  city: string
  state: string
  pincode: string
  isDefaultShipping: boolean
}

export type CustomerConsents = {
  whatsapp: boolean
  email: boolean
  updated_at?: string
}

export type CustomerProfileView = {
  id: string
  phone: string
  email: string
  firstName: string
  lastName: string
  birthday: string
  consents: CustomerConsents
  wishlist: string[]
  savedSizes: Record<string, string>
  addresses: CustomerAddressView[]
}

function publishableHeaders(token?: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    accept: "application/json",
  }
  if (process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY) {
    headers["x-publishable-api-key"] = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
  }
  if (token) {
    headers.authorization = `Bearer ${token}`
  }
  return headers
}

export async function getCustomerToken(): Promise<string | null> {
  const jar = await cookies()
  return jar.get(CUSTOMER_TOKEN_COOKIE)?.value ?? null
}

export async function setCustomerTokenCookie(token: string) {
  const jar = await cookies()
  jar.set(CUSTOMER_TOKEN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 30,
    path: "/",
  })
}

export async function clearCustomerTokenCookie() {
  const jar = await cookies()
  jar.delete(CUSTOMER_TOKEN_COOKIE)
}

function toCustomerView(c: HttpTypes.StoreCustomer): CustomerProfileView {
  const meta = (c.metadata ?? {}) as Record<string, unknown>
  const rawConsents = (meta.consents ?? {}) as Record<string, unknown>
  const rawWishlist = Array.isArray(meta.wishlist)
    ? meta.wishlist.filter((x): x is string => typeof x === "string")
    : []
  const rawSizes =
    meta.saved_sizes && typeof meta.saved_sizes === "object"
      ? (meta.saved_sizes as Record<string, string>)
      : {}

  const addresses: CustomerAddressView[] = (c.addresses ?? []).map((a) => ({
    id: a.id,
    name: [a.first_name, a.last_name].filter(Boolean).join(" ").trim(),
    phone: a.phone ?? c.phone ?? "",
    address1: a.address_1 ?? "",
    address2: a.address_2 ?? "",
    city: a.city ?? "",
    state: a.province ?? "",
    pincode: a.postal_code ?? "",
    isDefaultShipping: Boolean(a.is_default_shipping),
  }))

  return {
    id: c.id,
    phone: c.phone ?? "",
    email: c.email ?? "",
    firstName: c.first_name ?? "",
    lastName: c.last_name ?? "",
    birthday: typeof meta.birthday === "string" ? meta.birthday : "",
    consents: {
      whatsapp: rawConsents.whatsapp !== false,
      email: Boolean(rawConsents.email),
      updated_at:
        typeof rawConsents.updated_at === "string" ? rawConsents.updated_at : undefined,
    },
    wishlist: rawWishlist,
    savedSizes: rawSizes,
    addresses,
  }
}

export async function getCurrentCustomer(): Promise<CustomerProfileView | null> {
  const token = await getCustomerToken()
  if (!token) {
    return null
  }
  try {
    const res = await fetch(
      `${MEDUSA_BACKEND_URL}/store/customers/me?fields=*addresses`,
      {
        headers: publishableHeaders(token),
        cache: "no-store",
      }
    )
    if (!res.ok) {
      return null
    }
    const data = (await res.json()) as { customer?: HttpTypes.StoreCustomer }
    return data.customer ? toCustomerView(data.customer) : null
  } catch {
    return null
  }
}

export type SendOtpActionResult =
  | {
      ok: true
      phone: string
      expiresIn: number
      resendIn: number
      testMode: boolean
      devOtp?: string
    }
  | { ok: false; error: string }

export async function sendOtpAction(
  phone: string,
  purpose: "login" | "cod" = "login"
): Promise<SendOtpActionResult> {
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/auth/otp/send`, {
      method: "POST",
      headers: publishableHeaders(),
      body: JSON.stringify({ phone, purpose }),
      cache: "no-store",
    })
    const body = (await res.json().catch(() => ({}))) as {
      message?: string
      phone?: string
      expires_in?: number
      resend_in?: number
      test_mode?: boolean
      dev_otp?: string
    }
    if (!res.ok) {
      return {
        ok: false,
        error: body.message || "Could not send OTP right now. Try again.",
      }
    }
    return {
      ok: true,
      phone: body.phone ?? phone,
      expiresIn: body.expires_in ?? 300,
      resendIn: body.resend_in ?? 30,
      testMode: Boolean(body.test_mode),
      devOtp: body.dev_otp,
    }
  } catch {
    return { ok: false, error: "Network hiccup while sending OTP. Please retry." }
  }
}

export type VerifyOtpLoginResult =
  | { ok: true; customer: CustomerProfileView }
  | { ok: false; error: string }

export async function verifyOtpLoginAction(input: {
  phone: string
  code: string
  firstName?: string
  lastName?: string
  email?: string
}): Promise<VerifyOtpLoginResult> {
  try {
    const jar = await cookies()
    const cartId = jar.get(CART_COOKIE)?.value ?? null

    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/auth/otp/verify`, {
      method: "POST",
      headers: publishableHeaders(),
      body: JSON.stringify({
        phone: input.phone,
        code: input.code.trim(),
        cart_id: cartId,
        first_name: input.firstName?.trim() || undefined,
        last_name: input.lastName?.trim() || undefined,
        email: input.email?.trim() || undefined,
      }),
      cache: "no-store",
    })

    const body = (await res.json().catch(() => ({}))) as {
      token?: string
      message?: string
    }

    if (!res.ok || !body.token) {
      return {
        ok: false,
        error: body.message || "Invalid or expired OTP. Please try again.",
      }
    }

    await setCustomerTokenCookie(body.token)
    revalidatePath("/account")
    revalidatePath("/checkout")

    const customer = await getCurrentCustomer()
    if (!customer) {
      return { ok: false, error: "Signed in, but could not load your profile." }
    }

    return { ok: true, customer }
  } catch {
    return { ok: false, error: "Could not verify OTP right now. Please retry." }
  }
}

export async function logoutCustomerAction(): Promise<void> {
  await clearCustomerTokenCookie()
  revalidatePath("/account")
  revalidatePath("/checkout")
}

export async function updateCustomerProfileAction(input: {
  firstName: string
  lastName: string
  birthday?: string
  consentWhatsapp: boolean
  consentEmail: boolean
}): Promise<{ ok: true; customer: CustomerProfileView } | { ok: false; error: string }> {
  const token = await getCustomerToken()
  if (!token) {
    return { ok: false, error: "Please sign in first." }
  }

  const current = await getCurrentCustomer()
  const existingMeta = current
    ? {
        phone_verified: true,
        wishlist: current.wishlist,
        saved_sizes: current.savedSizes,
      }
    : {}

  const res = await fetch(`${MEDUSA_BACKEND_URL}/store/customers/me`, {
    method: "POST",
    headers: publishableHeaders(token),
    body: JSON.stringify({
      first_name: input.firstName.trim() || null,
      last_name: input.lastName.trim() || null,
      metadata: {
        ...existingMeta,
        birthday: input.birthday?.trim() || null,
        consents: {
          whatsapp: input.consentWhatsapp,
          email: input.consentEmail,
          updated_at: new Date().toISOString(),
        },
      },
    }),
    cache: "no-store",
  })

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string }
    return { ok: false, error: body.message || "Could not update profile." }
  }

  revalidatePath("/account")
  const updated = await getCurrentCustomer()
  if (!updated) {
    return { ok: false, error: "Could not reload profile." }
  }
  return { ok: true, customer: updated }
}

export async function syncCustomerPreferencesAction(input: {
  wishlist?: string[]
  savedSizes?: Record<string, string>
}): Promise<CustomerProfileView | null> {
  const token = await getCustomerToken()
  if (!token) {
    return null
  }
  const current = await getCurrentCustomer()
  if (!current) {
    return null
  }

  const mergedWishlist = input.wishlist
    ? Array.from(new Set([...current.wishlist, ...input.wishlist]))
    : current.wishlist

  const mergedSizes = input.savedSizes
    ? { ...current.savedSizes, ...input.savedSizes }
    : current.savedSizes

  await fetch(`${MEDUSA_BACKEND_URL}/store/customers/me`, {
    method: "POST",
    headers: publishableHeaders(token),
    body: JSON.stringify({
      metadata: {
        phone_verified: true,
        birthday: current.birthday || null,
        consents: current.consents,
        wishlist: mergedWishlist,
        saved_sizes: mergedSizes,
      },
    }),
    cache: "no-store",
  })

  return getCurrentCustomer()
}

export async function addCustomerAddressAction(input: {
  fullName: string
  phone: string
  address1: string
  address2?: string
  city: string
  state: string
  pincode: string
  isDefaultShipping?: boolean
}): Promise<{ ok: true; customer: CustomerProfileView } | { ok: false; error: string }> {
  const token = await getCustomerToken()
  if (!token) {
    return { ok: false, error: "Please sign in first." }
  }

  const parts = input.fullName.trim().split(/\s+/)
  const firstName = parts[0] || "GEB"
  const lastName = parts.slice(1).join(" ") || ""

  const res = await fetch(`${MEDUSA_BACKEND_URL}/store/customers/me/addresses`, {
    method: "POST",
    headers: publishableHeaders(token),
    body: JSON.stringify({
      first_name: firstName,
      last_name: lastName,
      phone: input.phone.trim(),
      address_1: input.address1.trim(),
      address_2: input.address2?.trim() || undefined,
      city: input.city.trim(),
      province: input.state.trim(),
      postal_code: input.pincode.trim(),
      country_code: "in",
      is_default_shipping: Boolean(input.isDefaultShipping),
    }),
    cache: "no-store",
  })

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string }
    return { ok: false, error: body.message || "Could not save address." }
  }

  revalidatePath("/account")
  revalidatePath("/checkout")
  const customer = await getCurrentCustomer()
  return customer
    ? { ok: true, customer }
    : { ok: false, error: "Saved address, please refresh." }
}

export async function deleteCustomerAddressAction(
  addressId: string
): Promise<{ ok: true; customer: CustomerProfileView } | { ok: false; error: string }> {
  const token = await getCustomerToken()
  if (!token) {
    return { ok: false, error: "Please sign in first." }
  }

  const res = await fetch(
    `${MEDUSA_BACKEND_URL}/store/customers/me/addresses/${encodeURIComponent(addressId)}`,
    {
      method: "DELETE",
      headers: publishableHeaders(token),
      cache: "no-store",
    }
  )

  if (!res.ok) {
    return { ok: false, error: "Could not remove address." }
  }

  revalidatePath("/account")
  const customer = await getCurrentCustomer()
  return customer
    ? { ok: true, customer }
    : { ok: false, error: "Removed address, please refresh." }
}
