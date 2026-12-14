"use client"

import clsx from "clsx"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { subscribeBackInStockAction } from "@/lib/data/hub"
import { formatINR } from "@/lib/format"
import { stockForColour, variantFor, type GebProduct } from "@/lib/product"
import { WHATSAPP_NUMBER } from "@/lib/medusa"
import { useCart } from "../cart/cart-provider"
import { useAiConcierge } from "../concierge/ai-concierge"
import { Button } from "../ui/button"
import { Chip, Notice } from "../ui/chip"
import { Icon, WhatsAppGlyph } from "../ui/icon"
import { PriceBlock, Rating } from "../ui/price"
import { TeeArt } from "../ui/tee-art"
import { PincodeCheck } from "./pincode-check"
import { SizeChart } from "./size-chart"
import { ColourSwatches, SizeSelector } from "./size-selector"
import { useWishlist } from "./wishlist"

const SAVED_SIZES = "geb_my_sizes"
const FIT_HELP: Record<string, string> = {
  Regular: "True to size. Take your usual.",
  Relaxed: "A little roomier. Take your usual size for an easy fit.",
  Oversized: "Cut big on purpose. Size down once for a less boxy look.",
}

export function ProductDetail({
  product,
  freeShippingThreshold,
  codFee,
  returnWindowDays,
}: {
  product: GebProduct
  freeShippingThreshold: number
  codFee: number
  returnWindowDays: number
}) {
  const router = useRouter()
  const { add, pending, error } = useCart()
  const { setProductContext, openStylist } = useAiConcierge()
  const { has, toggle } = useWishlist()
  const [colour, setColour] = useState(product.colours[0]?.name ?? "")
  const [size, setSize] = useState<string | null>(product.sizes.length === 1 ? product.sizes[0] : null)
  const [sizeError, setSizeError] = useState(false)
  const [chartOpen, setChartOpen] = useState(false)
  const [notifyPhone, setNotifyPhone] = useState("")
  const [notified, setNotified] = useState(false)
  const [showSticky, setShowSticky] = useState(false)
  const actionsRef = useRef<HTMLDivElement>(null)

  const hex = product.colours.find((c) => c.name === colour)?.hex ?? "#8A8780"
  const stock = stockForColour(product, colour)
  const variant = size ? variantFor(product, colour, size) : undefined
  const left = size ? (stock[size] ?? 0) : 0
  const soldOut = !!size && left <= 0
  const category = product.category?.handle ?? "all"

  // Preselect the shopper's saved size for this category (My sizes).
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVED_SIZES) ?? "{}")[category]
      if (saved && product.sizes.includes(saved) && !size) {
        setSize(saved)
      }
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    setProductContext({
      productHandle: product.handle,
      productTitle: product.title,
      fit: product.fit,
      gsm: product.gsm,
      selectedColour: colour,
      selectedSize: size,
    })
    return () => setProductContext(null)
  }, [product.handle, product.title, product.fit, product.gsm, colour, size, setProductContext])

  useEffect(() => {
    const el = actionsRef.current
    if (!el) {
      return
    }
    const observer = new IntersectionObserver(([entry]) => setShowSticky(!entry.isIntersecting && entry.boundingClientRect.top < 0))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  function selectSize(next: string) {
    setSize(next)
    setSizeError(false)
    setNotified(false)
    try {
      const saved = JSON.parse(localStorage.getItem(SAVED_SIZES) ?? "{}")
      localStorage.setItem(SAVED_SIZES, JSON.stringify({ ...saved, [category]: next }))
    } catch {
      /* ignore */
    }
  }

  async function handleAdd(buyNow: boolean) {
    if (!variant) {
      setSizeError(true)
      document.getElementById("size-heading")?.scrollIntoView({ behavior: "smooth", block: "center" })
      return
    }
    if (soldOut) {
      return
    }
    const ok = await add(variant.id, 1, !buyNow)
    if (ok && buyNow) {
      router.push("/checkout")
    }
  }

  const saved = has(product.handle)
  const shareUrl = typeof window !== "undefined" ? window.location.href : ""

  return (
    <div className="md:grid md:grid-cols-[1.1fr_1fr] md:gap-10 md:px-4">
      {/* Gallery: swipe on mobile, stacked on desktop */}
      <section aria-label="Product images" className="relative">
        <div className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto md:grid md:grid-cols-2 md:gap-2 md:overflow-visible">
          {(["front", "back"] as const).map((view, i) => (
            <TeeArt
              key={view}
              hex={hex}
              view={view}
              label={`${product.title} in ${colour}, ${view} view`}
              className={clsx("aspect-[4/5] w-full shrink-0 snap-center md:rounded-sm", i === 0 && "md:col-span-2")}
            />
          ))}
        </div>
        <p className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-pill bg-ground/90 px-3 py-1 text-[12px] font-semibold md:hidden" aria-hidden="true">
          Swipe for back
        </p>
      </section>

      <section className="space-y-6 px-4 pt-5 md:sticky md:top-[72px] md:self-start md:px-0 md:pt-0">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Chip>{product.fit} fit</Chip>
            {product.badge && <Chip variant="solid">{product.badge}</Chip>}
          </div>
          <h1 className="display text-[28px] leading-[1.05]">{product.title}</h1>
          <Rating rating={product.rating} count={product.reviewCount} />
        </div>

        <PriceBlock price={variant?.price ?? product.price} mrp={variant?.mrp ?? product.mrp} />

        <Notice variant="offer">
          <p className="font-semibold">Offers for you</p>
          <ul className="mt-1 list-disc space-y-1 pl-4">
            <li>
              <strong>FIRST10</strong>: 10% off your first order
            </li>
            <li>Free shipping on orders of {formatINR(freeShippingThreshold)} and above</li>
          </ul>
          {product.discount >= 30 && (
            <p className="mt-2 text-[12px] text-muted">Items at 30% off or more can be exchanged but not returned for a refund.</p>
          )}
        </Notice>

        <div className="space-y-3">
          <p className="label">
            Colour: <span className="font-semibold normal-case tracking-normal">{colour}</span>
          </p>
          <ColourSwatches
            colours={product.colours}
            selected={colour}
            onSelect={(c) => {
              setColour(c)
              setNotified(false)
            }}
          />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p id="size-heading" className="label">
              Size{size ? <span className="font-semibold normal-case tracking-normal">: {size}</span> : null}
            </p>
            {product.sizes.length > 1 && (
              <button type="button" onClick={() => setChartOpen(true)} className="inline-flex h-touch items-center gap-1 text-[13px] font-semibold underline underline-offset-2">
                <Icon name="ruler" size={18} /> Size chart
              </button>
            )}
          </div>
          {product.sizes.length > 1 && <p className="text-[13px] text-muted">Select your fit: {FIT_HELP[product.fit] ?? FIT_HELP.Regular}</p>}
          <SizeSelector sizes={product.sizes} stock={stock} selected={size} onSelect={selectSize} />
          <div aria-live="polite">
            {sizeError && <p className="text-[13px] font-semibold text-discount-text">Pick a size first. We&apos;ll wait.</p>}
            {size && !soldOut && left <= 3 && (
              <p className="text-[13px] font-semibold text-discount-text">Only {left} left in {size}. Move fast.</p>
            )}
          </div>
          {soldOut && (
            <form
              className="space-y-2 rounded-lg bg-surface p-4"
              onSubmit={async (e) => {
                e.preventDefault()
                setNotified(true)
                await subscribeBackInStockAction({
                  productHandle: product.handle,
                  productTitle: product.title,
                  colour,
                  size: size ?? "",
                  phone: notifyPhone,
                }).catch(() => {})
              }}
            >
              <p className="text-[14px] font-semibold">
                {size} in {colour} is sold out
              </p>
              {notified ? (
                <p className="text-[13px] font-semibold text-success-text">Done. We&apos;ll ping you on WhatsApp when it&apos;s back.</p>
              ) : (
                <div className="flex gap-2">
                  <label htmlFor="notify-phone" className="sr-only">
                    Mobile number
                  </label>
                  <input
                    id="notify-phone"
                    type="tel"
                    inputMode="numeric"
                    required
                    pattern="[6-9][0-9]{9}"
                    value={notifyPhone}
                    onChange={(e) => setNotifyPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                    placeholder="10-digit mobile"
                    className="h-input min-w-0 flex-1 rounded-sm border border-line bg-surface px-3 text-[15px]"
                  />
                  <button type="submit" className="h-input rounded-sm bg-ink px-4 text-[14px] font-bold text-ground">
                    Notify me
                  </button>
                </div>
              )}
            </form>
          )}
        </div>

        <div ref={actionsRef} className="space-y-3">
          {error && <Notice variant="warning">{error}</Notice>}
          <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
            <Button variant="secondary" disabled={pending || soldOut} onClick={() => handleAdd(false)} data-testid="add-to-cart">
              {pending ? "Adding…" : "Add to bag"}
            </Button>
            <Button disabled={pending || soldOut} onClick={() => handleAdd(true)}>
              Buy now
            </Button>
            <button
              type="button"
              aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
              aria-pressed={saved}
              onClick={() => toggle(product.handle)}
              className="inline-flex h-cta w-cta items-center justify-center rounded-pill border border-line bg-surface"
            >
              <Icon name="heart" filled={saved} />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              data-testid="pdp-ask-stylist"
              onClick={() =>
                openStylist({
                  context: {
                    productHandle: product.handle,
                    productTitle: product.title,
                    fit: product.fit,
                    gsm: product.gsm,
                    selectedColour: colour,
                    selectedSize: size,
                  },
                })
              }
              className="inline-flex h-touch items-center gap-1.5 rounded-pill border border-ink bg-surface px-4 text-[13px] font-bold hover:bg-ink hover:text-ground"
            >
              <Icon name="sparkle" size={16} /> Ask AI Stylist about size &amp; styling
            </button>
            <a
              href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`Hi GEB, I'd like to order ${product.title} (${colour}) internationally.`)}`}
              target="_blank"
              rel="noopener"
              className="inline-flex h-touch items-center gap-2 text-[13px] font-semibold underline underline-offset-2"
            >
              <WhatsAppGlyph size={18} /> Ordering from outside India? Chat with us
            </a>
          </div>
        </div>

        <PincodeCheck freeShippingThreshold={freeShippingThreshold} codFee={codFee} price={variant?.price ?? product.price} />

        <ul className="grid grid-cols-3 gap-2 text-center text-[12px] font-semibold">
          <li className="flex flex-col items-center gap-1 rounded-md bg-surface p-3">
            <Icon name="exchange" size={20} /> {returnWindowDays}-day exchange
          </li>
          <li className="flex flex-col items-center gap-1 rounded-md bg-surface p-3">
            <Icon name="card" size={20} /> UPI and COD
          </li>
          <li className="flex flex-col items-center gap-1 rounded-md bg-surface p-3">
            <Icon name="hanger" size={20} /> Made in India
          </li>
        </ul>

        <ProductTabs product={product} returnWindowDays={returnWindowDays} />

        <ShareRow title={product.title} url={shareUrl} />
      </section>

      <SizeChart fit={product.fit} sizes={product.sizes} open={chartOpen} onClose={() => setChartOpen(false)} modelInfo={product.modelInfo} />

      {/* Mobile sticky buy bar */}
      <div
        className={clsx(
          "fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ground px-4 pb-5 pt-3 transition-transform duration-250 md:hidden",
          showSticky ? "translate-y-0" : "translate-y-full"
        )}
        aria-hidden={!showSticky}
      >
        <p className="mb-2 flex items-center justify-between text-[13px]">
          <span className="truncate font-semibold">
            {colour} · {size ? `Size ${size}` : "Pick a size"}
          </span>
          <span className="font-bold">{formatINR(variant?.price ?? product.price)}</span>
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" tabIndex={showSticky ? 0 : -1} disabled={pending || soldOut} onClick={() => handleAdd(false)}>
            Add to bag
          </Button>
          <Button tabIndex={showSticky ? 0 : -1} disabled={pending || soldOut} onClick={() => handleAdd(true)}>
            Buy now
          </Button>
        </div>
      </div>
    </div>
  )
}

function ProductTabs({ product, returnWindowDays }: { product: GebProduct; returnWindowDays: number }) {
  const tabs = [
    {
      id: "info",
      label: "Product info",
      body: (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          <dt className="text-muted">Fit</dt>
          <dd>{product.fit}</dd>
          <dt className="text-muted">Fabric</dt>
          <dd>{product.fabric}</dd>
          {product.gsm ? (
            <>
              <dt className="text-muted">GSM</dt>
              <dd>{product.gsm}</dd>
            </>
          ) : null}
          <dt className="text-muted">Colours</dt>
          <dd>{product.colours.map((c) => c.name).join(", ")}</dd>
          <dt className="text-muted">Origin</dt>
          <dd>Made in India</dd>
          <dd className="col-span-2 pt-2 text-ink-soft">{product.description}</dd>
        </dl>
      ),
    },
    { id: "story", label: "Design story", body: <p className="text-ink-soft">{product.story}</p> },
    { id: "care", label: "Wash care", body: <p className="text-ink-soft">{product.washCare}</p> },
    {
      id: "returns",
      label: "Returns",
      body: (
        <p className="text-ink-soft">
          Exchange or return within {returnWindowDays} days of delivery. We pick it up from your door. Items bought at 30% off or more, or in Buy 2 Get 1 offers, can be exchanged
          but not refunded.
        </p>
      ),
    },
  ]
  return (
    <div className="divide-y divide-line border-y border-line">
      {tabs.map((tab, i) => (
        <details key={tab.id} open={i === 0} className="group">
          <summary className="flex h-[52px] cursor-pointer list-none items-center justify-between text-[14px] font-bold">
            {tab.label}
            <Icon name="plus" size={18} className="transition-transform duration-150 group-open:rotate-45" />
          </summary>
          <div className="pb-4 text-[14px]">{tab.body}</div>
        </details>
      ))}
    </div>
  )
}

function ShareRow({ title, url }: { title: string; url: string }) {
  const [copied, setCopied] = useState(false)
  const text = encodeURIComponent(`${title} on GEB`)
  const u = encodeURIComponent(url)
  const links = [
    { label: "WhatsApp", href: `https://wa.me/?text=${text}%20${u}` },
    { label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { label: "X", href: `https://x.com/intent/post?text=${text}&url=${u}` },
    { label: "Pinterest", href: `https://pinterest.com/pin/create/button/?url=${u}&description=${text}` },
    { label: "Telegram", href: `https://t.me/share/url?url=${u}&text=${text}` },
  ]
  return (
    <div className="space-y-2">
      <p className="label">Share</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard?.writeText(window.location.href)
            setCopied(true)
          }}
          className="inline-flex h-touch items-center gap-2 rounded-pill border border-line bg-surface px-4 text-[13px] font-semibold"
        >
          <Icon name="share" size={16} /> {copied ? "Copied" : "Copy link"}
        </button>
        {links.map((l) => (
          <a key={l.label} href={l.href} target="_blank" rel="noopener" className="inline-flex h-touch items-center rounded-pill border border-line bg-surface px-4 text-[13px] font-semibold">
            {l.label}
          </a>
        ))}
      </div>
    </div>
  )
}
