"use server"

import type { HttpTypes } from "@medusajs/types"
import { revalidatePath } from "next/cache"
import { cookies } from "next/headers"
import { MEDUSA_BACKEND_URL, sdk } from "../medusa"
import { isValidGstin, isValidIndianMobile, lookupIndianPincode, normalizeDigits10 } from "../pincode"
import {
  getCurrentCustomer,
  getCustomerToken,
  setCustomerTokenCookie,
  type CustomerProfileView,
} from "./auth"
import { getCart, type CartView } from "./cart"
import { getPolicies, type StorePolicies } from "./catalog"
import type { OrderSummaryView } from "./orders"

const CART_COOKIE = "geb_cart_id"

export type DeliveryShippingOption = {
  id: string
  name: string
  code: string
  description: string
  amount: number
}

export type CheckoutInitData = {
  cart: CartView | null
  customer: CustomerProfileView | null
  policies: StorePolicies
  deliveryOptions: DeliveryShippingOption[]
  codFeeOptionId: string | null
  savedAddressDraft: {
    phone: string
    email: string
    fullName: string
    address1: string
    address2: string
    city: string
    state: string
    pincode: string
    gstin: string
  }
}

function storeHeaders(token?: string | null): Record<string, string> {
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

async function listCartShippingOptions(cartId: string): Promise<{
  deliveryOptions: DeliveryShippingOption[]
  codFeeOptionId: string | null
}> {
  try {
    const { shipping_options } = await sdk.store.fulfillment.listCartOptions({
      cart_id: cartId,
    })

    let codFeeOptionId: string | null = null
    const deliveryOptions: DeliveryShippingOption[] = []

    for (const so of shipping_options ?? []) {
      const code = (so as any)?.type?.code ?? ""
      if (code === "cod_fee" || /cash on delivery fee/i.test(so.name ?? "")) {
        codFeeOptionId = so.id
        continue
      }
      deliveryOptions.push({
        id: so.id,
        name: so.name ?? "Delivery",
        code: code || "standard",
        description:
          (so as any)?.type?.description ??
          (/express/i.test(so.name ?? "")
            ? "1 to 2 business days in metros"
            : "3 to 6 business days across India"),
        amount: Number(so.amount ?? 0),
      })
    }

    return { deliveryOptions, codFeeOptionId }
  } catch {
    return { deliveryOptions: [], codFeeOptionId: null }
  }
}

export async function getCheckoutInitData(): Promise<CheckoutInitData> {
  const [cart, customer, policies] = await Promise.all([
    getCart(),
    getCurrentCustomer(),
    getPolicies(),
  ])

  if (!cart || !cart.lines.length) {
    return {
      cart: null,
      customer,
      policies,
      deliveryOptions: [],
      codFeeOptionId: null,
      savedAddressDraft: {
        phone: customer ? normalizeDigits10(customer.phone) : "",
        email: customer?.email ?? "",
        fullName: customer
          ? [customer.firstName, customer.lastName].filter(Boolean).join(" ")
          : "",
        address1: "",
        address2: "",
        city: "",
        state: "",
        pincode: "",
        gstin: "",
      },
    }
  }

  let rawCart: HttpTypes.StoreCart | null = null
  try {
    const res = await sdk.store.cart.retrieve(cart.id, {
      fields: "id,email,metadata,*shipping_address",
    })
    rawCart = res.cart
  } catch {
    rawCart = null
  }

  const { deliveryOptions, codFeeOptionId } = await listCartShippingOptions(cart.id)

  const defaultCustAddr =
    customer?.addresses.find((a) => a.isDefaultShipping) ?? customer?.addresses[0]
  const ship = rawCart?.shipping_address
  const cartMeta = (rawCart?.metadata ?? {}) as Record<string, unknown>

  const savedAddressDraft = {
    phone: normalizeDigits10(
      ship?.phone || customer?.phone || defaultCustAddr?.phone || ""
    ),
    email: rawCart?.email || customer?.email || "",
    fullName:
      [ship?.first_name, ship?.last_name].filter(Boolean).join(" ").trim() ||
      defaultCustAddr?.name ||
      [customer?.firstName, customer?.lastName].filter(Boolean).join(" ").trim(),
    address1: ship?.address_1 || defaultCustAddr?.address1 || "",
    address2: ship?.address_2 || defaultCustAddr?.address2 || "",
    city: ship?.city || defaultCustAddr?.city || "",
    state: ship?.province || defaultCustAddr?.state || "",
    pincode: ship?.postal_code || defaultCustAddr?.pincode || "",
    gstin: typeof cartMeta.gstin === "string" ? cartMeta.gstin : "",
  }

  return {
    cart,
    customer,
    policies,
    deliveryOptions,
    codFeeOptionId,
    savedAddressDraft,
  }
}

export type CheckoutAddressInput = {
  phone: string
  email?: string
  fullName: string
  address1: string
  address2?: string
  city: string
  state: string
  pincode: string
  gstin?: string
  shippingOptionId: string
  paymentMethod: "razorpay" | "cod"
}

export type PreparedRazorpaySession = {
  cartId: string
  sessionId: string
  razorpayOrderId: string
  razorpayKeyId: string
  amountPaise: number
  currency: string
  mode: "razorpay" | "fallback"
  totalInr: number
}

export type PreparedCodSession = {
  cartId: string
  sessionId: string
  totalInr: number
  requiresOtp: boolean
  phoneE164: string
}

export type PrepareCheckoutResult =
  | { ok: true; method: "razorpay"; razorpay: PreparedRazorpaySession }
  | { ok: true; method: "cod"; cod: PreparedCodSession }
  | { ok: false; error: string }

export async function prepareCheckoutSessionAction(
  input: CheckoutAddressInput
): Promise<PrepareCheckoutResult> {
  const jar = await cookies()
  const cartId = jar.get(CART_COOKIE)?.value
  if (!cartId) {
    return { ok: false, error: "Your bag is empty. Add an item first." }
  }

  if (!isValidIndianMobile(input.phone)) {
    return { ok: false, error: "Enter a valid 10-digit Indian mobile number." }
  }
  const digits10 = normalizeDigits10(input.phone)
  const phoneE164 = `+91${digits10}`

  const pinInfo = lookupIndianPincode(input.pincode)
  if (!pinInfo.estimate || !pinInfo.estimate.serviceable) {
    return {
      ok: false,
      error:
        pinInfo.estimate && !pinInfo.estimate.serviceable
          ? pinInfo.estimate.reason
          : "Enter a serviceable 6-digit Indian PIN code.",
    }
  }

  if (!input.fullName.trim() || !input.address1.trim() || !input.city.trim() || !input.state.trim()) {
    return {
      ok: false,
      error: "Fill in your full name, street address, city, and state.",
    }
  }

  const gstinClean = input.gstin?.trim().toUpperCase() || ""
  if (gstinClean && !isValidGstin(gstinClean)) {
    return {
      ok: false,
      error: "That GSTIN doesn't match the 15-character Indian GST format.",
    }
  }

  if (input.paymentMethod === "cod" && !pinInfo.estimate.cod) {
    return {
      ok: false,
      error: "Cash on Delivery isn't available for this PIN code. Choose UPI or card.",
    }
  }

  try {
    const nameParts = input.fullName.trim().split(/\s+/)
    const firstName = nameParts[0] || "GEB"
    const lastName = nameParts.slice(1).join(" ") || ""

    const addressPayload = {
      first_name: firstName,
      last_name: lastName,
      phone: phoneE164,
      address_1: input.address1.trim(),
      address_2: input.address2?.trim() || undefined,
      city: input.city.trim(),
      province: input.state.trim(),
      postal_code: input.pincode.trim(),
      country_code: "in",
    }

    await sdk.store.cart.update(cartId, {
      email: input.email?.trim() || undefined,
      shipping_address: addressPayload,
      billing_address: addressPayload,
      metadata: {
        gstin: gstinClean || null,
        payment_preference: input.paymentMethod,
      },
    })

    // Re-list options after address update so free-shipping threshold rules evaluate accurately.
    const { deliveryOptions, codFeeOptionId } = await listCartShippingOptions(cartId)
    const chosenDeliveryId =
      deliveryOptions.find((o) => o.id === input.shippingOptionId)?.id ??
      deliveryOptions[0]?.id

    if (!chosenDeliveryId) {
      return { ok: false, error: "No shipping option is available for this address." }
    }

    const optionIds =
      input.paymentMethod === "cod" && codFeeOptionId
        ? [chosenDeliveryId, codFeeOptionId]
        : [chosenDeliveryId]

    const shipRes = await fetch(
      `${MEDUSA_BACKEND_URL}/store/carts/${encodeURIComponent(cartId)}/checkout-shipping`,
      {
        method: "POST",
        headers: storeHeaders(),
        body: JSON.stringify({ option_ids: optionIds }),
        cache: "no-store",
      }
    )
    if (!shipRes.ok) {
      const errBody = (await shipRes.json().catch(() => ({}))) as { message?: string }
      return {
        ok: false,
        error: errBody.message || "Could not set shipping method for your bag.",
      }
    }

    const { cart: updatedCart } = await sdk.store.cart.retrieve(cartId, {
      fields: "id,total,currency_code,*payment_collection",
    })

    const policies = await getPolicies()
    const totalInr = Number(updatedCart.total ?? 0)

    if (input.paymentMethod === "cod" && totalInr > policies.cod_max_order_value) {
      return {
        ok: false,
        error: `Cash on Delivery is available up to Rs ${policies.cod_max_order_value}. Please pay via UPI or card.`,
      }
    }

    const providerId =
      input.paymentMethod === "cod" ? "pp_cod_cod" : "pp_razorpay_razorpay"

    await sdk.store.payment.initiatePaymentSession(updatedCart, {
      provider_id: providerId,
    })

    const { cart: cartWithPayment } = await sdk.store.cart.retrieve(cartId, {
      fields: "id,total,*payment_collection,*payment_collection.payment_sessions",
    })

    const sessions = cartWithPayment.payment_collection?.payment_sessions ?? []
    const activeSession = sessions.find((s) => s.provider_id === providerId)
    if (!activeSession) {
      return {
        ok: false,
        error: "Could not initialize payment session. Please try again.",
      }
    }

    if (input.paymentMethod === "razorpay") {
      const sData = (activeSession.data ?? {}) as Record<string, unknown>
      return {
        ok: true,
        method: "razorpay",
        razorpay: {
          cartId,
          sessionId: activeSession.id,
          razorpayOrderId: String(sData.razorpay_order_id ?? ""),
          razorpayKeyId: String(sData.razorpay_key_id ?? "rzp_test_geb_fallback"),
          amountPaise: Number(sData.amount_paise ?? Math.round(totalInr * 100)),
          currency: String(sData.currency ?? "INR"),
          mode: sData.mode === "razorpay" ? "razorpay" : "fallback",
          totalInr,
        },
      }
    }

    const currentCustomer = await getCurrentCustomer()
    const alreadyVerifiedPhone =
      Boolean(currentCustomer) &&
      normalizeDigits10(currentCustomer!.phone) === digits10

    return {
      ok: true,
      method: "cod",
      cod: {
        cartId,
        sessionId: activeSession.id,
        totalInr,
        requiresOtp: !alreadyVerifiedPhone,
        phoneE164,
      },
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not start payment."
    return { ok: false, error: message }
  }
}

export async function completeRazorpayCheckoutAction(input: {
  cartId: string
  sessionId: string
  razorpayOrderId: string
  razorpayPaymentId?: string
  razorpaySignature?: string
  paymentMethod?: string
}): Promise<{ ok: true; order: OrderSummaryView } | { ok: false; error: string }> {
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/payments/razorpay/verify`, {
      method: "POST",
      headers: storeHeaders(),
      body: JSON.stringify({
        cart_id: input.cartId,
        session_id: input.sessionId,
        razorpay_order_id: input.razorpayOrderId,
        razorpay_payment_id: input.razorpayPaymentId,
        razorpay_signature: input.razorpaySignature,
        payment_method: input.paymentMethod ?? "upi",
      }),
      cache: "no-store",
    })

    const body = (await res.json().catch(() => ({}))) as {
      order?: OrderSummaryView
      message?: string
    }

    if (!res.ok || !body.order) {
      return {
        ok: false,
        error: body.message || "Payment verification failed. No charge was captured.",
      }
    }

    const jar = await cookies()
    jar.delete(CART_COOKIE)
    revalidatePath("/checkout")
    revalidatePath("/account")

    return { ok: true, order: body.order }
  } catch {
    return {
      ok: false,
      error: "Network error while confirming payment. Check your SMS/email before retrying.",
    }
  }
}

export async function completeCodCheckoutAction(input: {
  cartId: string
  sessionId: string
  phone: string
  code?: string
  fullName: string
  email?: string
}): Promise<{ ok: true; order: OrderSummaryView } | { ok: false; error: string }> {
  try {
    const token = await getCustomerToken()
    const parts = input.fullName.trim().split(/\s+/)
    const firstName = parts[0] || "GEB"
    const lastName = parts.slice(1).join(" ") || ""

    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/payments/cod/confirm`, {
      method: "POST",
      headers: storeHeaders(token),
      body: JSON.stringify({
        cart_id: input.cartId,
        session_id: input.sessionId,
        phone: input.phone,
        code: input.code?.trim() || undefined,
        first_name: firstName,
        last_name: lastName,
        email: input.email?.trim() || undefined,
      }),
      cache: "no-store",
    })

    const body = (await res.json().catch(() => ({}))) as {
      order?: OrderSummaryView
      token?: string
      message?: string
    }

    if (!res.ok || !body.order) {
      return {
        ok: false,
        error: body.message || "Could not confirm Cash on Delivery order.",
      }
    }

    if (body.token) {
      await setCustomerTokenCookie(body.token)
    }

    const jar = await cookies()
    jar.delete(CART_COOKIE)
    revalidatePath("/checkout")
    revalidatePath("/account")

    return { ok: true, order: body.order }
  } catch {
    return {
      ok: false,
      error: "Could not complete your COD order right now. Please try again.",
    }
  }
}
