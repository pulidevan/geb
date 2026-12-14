import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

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

const SELLER = {
  legal_name: "GEB Apparel Private Limited",
  gstin: process.env.GEB_SELLER_GSTIN || "29AABCG2026K1Z5",
  address: "Plot 14, KIADB Industrial Area, Bengaluru, Karnataka 560099",
  state: "Karnataka",
  state_code: "29",
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

/**
 * Computes a GST-compliant Indian tax invoice for an order:
 * - Apparel <= Rs 2,500 per piece: 5% GST (2.5% CGST + 2.5% SGST intra-Karnataka, or 5% IGST inter-state)
 * - Apparel > Rs 2,500 per piece: 18% GST (9% CGST + 9% SGST intra-Karnataka, or 18% IGST inter-state)
 * - Uses each product's HSN code (`hs_code` / `metadata.hsn_code`, default `61091000`).
 */
export async function buildGstInvoice(
  container: MedusaContainer,
  orderId: string
): Promise<GstInvoiceView> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "display_id",
      "created_at",
      "metadata",
      "total",
      "discount_total",
      "shipping_total",
      "shipping_address.*",
      "shipping_methods.*",
      "items.*",
      "items.variant.product.hs_code",
      "items.variant.product.metadata",
      "payment_collections.payment_sessions.provider_id",
    ],
    filters: { id: orderId },
  })

  const order = data?.[0]
  if (!order) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Order not found.")
  }

  const displayId = Number(order.display_id ?? 1)
  const orderNumber = `GEB-${String(displayId).padStart(4, "0")}`
  const fyYear = new Date(order.created_at ?? Date.now()).getFullYear()
  const invoiceNumber = `INV/${fyYear}/${String(displayId).padStart(5, "0")}`

  const addr = (order.shipping_address ?? {}) as Record<string, unknown>
  const buyerState = String(addr.province || "Karnataka").trim()
  const intraState = buyerState.toLowerCase() === "karnataka"

  const shippingMethods = (order.shipping_methods ?? []) as Array<{
    name?: string
    amount?: number
  }>
  const codMethod = shippingMethods.find((sm) =>
    /cash on delivery|cod/i.test(sm.name ?? "")
  )
  const codFee = Number(codMethod?.amount ?? 0)
  const shippingTotal = Number(order.shipping_total ?? 0)
  const deliveryFee = Math.max(0, shippingTotal - codFee)

  const sessions = (order.payment_collections ?? []).flatMap(
    (pc: any) => pc?.payment_sessions ?? []
  )
  const isCod =
    sessions.some((s: any) => String(s?.provider_id ?? "").includes("cod")) ||
    Boolean(codMethod)

  const discountTotal = Number(order.discount_total ?? 0)
  const rawItems = (order.items ?? []) as any[]
  const rawMerchTotal = rawItems.reduce(
    (s, it) => s + Number(it.unit_price ?? 0) * Number(it.quantity ?? 1),
    0
  )

  const lines: GstInvoiceLine[] = rawItems.map((item) => {
    const qty = Number(item.quantity ?? 1)
    const unitPrice = Number(item.unit_price ?? 0)
    const lineRaw = unitPrice * qty
    // Pro-rate order-level coupon discount across merchandise lines for accurate GST taxable value.
    const proRatedDiscount =
      rawMerchTotal > 0 ? (lineRaw / rawMerchTotal) * discountTotal : 0
    const netLineGross = Math.max(0, lineRaw - proRatedDiscount)
    const effectiveUnitNet = qty > 0 ? netLineGross / qty : unitPrice

    // Apparel GST slab: 5% at or under Rs 2,500 per piece, 18% above Rs 2,500.
    const gstRate = effectiveUnitNet > 2500 ? 18 : 5
    const taxable = round2(netLineGross / (1 + gstRate / 100))
    const lineTax = round2(netLineGross - taxable)

    const prodMeta = (item.variant?.product?.metadata ?? {}) as Record<
      string,
      unknown
    >
    const hsn = String(
      item.variant?.product?.hs_code || prodMeta.hsn_code || "61091000"
    )

    return {
      title: String(item.product_title ?? item.title ?? "GEB Apparel"),
      variant: String(item.variant_title ?? item.subtitle ?? ""),
      hsn,
      quantity: qty,
      unitGrossInr: unitPrice,
      grossTotalInr: round2(netLineGross),
      gstRatePercent: gstRate,
      taxableValueInr: taxable,
      cgstInr: intraState ? round2(lineTax / 2) : 0,
      sgstInr: intraState ? round2(lineTax / 2) : 0,
      igstInr: intraState ? 0 : lineTax,
    }
  })

  // Shipping & COD handling carry composite supply tax rate (dominant rate, 5%).
  const extraCharges = deliveryFee + codFee
  const extraTaxable = extraCharges > 0 ? round2(extraCharges / 1.05) : 0
  const extraTax = round2(extraCharges - extraTaxable)

  const taxableSubtotal = round2(
    lines.reduce((s, l) => s + l.taxableValueInr, 0) + extraTaxable
  )
  const totalCgst = round2(
    lines.reduce((s, l) => s + l.cgstInr, 0) +
      (intraState ? round2(extraTax / 2) : 0)
  )
  const totalSgst = round2(
    lines.reduce((s, l) => s + l.sgstInr, 0) +
      (intraState ? round2(extraTax / 2) : 0)
  )
  const totalIgst = round2(
    lines.reduce((s, l) => s + l.igstInr, 0) + (intraState ? 0 : extraTax)
  )
  const totalTax = round2(totalCgst + totalSgst + totalIgst)
  const meta = (order.metadata ?? {}) as Record<string, unknown>

  return {
    invoice_number: invoiceNumber,
    order_id: String(order.id),
    order_number: orderNumber,
    invoice_date: new Date(order.created_at ?? Date.now()).toISOString(),
    seller: SELLER,
    buyer: {
      name:
        [addr.first_name, addr.last_name].filter(Boolean).join(" ").trim() ||
        "GEB Customer",
      phone: String(addr.phone ?? ""),
      address: [addr.address_1, addr.address_2].filter(Boolean).join(", "),
      city: String(addr.city ?? ""),
      state: buyerState,
      pincode: String(addr.postal_code ?? ""),
      gstin: typeof meta.gstin === "string" && meta.gstin ? meta.gstin : null,
    },
    place_of_supply: buyerState,
    intra_state: intraState,
    payment_method: isCod ? "Cash on Delivery" : "Prepaid (Razorpay)",
    lines,
    shipping_gross_inr: deliveryFee,
    cod_fee_gross_inr: codFee,
    discount_total_inr: discountTotal,
    taxable_subtotal_inr: taxableSubtotal,
    total_cgst_inr: totalCgst,
    total_sgst_inr: totalSgst,
    total_igst_inr: totalIgst,
    total_tax_inr: totalTax,
    grand_total_inr: Number(order.total ?? 0),
  }
}
