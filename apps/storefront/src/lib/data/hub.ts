"use server"

import { revalidatePath, updateTag } from "next/cache"
import { MEDUSA_BACKEND_URL } from "../medusa"
import { getCustomerToken } from "./auth"

export type GstInvoiceLine = {
  title: string
  variant: string
  hsn: string
  quantity: number
  unitGrossInr: number
  grossTotalInr: number
  gstRatePercent: number
  taxableValueInr: number
  cgstInr: number
  sgstInr: number
  igstInr: number
}

export type GstInvoiceView = {
  invoice_number: string
  order_id: string
  order_number: string
  invoice_date: string
  seller: {
    legal_name: string
    gstin: string
    address: string
    state: string
    state_code: string
  }
  buyer: {
    name: string
    phone: string
    address: string
    city: string
    state: string
    pincode: string
    gstin: string | null
  }
  place_of_supply: string
  intra_state: boolean
  payment_method: "Prepaid (Razorpay)" | "Cash on Delivery"
  lines: GstInvoiceLine[]
  shipping_gross_inr: number
  cod_fee_gross_inr: number
  discount_total_inr: number
  taxable_subtotal_inr: number
  total_cgst_inr: number
  total_sgst_inr: number
  total_igst_inr: number
  total_tax_inr: number
  grand_total_inr: number
}

export type ReturnRequestView = {
  id: string
  order_id: string
  order_number: string
  line_item_id: string
  item_title: string
  type: "refund" | "exchange"
  refund_destination: "source" | "wallet" | null
  exchange_size: string | null
  reason: string
  amount: number
  status: string
  pickup_awb: string | null
  pickup_courier: string | null
  created_at: string
}

export type SupportTicketView = {
  id: string
  order_number: string | null
  subject: string
  message: string
  status: string
  resolution_note: string | null
  sla_due_at: string
  created_at: string
}

export type LoyaltyEntryView = {
  id: string
  kind: "points" | "wallet"
  delta: number
  reason: string
  created_at: string
}

export type CustomerHubView = {
  points_balance: number
  wallet_balance: number
  referral_code: string
  ledger: LoyaltyEntryView[]
  returns: ReturnRequestView[]
  tickets: SupportTicketView[]
}

