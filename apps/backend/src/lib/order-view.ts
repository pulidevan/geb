import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { GEB_OPS_MODULE } from "../modules/geb-ops"
import type GebOpsModuleService from "../modules/geb-ops/service"
import { tryNormalizeDigits10 } from "./phone"

export type PublicOrderLine = {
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

export type PublicOrderTimelineStep = {
  key: string
  label: string
  detail: string
  state: "done" | "current" | "upcoming"
  timestamp?: string
}

export type PublicOrderView = {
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
  items: PublicOrderLine[]
  item_subtotal: number
  discount_total: number
  delivery_fee: number
  cod_fee: number
  tax_total: number
  total: number
  timeline: PublicOrderTimelineStep[]
}

const ORDER_GRAPH_FIELDS = [
  "id",
  "display_id",
  "created_at",
  "status",
  "fulfillment_status",
  "payment_status",
  "email",
  "metadata",
  "total",
  "item_subtotal",
  "item_total",
  "discount_total",
  "shipping_total",
  "tax_total",
  "shipping_address.*",
  "items.*",
  "items.variant.metadata",
  "shipping_methods.*",
  "payment_collections.id",
  "payment_collections.status",
  "payment_collections.captured_amount",
  "payment_collections.authorized_amount",
  "payment_collections.payment_sessions.provider_id",
  "payment_collections.payment_sessions.status",
]

function estimateWindowLabel(postalCode: string, isExpress: boolean, createdAtIso: string): string {
  const created = new Date(createdAtIso)
  const circle = postalCode.slice(0, 2)
  const sameCity = circle === "56"
  const metros = new Set(["56", "11", "40", "60", "50", "70", "41", "38"])
  const [minDays, maxDays] = isExpress
    ? sameCity
      ? [1, 1]
      : [1, 2]
    : sameCity
      ? [1, 2]
      : metros.has(circle)
        ? [2, 4]
        : [3, 6]

  const addBiz = (days: number) => {
    const d = new Date(created)
    let added = 0
    while (added < days) {
      d.setDate(d.getDate() + 1)
      if (d.getDay() !== 0) {
        added += 1
      }
    }
    return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })
  }

  const earliest = addBiz(minDays)
  const latest = addBiz(maxDays)
  return earliest === latest ? earliest : `${earliest} - ${latest}`
}

function formatRawOrder(order: any): PublicOrderView {
  const shippingMethods = (order.shipping_methods ?? []) as Array<{
    name?: string
    amount?: number
  }>

  const codMethod = shippingMethods.find((sm) =>
    /cash on delivery|cod/i.test(sm.name ?? "")
  )
  const deliveryMethod =
    shippingMethods.find((sm) => !/cash on delivery|cod/i.test(sm.name ?? "")) ??
    shippingMethods[0]

  const sessions = (order.payment_collections ?? []).flatMap(
    (pc: any) => pc?.payment_sessions ?? []
  )
  const providerIds = sessions.map((s: any) => String(s?.provider_id ?? ""))
  const isCod =
    providerIds.some((id: string) => id.includes("cod")) || Boolean(codMethod)

  const capturedAmount = (order.payment_collections ?? []).reduce(
    (sum: number, pc: any) => sum + Number(pc?.captured_amount ?? 0),
    0
  )

  const paymentStatus: PublicOrderView["payment_status"] = isCod
    ? "cod_confirmed"
    : capturedAmount > 0 || order.payment_status === "captured"
      ? "paid"
      : "pending"

  const items: PublicOrderLine[] = (order.items ?? []).map((item: any) => {
    const subtitle = String(item.variant_title ?? item.subtitle ?? "")
    const [size = "", colour = ""] = subtitle.split(" / ")
    const vm = (item.variant?.metadata ?? {}) as Record<string, unknown>
    const qty = Number(item.quantity ?? 1)
    const unitPrice = Number(item.unit_price ?? 0)
    return {
      id: String(item.id),
      title: String(item.product_title ?? item.title ?? "GEB Apparel"),
      subtitle,
      handle: String(item.product_handle ?? ""),
      size,
      colour,
      colour_hex: typeof vm.colour_hex === "string" ? vm.colour_hex : "#8A8780",
      quantity: qty,
      unit_price: unitPrice,
      total: Number(item.total ?? unitPrice * qty),
    }
  })

  const codFee = Number(codMethod?.amount ?? 0)
  const shippingTotal = Number(order.shipping_total ?? 0)
  const deliveryFee = Math.max(0, shippingTotal - codFee)
  const addr = order.shipping_address ?? {}
  const fullName = [addr.first_name, addr.last_name].filter(Boolean).join(" ").trim()
  const postalCode = String(addr.postal_code ?? "")
  const deliveryLabel = String(deliveryMethod?.name ?? "Standard Delivery")
  const isExpress = /express/i.test(deliveryLabel)
  const createdAt = new Date(order.created_at ?? Date.now()).toISOString()
  const estimatedDelivery = estimateWindowLabel(postalCode, isExpress, createdAt)

  const fStatus = String(order.fulfillment_status ?? "not_fulfilled")
  const isShipped = ["shipped", "partially_shipped", "delivered"].includes(fStatus)
  const isDelivered = fStatus === "delivered"
  const isFulfilled = ["fulfilled", "partially_fulfilled"].includes(fStatus) || isShipped

  const timeline: PublicOrderTimelineStep[] = [
    {
      key: "placed",
      label: "Order placed",
      detail: isCod
        ? "Cash on Delivery confirmed via phone OTP"
        : "Prepaid payment verified",
      state: "done",
      timestamp: createdAt,
    },
    {
      key: "warehouse",
      label: "Packing at Bengaluru warehouse",
      detail: "Quality check and barcode scan before dispatch",
      state: isFulfilled ? "done" : "current",
    },
    {
      key: "shipped",
      label: "Handed to courier",
      detail: `${deliveryLabel} to ${addr.city || "your city"} ${postalCode}`,
      state: isShipped ? (isDelivered ? "done" : "current") : "upcoming",
    },
    {
      key: "delivered",
      label: "Out for delivery & delivered",
      detail: `Expected by ${estimatedDelivery}`,
      state: isDelivered ? "done" : "upcoming",
    },
  ]

  const meta = (order.metadata ?? {}) as Record<string, unknown>
  const displayId = Number(order.display_id ?? 1)

  return {
    id: String(order.id),
    display_id: displayId,
    order_number: `GEB-${String(displayId).padStart(4, "0")}`,
    created_at: createdAt,
    status: String(order.status ?? "pending"),
    fulfillment_status: fStatus,
    payment_method: isCod ? "cod" : "razorpay",
    payment_status: paymentStatus,
    email: order.email ? String(order.email) : null,
    gstin: typeof meta.gstin === "string" && meta.gstin ? meta.gstin : null,
    shipping_address: {
      name: fullName || "GEB Shopper",
      phone: String(addr.phone ?? ""),
      address_1: String(addr.address_1 ?? ""),
      address_2: String(addr.address_2 ?? ""),
      city: String(addr.city ?? ""),
      province: String(addr.province ?? ""),
      postal_code: postalCode,
    },
    shipping_method_label: deliveryLabel,
    estimated_delivery: estimatedDelivery,
    items,
    item_subtotal: Number(
      order.item_subtotal ?? items.reduce((s, l) => s + l.unit_price * l.quantity, 0)
    ),
    discount_total: Number(order.discount_total ?? 0),
    delivery_fee: deliveryFee,
    cod_fee: codFee,
    tax_total: Number(order.tax_total ?? 0),
    total: Number(order.total ?? 0),
    timeline,
  }
}

