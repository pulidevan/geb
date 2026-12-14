"use server"

import { MEDUSA_BACKEND_URL } from "../medusa"
import { getCustomerToken } from "./auth"

export type OrderTimelineStep = {
  key: string
  label: string
  detail: string
  state: "done" | "current" | "upcoming"
  timestamp?: string
}

export type OrderLineView = {
  id: string
  title: string
  subtitle: string
  handle: string
  size: string
  colour: string
  colour_hex: string
  quantity: number
  unit_price: number
  total: number
}

export type OrderSummaryView = {
  id: string
  display_id: number
  order_number: string
  created_at: string
  status: string
  fulfillment_status: string
  payment_method: "razorpay" | "cod"
  payment_status: "paid" | "cod_confirmed" | "pending"
  email: string | null
  gstin: string | null
  shipping_address: {
    name: string
    phone: string
    address_1: string
    address_2: string
    city: string
    province: string
    postal_code: string
  }
  shipping_method_label: string
  estimated_delivery: string
  shipment?: {
    courier: string
    awb: string
    status: string
    tracking_url: string | null
  } | null
  items: OrderLineView[]
  item_subtotal: number
  discount_total: number
  delivery_fee: number
  cod_fee: number
  tax_total: number
  total: number
  timeline: OrderTimelineStep[]
}

function storeHeaders(token?: string | null): Record<string, string> {
  const headers: Record<string, string> = {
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

export async function getOrderConfirmation(
  orderId: string
): Promise<OrderSummaryView | null> {
  try {
    const res = await fetch(
      `${MEDUSA_BACKEND_URL}/store/orders/confirmation/${encodeURIComponent(orderId)}`,
      {
        headers: storeHeaders(),
        cache: "no-store",
      }
    )
    if (!res.ok) {
      return null
    }
    const data = (await res.json()) as { order?: OrderSummaryView }
    return data.order ?? null
  } catch {
    return null
  }
}

export async function trackOrderAction(
  orderRef: string,
  phone: string
): Promise<{ ok: true; order: OrderSummaryView } | { ok: false; error: string }> {
  try {
    const params = new URLSearchParams({
      order: orderRef.trim(),
      phone: phone.trim(),
    })
    const res = await fetch(
      `${MEDUSA_BACKEND_URL}/store/orders/track?${params.toString()}`,
      {
        headers: storeHeaders(),
        cache: "no-store",
      }
    )
    const body = (await res.json().catch(() => ({}))) as {
      order?: OrderSummaryView
      message?: string
    }
    if (!res.ok || !body.order) {
      return {
        ok: false,
        error:
          body.message ||
          "We couldn't find an order matching that order number and mobile number.",
      }
    }
    return { ok: true, order: body.order }
  } catch {
    return {
      ok: false,
      error: "Could not check tracking right now. Please try again.",
    }
  }
}

export async function getMyOrders(): Promise<OrderSummaryView[]> {
  const token = await getCustomerToken()
  if (!token) {
    return []
  }
  try {
    const res = await fetch(
      `${MEDUSA_BACKEND_URL}/store/customers/me/orders-summary`,
      {
        headers: storeHeaders(token),
        cache: "no-store",
      }
    )
    if (!res.ok) {
      return []
    }
    const body = (await res.json()) as { orders?: OrderSummaryView[] }
    return body.orders ?? []
  } catch {
    return []
  }
}