export type ProductReviewView = {
  id: string
  product_handle: string
  author_name: string
  verified_buyer: boolean
  rating: number
  fit_feedback: "small" | "true" | "large"
  title: string
  body: string
  created_at: string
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

export async function getGstInvoice(
  orderId: string
): Promise<GstInvoiceView | null> {
  try {
    const res = await fetch(
      `${MEDUSA_BACKEND_URL}/store/orders/${encodeURIComponent(orderId)}/invoice`,
      {
        headers: storeHeaders(),
        cache: "no-store",
      }
    )
    if (!res.ok) {
      return null
    }
    const data = (await res.json()) as { invoice?: GstInvoiceView }
    return data.invoice ?? null
  } catch {
    return null
  }
}

export async function getCustomerHub(): Promise<CustomerHubView | null> {
  const token = await getCustomerToken()
  if (!token) {
    return null
  }
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/customers/me/hub`, {
      headers: storeHeaders(token),
      cache: "no-store",
    })
    if (!res.ok) {
      return null
    }
    return (await res.json()) as CustomerHubView
  } catch {
    return null
  }
}

export async function requestReturnOrExchangeAction(input: {
  orderId: string
  lineItemId: string
  type: "refund" | "exchange"
  refundDestination?: "source" | "wallet"
  exchangeSize?: string
  reason: string
}): Promise<{ ok: true; returnRequest: ReturnRequestView } | { ok: false; error: string }> {
  const token = await getCustomerToken()
  if (!token) {
    return { ok: false, error: "Please sign in first." }
  }

  const res = await fetch(`${MEDUSA_BACKEND_URL}/store/customers/me/returns`, {
    method: "POST",
    headers: storeHeaders(token),
    body: JSON.stringify({
      order_id: input.orderId,
      line_item_id: input.lineItemId,
      type: input.type,
      refund_destination: input.refundDestination,
      exchange_size: input.exchangeSize,
      reason: input.reason,
    }),
    cache: "no-store",
  })

  const body = (await res.json().catch(() => ({}))) as {
    return_request?: ReturnRequestView
    message?: string
  }

  if (!res.ok || !body.return_request) {
    return {
      ok: false,
      error: body.message || "Could not submit return/exchange request.",
    }
  }

  revalidatePath("/account")
  return { ok: true, returnRequest: body.return_request }
}

export async function createSupportTicketAction(input: {
  orderNumber?: string
  subject: string
  message: string
}): Promise<{ ok: true; ticket: SupportTicketView } | { ok: false; error: string }> {
  const token = await getCustomerToken()
  if (!token) {
    return { ok: false, error: "Please sign in first." }
  }

  const res = await fetch(`${MEDUSA_BACKEND_URL}/store/customers/me/tickets`, {
    method: "POST",
    headers: storeHeaders(token),
    body: JSON.stringify({
      order_number: input.orderNumber?.trim() || undefined,
      subject: input.subject.trim(),
      message: input.message.trim(),
    }),
    cache: "no-store",
  })

  const body = (await res.json().catch(() => ({}))) as {
    ticket?: SupportTicketView
    message?: string
  }

  if (!res.ok || !body.ticket) {
    return {
      ok: false,
      error: body.message || "Could not raise support ticket.",
    }
  }

  revalidatePath("/account")
  return { ok: true, ticket: body.ticket }
}

export async function subscribeBackInStockAction(input: {
  productHandle: string
  productTitle: string
  colour: string
  size: string
  phone: string
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/back-in-stock`, {
      method: "POST",
      headers: storeHeaders(),
      body: JSON.stringify({
        product_handle: input.productHandle,
        product_title: input.productTitle,
        colour: input.colour,
        size: input.size,
        phone: input.phone,
      }),
      cache: "no-store",
    })
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { message?: string }
      return { ok: false, error: body.message || "Check your 10-digit mobile number." }
    }
    return { ok: true }
  } catch {
    return { ok: false, error: "Could not save alert right now." }
  }
}

export async function listProductReviews(
  handle: string
): Promise<ProductReviewView[]> {
  try {
    const res = await fetch(
      `${MEDUSA_BACKEND_URL}/store/products-reviews/${encodeURIComponent(handle)}`,
      {
        headers: storeHeaders(),
        next: { revalidate: 30, tags: [`reviews:${handle}`] },
      }
    )
    if (!res.ok) {
      return []
    }
    const body = (await res.json()) as { reviews?: ProductReviewView[] }
    return body.reviews ?? []
  } catch {
    return []
  }
}

export async function submitProductReviewAction(
  handle: string,
  input: {
    authorName: string
    rating: number
    fitFeedback: "small" | "true" | "large"
    title: string
    body: string
  }
): Promise<{ ok: true; review: ProductReviewView } | { ok: false; error: string }> {
  const token = await getCustomerToken()
  const res = await fetch(
    `${MEDUSA_BACKEND_URL}/store/products-reviews/${encodeURIComponent(handle)}`,
    {
      method: "POST",
      headers: storeHeaders(token),
      body: JSON.stringify({
        author_name: input.authorName.trim(),
        rating: input.rating,
        fit_feedback: input.fitFeedback,
        title: input.title.trim(),
        body: input.body.trim(),
      }),
      cache: "no-store",
    }
  )

  const body = (await res.json().catch(() => ({}))) as {
    review?: ProductReviewView
    message?: string
  }
  if (!res.ok || !body.review) {
    return { ok: false, error: body.message || "Could not submit review." }
  }
  updateTag("review-summaries")
  updateTag(`reviews:${handle}`)
  revalidatePath(`/products/${handle}`)
  return { ok: true, review: body.review }
}