async function attachShipment(
  container: MedusaContainer,
  view: PublicOrderView
): Promise<PublicOrderView> {
  try {
    const ops = container.resolve<GebOpsModuleService>(GEB_OPS_MODULE)
    const rows = await ops.listShipments({ order_id: view.id }, { take: 1 })
    const ship = rows[0]
    if (!ship) {
      return { ...view, shipment: null }
    }
    const updatedTimeline = view.timeline.map((step) => {
      if (step.key === "warehouse") {
        return { ...step, state: "done" as const }
      }
      if (step.key === "shipped") {
        return {
          ...step,
          state: ship.status === "delivered" ? ("done" as const) : ("current" as const),
          detail: `${ship.courier} · AWB ${ship.awb}`,
        }
      }
      if (step.key === "delivered" && ship.status === "delivered") {
        return { ...step, state: "done" as const }
      }
      return step
    })
    return {
      ...view,
      shipment: {
        courier: ship.courier,
        awb: ship.awb,
        status: ship.status,
        tracking_url: ship.tracking_url ?? null,
      },
      timeline: updatedTimeline,
    }
  } catch {
    return { ...view, shipment: null }
  }
}

export async function retrievePublicOrderById(
  container: MedusaContainer,
  orderId: string
): Promise<PublicOrderView> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: ORDER_GRAPH_FIELDS,
    filters: { id: orderId },
  })
  const order = data?.[0]
  if (!order) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Order not found.")
  }
  return attachShipment(container, formatRawOrder(order))
}

export async function listCustomerPublicOrders(
  container: MedusaContainer,
  customerId: string
): Promise<PublicOrderView[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: ORDER_GRAPH_FIELDS,
    filters: { customer_id: customerId },
  })
  const rawList = (data ?? [])
    .map((o) => formatRawOrder(o))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  return Promise.all(rawList.map((v) => attachShipment(container, v)))
}

export async function lookupOrderByNumberAndPhone(
  container: MedusaContainer,
  input: { orderRef: string; phone: string }
): Promise<PublicOrderView> {
  const digits10 = tryNormalizeDigits10(input.phone)
  if (!digits10) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Enter the 10-digit Indian mobile number used on the order."
    )
  }

  const rawRef = input.orderRef.trim()
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  let filters: Record<string, unknown>
  if (rawRef.startsWith("order_")) {
    filters = { id: rawRef }
  } else {
    const cleaned = rawRef.replace(/^(#\s*)?(GEB[-\s]*)?/i, "").trim()
    const num = Number(cleaned)
    if (!Number.isInteger(num) || num <= 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Enter a valid order number (for example GEB-0001 or 1)."
      )
    }
    filters = { display_id: num }
  }

  const { data } = await query.graph({
    entity: "order",
    fields: [...ORDER_GRAPH_FIELDS, "customer_id"],
    filters,
  })

  const order = data?.[0]
  const orderDigits = tryNormalizeDigits10(order?.shipping_address?.phone)

  if (!order || orderDigits !== digits10) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "We could not find an order matching that order number and mobile number."
    )
  }

  return attachShipment(container, formatRawOrder(order))
}
