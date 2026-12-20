"use client"

import Link from "next/link"
import { useState } from "react"
import { formatINR } from "@/lib/format"
import { LinkButton } from "../ui/button"
import { Icon } from "../ui/icon"
import { Notice } from "../ui/chip"
import { Sheet } from "../ui/sheet"
import { ProductImage } from "../ui/product-image"
import { useCart } from "./cart-provider"

export function CartDrawer() {
  const { cart, open, setOpen, pending, error, update, applyCode, freeShippingThreshold } = useCart()
  const [code, setCode] = useState("")
  const [codeMessage, setCodeMessage] = useState<string | null>(null)

  const lines = cart?.lines ?? []
  const total = cart?.total ?? 0
  const remaining = Math.max(0, freeShippingThreshold - total)
  const progress = Math.min(100, (total / freeShippingThreshold) * 100)
  const savings = Math.max(0, (cart?.mrpTotal ?? 0) - total)

  const footer = lines.length ? (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between">
        <span className="text-[14px] font-semibold">Subtotal</span>
        <span className="text-[18px] font-bold">{formatINR(total)}</span>
      </div>
      {savings > 0 && (
        <p className="text-[13px] font-semibold text-success">You save {formatINR(savings)} on MRP</p>
      )}
      <p className="text-[12px] text-muted">Inclusive of all taxes. Shipping and COD fee at checkout.</p>
      <LinkButton href="/checkout" className="w-full" onClick={() => setOpen(false)}>
        <Icon name="lock" size={18} /> Checkout
      </LinkButton>
    </div>
  ) : null

  return (
    <Sheet open={open} onClose={() => setOpen(false)} title={`Your bag${cart?.itemCount ? ` (${cart.itemCount})` : ""}`} side="right" footer={footer}>
      {!lines.length ? (
        <div className="flex flex-col items-center gap-4 py-16 text-center">
          <Icon name="cart" size={40} />
          <p className="display text-[22px]">Your bag is feeling light</p>
          <p className="text-muted">Nothing in here yet. The new drop is a good place to start.</p>
          <LinkButton href="/collections/new-drops" onClick={() => setOpen(false)}>
            Shop the drop
          </LinkButton>
        </div>
      ) : (
        <div className="space-y-5" aria-busy={pending}>
          <div className="space-y-2">
            <p className="text-[13px] font-semibold">
              {remaining > 0 ? (
                <>
                  You&apos;re {formatINR(remaining)} away from <strong>free shipping</strong>
                </>
              ) : (
                <span className="text-success-text">Free shipping unlocked. Nice.</span>
              )}
            </p>
            <div
              className="h-[6px] overflow-hidden rounded-[3px] bg-tile"
              role="progressbar"
              aria-label="Progress to free shipping"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress)}
            >
              <div className="h-full bg-success transition-[width] duration-250" style={{ width: `${progress}%` }} />
            </div>
          </div>

          {error && <Notice variant="warning">{error}</Notice>}

          <ul className="divide-y divide-line">
            {lines.map((line) => (
              <li key={line.id} className="flex gap-3 py-4 first:pt-0">
                <Link href={`/products/${line.handle}`} onClick={() => setOpen(false)} className="shrink-0">
                  <ProductImage handle={line.handle} className="h-[108px] w-[86px] rounded-sm" />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <Link
                    href={`/products/${line.handle}`}
                    onClick={() => setOpen(false)}
                    className="truncate text-[14px] font-semibold"
                  >
                    {line.title}
                  </Link>
                  <p className="text-[12px] text-muted">
                    {line.colour} · Size {line.size}
                  </p>
                  <p className="flex items-baseline gap-2">
                    <span className="text-[14px] font-bold">{formatINR(line.unitPrice * line.quantity)}</span>
                    {line.mrp > line.unitPrice && (
                      <s className="text-[12px] text-muted">{formatINR(line.mrp * line.quantity)}</s>
                    )}
                  </p>
                  <div className="mt-auto flex items-center justify-between">
                    <div className="flex items-center rounded-pill border border-line bg-surface">
                      <button
                        type="button"
                        aria-label={`Decrease quantity of ${line.title}`}
                        className="inline-flex h-touch w-touch items-center justify-center disabled:opacity-40"
                        disabled={pending}
                        onClick={() => update(line.id, line.quantity - 1)}
                      >
                        <Icon name="minus" size={16} />
                      </button>
                      <span className="w-6 text-center text-[14px] font-semibold" aria-live="polite">
                        {line.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase quantity of ${line.title}`}
                        className="inline-flex h-touch w-touch items-center justify-center disabled:opacity-40"
                        disabled={pending || line.quantity >= line.maxQuantity}
                        onClick={() => update(line.id, line.quantity + 1)}
                      >
                        <Icon name="plus" size={16} />
                      </button>
                    </div>
                    <button
                      type="button"
                      className="h-touch px-2 text-[13px] font-semibold text-discount-text underline underline-offset-2"
                      disabled={pending}
                      onClick={() => update(line.id, 0)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <form
            className="space-y-2"
            onSubmit={async (e) => {
              e.preventDefault()
              const ok = await applyCode(code)
              setCodeMessage(ok ? `${code.toUpperCase()} applied.` : null)
            }}
          >
            <label htmlFor="coupon" className="text-[12px] font-semibold text-muted">
              Coupon code
            </label>
            <div className="flex gap-2">
              <input
                id="coupon"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. FIRST10"
                autoCapitalize="characters"
                className="h-input min-w-0 flex-1 rounded-sm border border-line bg-surface px-3 text-[15px] uppercase placeholder:normal-case placeholder:text-subtle"
              />
              <button
                type="submit"
                disabled={!code.trim() || pending}
                className="h-input rounded-sm border-2 border-ink px-4 text-[14px] font-bold disabled:opacity-40"
              >
                Apply
              </button>
            </div>
            {codeMessage && <p className="text-[13px] font-semibold text-success-text">{codeMessage}</p>}
            {cart?.promoCodes.length ? (
              <p className="text-[12px] text-muted">Applied: {cart.promoCodes.join(", ")}</p>
            ) : null}
          </form>

          <Notice variant="offer">
            First order? Use <strong>FIRST10</strong> for 10% off.
          </Notice>
        </div>
      )}
    </Sheet>
  )
}
