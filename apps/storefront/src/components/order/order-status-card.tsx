"use client"

import clsx from "clsx"
import Link from "next/link"
import { useEffect } from "react"
import type { OrderSummaryView } from "@/lib/data/orders"
import { formatINR } from "@/lib/format"
import { useCart } from "../cart/cart-provider"
import { Chip } from "../ui/chip"
import { Icon } from "../ui/icon"
import { TeeArt } from "../ui/tee-art"

export function ClearCartOnMount() {
  const { refresh } = useCart()
  useEffect(() => {
    refresh().catch(() => {})
  }, [refresh])
  return null
}

export function OrderStatusCard({
  order,
  showTrackAction = false,
}: {
  order: OrderSummaryView
  showTrackAction?: boolean
}) {
  const digits10 = order.shipping_address.phone.replace(/\D/g, "").slice(-10)
  const createdLabel = new Date(order.created_at).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })

  // Approximate 5% inclusive GST breakdown for transparency (tax = total * 5 / 105 when tax_total is 0 or reported).
  const approxGst =
    order.tax_total > 0
      ? order.tax_total
      : Math.round(((order.total - order.delivery_fee - order.cod_fee) * 5) / 105)

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-line bg-surface p-4 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
          <div>
            <p className="eyebrow text-muted">Order #{order.order_number}</p>
            <h2 className="display mt-1 text-[24px] leading-tight">
              Estimated delivery: {order.estimated_delivery}
            </h2>
            <p className="mt-1 text-[13px] text-muted">
              Placed on {createdLabel} · {order.shipping_method_label}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {order.shipment?.awb && (
              <Chip variant="solid">
                {order.shipment.courier} · AWB {order.shipment.awb}
              </Chip>
            )}
            {order.payment_method === "cod" ? (
              <Chip variant="info">Cash on Delivery · OTP Verified</Chip>
            ) : (
              <Chip variant="success">Paid · Razorpay</Chip>
            )}
          </div>
        </div>

        <ol aria-label="Order progress" className="mt-5 space-y-4">
          {order.timeline.map((step, idx) => {
            const isLast = idx === order.timeline.length - 1
            return (
              <li key={step.key} className="relative flex gap-3">
                <div className="flex flex-col items-center">
                  <span
                    className={clsx(
                      "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-pill border-2 text-[12px] font-bold",
                      step.state === "done" && "border-ink bg-ink text-ground",
                      step.state === "current" && "border-signal bg-signal text-ink",
                      step.state === "upcoming" && "border-line bg-ground text-muted"
                    )}
                  >
                    {step.state === "done" ? <Icon name="check" size={14} /> : idx + 1}
                  </span>
                  {!isLast && (
                    <span
                      className={clsx(
                        "mt-1 h-full min-h-[20px] w-[2px]",
                        step.state === "done" ? "bg-ink" : "bg-line"
                      )}
                      aria-hidden="true"
                    />
                  )}
                </div>
                <div className="pb-2">
                  <p
                    className={clsx(
                      "text-[14px] font-bold",
                      step.state === "upcoming" && "text-muted"
                    )}
                  >
                    {step.label}
                  </p>
                  <p className="text-[13px] text-muted">{step.detail}</p>
                </div>
              </li>
            )
          })}
        </ol>

        <div className="mt-4 flex flex-wrap gap-4 border-t border-line pt-4">
          {showTrackAction && digits10 && (
            <Link
              href={`/track?order=${encodeURIComponent(order.order_number)}&phone=${encodeURIComponent(digits10)}`}
              className="inline-flex h-touch items-center gap-2 text-[14px] font-bold underline underline-offset-4"
            >
              <Icon name="truck" size={18} /> Open live tracking link
            </Link>
          )}
          <Link
            href={`/orders/${order.id}/invoice`}
            className="inline-flex h-touch items-center gap-2 text-[14px] font-bold underline underline-offset-4"
          >
            Download GST Tax Invoice
          </Link>
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-[1.2fr_0.8fr]">
        <section className="rounded-lg border border-line bg-surface p-4 md:p-6">
          <h3 className="label text-muted">Items ({order.items.length})</h3>
          <ul className="mt-3 divide-y divide-line">
            {order.items.map((item) => (
              <li key={item.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                <TeeArt
                  hex={item.colour_hex}
                  className="h-[88px] w-[70px] shrink-0 rounded-sm"
                />
                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div>
                    {item.handle ? (
                      <Link
                        href={`/products/${item.handle}`}
                        className="text-[14px] font-bold hover:underline"
                      >
                        {item.title}
                      </Link>
                    ) : (
                      <p className="text-[14px] font-bold">{item.title}</p>
                    )}
                    <p className="text-[12px] text-muted">
                      {item.colour ? `${item.colour} · ` : ""}
                      {item.size ? `Size ${item.size} · ` : ""}Qty {item.quantity}
                    </p>
                  </div>
                  <p className="text-[14px] font-bold">{formatINR(item.total)}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <div className="space-y-4">
          <section className="rounded-lg border border-line bg-surface p-4 md:p-5">
            <h3 className="label text-muted">Delivery address</h3>
            <p className="mt-2 text-[14px] font-bold">{order.shipping_address.name}</p>
            <p className="mt-1 text-[13px] text-ink-soft">
              {order.shipping_address.address_1}
              {order.shipping_address.address_2
                ? `, ${order.shipping_address.address_2}`
                : ""}
            </p>
            <p className="text-[13px] text-ink-soft">
              {order.shipping_address.city}, {order.shipping_address.province}{" "}
              {order.shipping_address.postal_code}
            </p>
            <p className="mt-1 text-[13px] text-muted">
              Phone: {order.shipping_address.phone}
            </p>
            {order.gstin && (
              <p className="mt-2 text-[12px] font-semibold text-ink">
                B2B GSTIN: {order.gstin}
              </p>
            )}
          </section>

          <section className="rounded-lg border border-line bg-surface p-4 md:p-5">
            <h3 className="label text-muted">Bill summary</h3>
            <dl className="mt-3 space-y-2 text-[14px]">
              <div className="flex justify-between">
                <dt className="text-muted">Items subtotal</dt>
                <dd className="font-semibold">{formatINR(order.item_subtotal)}</dd>
              </div>
              {order.discount_total > 0 && (
                <div className="flex justify-between text-success-text">
                  <dt>Coupon discount</dt>
                  <dd className="font-semibold">-{formatINR(order.discount_total)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-muted">Shipping</dt>
                <dd className="font-semibold">
                  {order.delivery_fee === 0 ? "FREE" : formatINR(order.delivery_fee)}
                </dd>
              </div>
              {order.cod_fee > 0 && (
                <div className="flex justify-between">
                  <dt className="text-muted">COD handling fee</dt>
                  <dd className="font-semibold">{formatINR(order.cod_fee)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-line pt-2 text-[16px] font-bold">
                <dt>
                  {order.payment_method === "cod" ? "Payable on delivery" : "Total paid"}
                </dt>
                <dd>{formatINR(order.total)}</dd>
              </div>
              <p className="text-[12px] text-muted">
                Inclusive of {formatINR(approxGst)} GST (5%).
              </p>
            </dl>
          </section>
        </div>
      </div>
    </div>
  )
}
