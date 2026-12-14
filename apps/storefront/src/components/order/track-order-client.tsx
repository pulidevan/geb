"use client"

import { useState, useTransition } from "react"
import { trackOrderAction, type OrderSummaryView } from "@/lib/data/orders"
import { Button } from "../ui/button"
import { Notice } from "../ui/chip"
import { Icon } from "../ui/icon"
import { OrderStatusCard } from "./order-status-card"

export function TrackOrderClient({
  initialOrderRef,
  initialPhone,
  initialOrder,
  initialError,
}: {
  initialOrderRef: string
  initialPhone: string
  initialOrder: OrderSummaryView | null
  initialError: string | null
}) {
  const [orderRef, setOrderRef] = useState(initialOrderRef)
  const [phone, setPhone] = useState(initialPhone)
  const [order, setOrder] = useState<OrderSummaryView | null>(initialOrder)
  const [error, setError] = useState<string | null>(initialError)
  const [pending, startTransition] = useTransition()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const res = await trackOrderAction(orderRef, phone)
      if (!res.ok) {
        setOrder(null)
        setError(res.error)
        return
      }
      setOrder(res.order)
    })
  }

  return (
    <div className="mx-auto max-w-[1040px] px-4 py-8 md:py-12">
      <div className="max-w-[580px]">
        <p className="eyebrow text-muted">Track order</p>
        <h1 className="display mt-1 text-[32px] leading-none md:text-[38px]">
          Where&apos;s my drop?
        </h1>
        <p className="mt-2 text-[14px] text-muted">
          Enter your order number and the 10-digit mobile number used at checkout. No
          login needed.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-6 rounded-lg border border-line bg-surface p-4 md:p-6"
      >
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div>
            <label
              htmlFor="track-order-ref"
              className="mb-1 block text-[12px] font-bold text-muted"
            >
              Order number
            </label>
            <input
              id="track-order-ref"
              required
              value={orderRef}
              onChange={(e) => setOrderRef(e.target.value)}
              placeholder="e.g. GEB-0001"
              className="h-input w-full rounded-sm border border-line bg-surface px-3 text-[15px]"
            />
          </div>

          <div>
            <label
              htmlFor="track-phone"
              className="mb-1 block text-[12px] font-bold text-muted"
            >
              10-digit mobile number
            </label>
            <div className="flex">
              <span className="inline-flex h-input items-center rounded-l-sm border border-r-0 border-line bg-tile px-3 text-[14px] font-bold">
                +91
              </span>
              <input
                id="track-phone"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                required
                value={phone}
                onChange={(e) =>
                  setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                }
                placeholder="9876543210"
                className="h-input min-w-0 flex-1 rounded-r-sm border border-line bg-surface px-3 text-[15px]"
              />
            </div>
          </div>

          <Button
            type="submit"
            disabled={pending || !orderRef.trim() || phone.length !== 10}
            data-testid="track-submit-btn"
          >
            <Icon name="truck" size={18} />
            {pending ? "Checking…" : "Track order"}
          </Button>
        </div>

        {error && <Notice variant="warning" className="mt-4">{error}</Notice>}
      </form>

      {order && (
        <div className="mt-8">
          <OrderStatusCard order={order} />
        </div>
      )}
    </div>
  )
}
