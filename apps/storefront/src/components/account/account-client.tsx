"use client"

import clsx from "clsx"
import Link from "next/link"
import { useEffect, useState, useTransition } from "react"
import {
  addCustomerAddressAction,
  deleteCustomerAddressAction,
  logoutCustomerAction,
  sendOtpAction,
  syncCustomerPreferencesAction,
  updateCustomerProfileAction,
  verifyOtpLoginAction,
  type CustomerProfileView,
} from "@/lib/data/auth"
import type { OrderSummaryView } from "@/lib/data/orders"
import { formatINR } from "@/lib/format"
import {
  INDIAN_STATES,
  isValidIndianMobile,
  lookupIndianPincode,
  normalizeDigits10,
} from "@/lib/pincode"
import type { GebProduct } from "@/lib/product"
import { useCart } from "../cart/cart-provider"
import { useWishlist } from "../product/wishlist"
import { Button, LinkButton } from "../ui/button"
import { Chip, Notice } from "../ui/chip"
import { Icon } from "../ui/icon"
import { TeeArt } from "../ui/tee-art"

const SAVED_SIZES_KEY = "geb_my_sizes"
const SIZE_OPTIONS = ["XS", "S", "M", "L", "XL", "2XL", "3XL"] as const
const SIZE_CATEGORIES = [
  { handle: "oversized-tees", label: "Oversized Tees" },
  { handle: "shirts", label: "Shirts" },
  { handle: "essentials", label: "Essentials" },
  { handle: "bottomwear", label: "Bottomwear" },
] as const

type AccountTab = "orders" | "addresses" | "wishlist" | "profile"

export function AccountClient({
  initialCustomer,
  initialOrders,
  catalog,
}: {
  initialCustomer: CustomerProfileView | null
  initialOrders: OrderSummaryView[]
  catalog: GebProduct[]
}) {
  const { refresh } = useCart()
  const { handles: wishlistHandles, toggle: toggleWishlist } = useWishlist()

  const [customer, setCustomer] = useState<CustomerProfileView | null>(
    initialCustomer
  )
  const [orders, setOrders] = useState<OrderSummaryView[]>(initialOrders)
  const [tab, setTab] = useState<AccountTab>("orders")

  // Sign-in form state
  const [phone, setPhone] = useState("")
  const [otpSent, setOtpSent] = useState(false)
  const [otpCode, setOtpCode] = useState("")
  const [devOtp, setDevOtp] = useState<string | null>(null)
  const [resendLeft, setResendLeft] = useState(0)
  const [authError, setAuthError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  // Saved sizes synced with localStorage + server
  const [savedSizes, setSavedSizes] = useState<Record<string, string>>(
    initialCustomer?.savedSizes ?? {}
  )

  useEffect(() => {
    try {
      const localSizes = JSON.parse(
        localStorage.getItem(SAVED_SIZES_KEY) ?? "{}"
      ) as Record<string, string>
      setSavedSizes((prev) => ({ ...localSizes, ...prev }))
    } catch {
      /* ignore */
    }
  }, [])

  useEffect(() => {
    if (resendLeft <= 0) {
      return
    }
    const t = window.setTimeout(() => setResendLeft((n) => n - 1), 1000)
    return () => window.clearTimeout(t)
  }, [resendLeft])

  function handleSendOtp(e: React.FormEvent) {
    e.preventDefault()
    setAuthError(null)
    if (!isValidIndianMobile(phone)) {
      setAuthError("Enter a valid 10-digit Indian mobile number.")
      return
    }
    startTransition(async () => {
      const res = await sendOtpAction(phone, "login")
      if (!res.ok) {
        setAuthError(res.error)
        return
      }
      setOtpSent(true)
      setDevOtp(res.devOtp ?? null)
      setResendLeft(res.resendIn)
      setOtpCode("")
    })
  }

  function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault()
    setAuthError(null)
    startTransition(async () => {
      const res = await verifyOtpLoginAction({
        phone,
        code: otpCode,
      })
      if (!res.ok) {
        setAuthError(res.error)
        return
      }

      // Sync local wishlist + saved sizes onto customer metadata on sign-in
      let localSizes: Record<string, string> = {}
      try {
        localSizes = JSON.parse(localStorage.getItem(SAVED_SIZES_KEY) ?? "{}")
      } catch {
        localSizes = {}
      }
      const synced = await syncCustomerPreferencesAction({
        wishlist: wishlistHandles,
        savedSizes: localSizes,
      })
      const activeCustomer = synced ?? res.customer
      setCustomer(activeCustomer)
      setSavedSizes(activeCustomer.savedSizes)
      try {
        localStorage.setItem(
          SAVED_SIZES_KEY,
          JSON.stringify(activeCustomer.savedSizes)
        )
      } catch {
        /* ignore */
      }

      // Reload orders after sign-in (includes any merged guest orders)
      const { getMyOrders } = await import("@/lib/data/orders")
      const myOrders = await getMyOrders()
      setOrders(myOrders)
      await refresh().catch(() => {})
    })
  }

  function handleSignOut() {
    startTransition(async () => {
      await logoutCustomerAction()
      setCustomer(null)
      setOrders([])
      setOtpSent(false)
      setOtpCode("")
      setDevOtp(null)
    })
  }

  if (!customer) {
    return (
      <div className="mx-auto max-w-[460px] px-4 py-10 md:py-16">
        <p className="eyebrow text-muted">Account</p>
        <h1 className="display mt-2 text-[32px] leading-none">
          Sign in with your phone
        </h1>
        <p className="mt-3 text-[14px] text-muted">
          No passwords to forget. One 6-digit code pulls up your orders, saved
          addresses, and sizes.
        </p>

        <div className="mt-6 rounded-lg border border-line bg-surface p-5 md:p-6">
          {authError && <Notice variant="warning" className="mb-4">{authError}</Notice>}

          {!otpSent ? (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div>
                <label
                  htmlFor="account-phone"
                  className="mb-1 block text-[12px] font-bold text-muted"
                >
                  Indian mobile number
                </label>
                <div className="flex">
                  <span className="inline-flex h-input items-center rounded-l-sm border border-r-0 border-line bg-tile px-3 text-[14px] font-bold">
                    +91
                  </span>
                  <input
                    id="account-phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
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
                disabled={pending || phone.length !== 10}
                data-testid="send-otp-btn"
                className="w-full"
              >
                {pending ? "Sending OTP…" : "Get 6-digit OTP"}
              </Button>
              <p className="text-[12px] text-muted">
                By continuing, you agree to GEB&apos;s{" "}
                <Link href="/pages/privacy" className="underline">
                  Privacy Policy
                </Link>{" "}
                and{" "}
                <Link href="/pages/terms" className="underline">
                  Terms
                </Link>
                .
              </p>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-muted">
                  Sent to <strong>+91 {phone}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setOtpSent(false)
                    setAuthError(null)
                  }}
                  className="font-bold underline"
                >
                  Change
                </button>
              </div>

              {devOtp && (
                <Notice variant="offer">
                  Test mode OTP (MSG91 key not set):{" "}
                  <strong data-testid="account-dev-otp">{devOtp}</strong>
                </Notice>
              )}

              <div>
                <label
                  htmlFor="account-otp"
                  className="mb-1 block text-[12px] font-bold text-muted"
                >
                  6-digit OTP
                </label>
                <input
                  id="account-otp"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) =>
                    setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="000000"
                  className="h-input w-full rounded-sm border border-line bg-surface px-3 text-center text-[20px] font-bold tracking-[0.35em]"
                />
              </div>

              <Button
                type="submit"
                disabled={pending || otpCode.length !== 6}
                data-testid="verify-otp-btn"
                className="w-full"
              >
                {pending ? "Verifying…" : "Verify & sign in"}
              </Button>

              <div className="text-center">
                <button
                  type="button"
                  disabled={resendLeft > 0 || pending}
                  onClick={handleSendOtp}
                  className="text-[13px] font-semibold underline underline-offset-4 disabled:no-underline disabled:opacity-50"
                >
                  {resendLeft > 0 ? `Resend OTP in ${resendLeft}s` : "Resend OTP"}
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="mt-6 rounded-lg border border-line bg-surface p-4 text-[13px]">
          <p className="font-bold">Checking on a guest order?</p>
          <p className="mt-1 text-muted">
            You can track any order with just your order number and mobile number.
          </p>
          <Link
            href="/track"
            className="mt-2 inline-flex items-center gap-1 font-bold underline underline-offset-4"
          >
            Track order without signing in <Icon name="arrow-right" size={16} />
          </Link>
        </div>
      </div>
    )
  }

  const displayName =
    [customer.firstName, customer.lastName].filter(Boolean).join(" ") ||
    customer.phone
  const mergedWishHandles = Array.from(
    new Set([...customer.wishlist, ...wishlistHandles])
  )
  const wishProducts = catalog.filter((p) => mergedWishHandles.includes(p.handle))

  return (
    <div className="mx-auto max-w-[1080px] px-4 py-8 md:py-12">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className="eyebrow text-muted">My GEB Account</p>
          <h1 className="display mt-1 text-[28px] md:text-[34px]">{displayName}</h1>
          <p className="mt-1 text-[13px] text-muted">
            Verified phone: <strong>{customer.phone}</strong>
            {customer.email ? ` · ${customer.email}` : ""}
          </p>
        </div>
        <Button
          variant="secondary"
          disabled={pending}
          onClick={handleSignOut}
          data-testid="sign-out-btn"
        >
          Sign out
        </Button>
      </div>

      {/* Tab bar */}
      <div
        role="tablist"
        aria-label="Account sections"
        className="no-scrollbar mt-5 flex gap-2 overflow-x-auto pb-2"
      >
        {(
          [
            { id: "orders", label: `Orders (${orders.length})` },
            { id: "addresses", label: `Addresses (${customer.addresses.length})` },
            {
              id: "wishlist",
              label: `Wishlist & Sizes (${wishProducts.length})`,
            },
            { id: "profile", label: "Profile & Privacy" },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={clsx(
              "h-touch shrink-0 rounded-pill px-4 text-[13px] font-bold transition-colors",
              tab === item.id
                ? "bg-ink text-ground"
                : "border border-line bg-surface text-ink hover:bg-tile"
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {tab === "orders" && <OrdersTab orders={orders} />}
        {tab === "addresses" && (
          <AddressesTab customer={customer} onCustomerChange={setCustomer} />
        )}
        {tab === "wishlist" && (
          <WishlistAndSizesTab
            wishProducts={wishProducts}
            onToggleWish={(handle) => {
              toggleWishlist(handle)
              const nextList = mergedWishHandles.includes(handle)
                ? mergedWishHandles.filter((h) => h !== handle)
                : [...mergedWishHandles, handle]
              setCustomer({ ...customer, wishlist: nextList })
              syncCustomerPreferencesAction({ wishlist: nextList }).catch(() => {})
            }}
            savedSizes={savedSizes}
            onSelectSize={(catHandle, sizeVal) => {
              const next = { ...savedSizes, [catHandle]: sizeVal }
              setSavedSizes(next)
              try {
                localStorage.setItem(SAVED_SIZES_KEY, JSON.stringify(next))
              } catch {
                /* ignore */
              }
              syncCustomerPreferencesAction({ savedSizes: next }).catch(() => {})
            }}
          />
        )}
        {tab === "profile" && (
          <ProfileAndPrivacyTab
            customer={customer}
            orders={orders}
            savedSizes={savedSizes}
            onCustomerChange={setCustomer}
          />
        )}
      </div>
    </div>
  )
}

function OrdersTab({ orders }: { orders: OrderSummaryView[] }) {
  if (!orders.length) {
    return (
      <div className="rounded-lg border border-line bg-surface p-8 text-center">
        <p className="display text-[22px]">No orders yet</p>
        <p className="mt-2 text-[14px] text-muted">
          Once you grab something from a drop, live tracking and invoices live here.
        </p>
        <LinkButton href="/collections/new-drops" className="mt-5">
          Explore New Drops
        </LinkButton>
      </div>
    )
  }

  return (
    <ul className="space-y-4">
      {orders.map((order) => {
        const digits10 = order.shipping_address.phone.replace(/\D/g, "").slice(-10)
        return (
          <li
            key={order.id}
            className="rounded-lg border border-line bg-surface p-4 md:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <div>
                <p className="text-[15px] font-bold">#{order.order_number}</p>
                <p className="text-[12px] text-muted">
                  {new Date(order.created_at).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}{" "}
                  · Est. delivery {order.estimated_delivery}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {order.payment_method === "cod" ? (
                  <Chip variant="info">COD · {formatINR(order.total)}</Chip>
                ) : (
                  <Chip variant="success">Paid · {formatINR(order.total)}</Chip>
                )}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap gap-3">
                {order.items.map((item) => (
                  <div key={item.id} className="flex items-center gap-2">
                    <TeeArt
                      hex={item.colour_hex}
                      className="h-[52px] w-[42px] rounded-xs"
                    />
                    <div className="text-[13px]">
                      <p className="font-semibold">{item.title}</p>
                      <p className="text-[12px] text-muted">
                        {item.size} · Qty {item.quantity}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex gap-3 text-[13px] font-bold">
                <Link
                  href={`/track?order=${encodeURIComponent(order.order_number)}&phone=${encodeURIComponent(digits10)}`}
                  className="inline-flex h-touch items-center gap-1 rounded-pill border-2 border-ink px-4"
                >
                  <Icon name="truck" size={16} /> Track
                </Link>
                <Link
                  href={`/checkout/confirmation/${order.id}`}
                  className="inline-flex h-touch items-center px-2 underline underline-offset-4"
                >
                  Receipt
                </Link>
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function AddressesTab({
  customer,
  onCustomerChange,
}: {
  customer: CustomerProfileView
  onCustomerChange: (c: CustomerProfileView) => void
}) {
  const [adding, setAdding] = useState(customer.addresses.length === 0)
  const [fullName, setFullName] = useState(
    [customer.firstName, customer.lastName].filter(Boolean).join(" ")
  )
  const [phone, setPhone] = useState(normalizeDigits10(customer.phone))
  const [pincode, setPincode] = useState("")
  const [address1, setAddress1] = useState("")
  const [address2, setAddress2] = useState("")
  const [city, setCity] = useState("")
  const [stateName, setStateName] = useState("Karnataka")
  const [isDefault, setIsDefault] = useState(true)
  const [err, setErr] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function onPinChange(raw: string) {
    const clean = raw.replace(/\D/g, "").slice(0, 6)
    setPincode(clean)
    if (clean.length === 6) {
      const info = lookupIndianPincode(clean)
      if (info.city) setCity(info.city)
      if (info.state) setStateName(info.state)
    }
  }

  function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!fullName.trim() || !address1.trim() || !city.trim() || pincode.length !== 6) {
      setErr("Fill in name, 6-digit PIN code, street address, and city.")
      return
    }
    startTransition(async () => {
      const res = await addCustomerAddressAction({
        fullName,
        phone: `+91${normalizeDigits10(phone)}`,
        address1,
        address2,
        city,
        state: stateName,
        pincode,
        isDefaultShipping: isDefault,
      })
      if (!res.ok) {
        setErr(res.error)
        return
      }
      onCustomerChange(res.customer)
      setAdding(false)
      setAddress1("")
      setAddress2("")
      setPincode("")
    })
  }

  return (
    <div className="space-y-4">
      {customer.addresses.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2">
          {customer.addresses.map((addr) => (
            <li
              key={addr.id}
              className="flex flex-col justify-between rounded-lg border border-line bg-surface p-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[14px] font-bold">{addr.name}</p>
                  {addr.isDefaultShipping && <Chip variant="solid">Default</Chip>}
                </div>
                <p className="mt-1 text-[13px] text-ink-soft">
                  {addr.address1}
                  {addr.address2 ? `, ${addr.address2}` : ""}
                </p>
                <p className="text-[13px] text-ink-soft">
                  {addr.city}, {addr.state} {addr.pincode}
                </p>
                <p className="mt-1 text-[12px] text-muted">{addr.phone}</p>
              </div>
              <div className="mt-3 pt-2">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    startTransition(async () => {
                      const res = await deleteCustomerAddressAction(addr.id)
                      if (res.ok) onCustomerChange(res.customer)
                    })
                  }}
                  className="text-[12px] font-bold text-discount-text underline"
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {!adding ? (
        <Button variant="secondary" onClick={() => setAdding(true)}>
          <Icon name="plus" size={16} /> Add new address
        </Button>
      ) : (
        <form
          onSubmit={handleAdd}
          className="max-w-[640px] space-y-4 rounded-lg border border-line bg-surface p-5"
        >
          <h2 className="display text-[18px]">New delivery address</h2>
          {err && <Notice variant="warning">{err}</Notice>}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="addr-name" className="mb-1 block text-[12px] font-bold text-muted">
                Full name *
              </label>
              <input
                id="addr-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="h-input w-full rounded-sm border border-line bg-surface px-3 text-[14px]"
              />
            </div>
            <div>
              <label htmlFor="addr-phone" className="mb-1 block text-[12px] font-bold text-muted">
                10-digit mobile *
              </label>
              <input
                id="addr-phone"
                inputMode="numeric"
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                className="h-input w-full rounded-sm border border-line bg-surface px-3 text-[14px]"
              />
            </div>
            <div>
              <label htmlFor="addr-pin" className="mb-1 block text-[12px] font-bold text-muted">
                PIN code *
              </label>
              <input
                id="addr-pin"
                inputMode="numeric"
                maxLength={6}
                value={pincode}
                onChange={(e) => onPinChange(e.target.value)}
                placeholder="560038"
                className="h-input w-full rounded-sm border border-line bg-surface px-3 text-[14px]"
              />
            </div>
            <div>
              <label htmlFor="addr-city" className="mb-1 block text-[12px] font-bold text-muted">
                City *
              </label>
              <input
                id="addr-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="h-input w-full rounded-sm border border-line bg-surface px-3 text-[14px]"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="addr-line1" className="mb-1 block text-[12px] font-bold text-muted">
                Flat, house no., street *
              </label>
              <input
                id="addr-line1"
                value={address1}
                onChange={(e) => setAddress1(e.target.value)}
                className="h-input w-full rounded-sm border border-line bg-surface px-3 text-[14px]"
              />
            </div>
            <div>
              <label htmlFor="addr-line2" className="mb-1 block text-[12px] font-bold text-muted">
                Landmark (optional)
              </label>
              <input
                id="addr-line2"
                value={address2}
                onChange={(e) => setAddress2(e.target.value)}
                className="h-input w-full rounded-sm border border-line bg-surface px-3 text-[14px]"
              />
            </div>
            <div>
              <label htmlFor="addr-state" className="mb-1 block text-[12px] font-bold text-muted">
                State *
              </label>
              <select
                id="addr-state"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="h-input w-full rounded-sm border border-line bg-surface px-3 text-[14px]"
              >
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-[13px] font-semibold">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="h-4 w-4 accent-ink"
            />
            Set as default delivery address
          </label>

          <div className="flex gap-2">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save address"}
            </Button>
            {customer.addresses.length > 0 && (
              <Button variant="secondary" onClick={() => setAdding(false)}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      )}
    </div>
  )
}

function WishlistAndSizesTab({
  wishProducts,
  onToggleWish,
  savedSizes,
  onSelectSize,
}: {
  wishProducts: GebProduct[]
  onToggleWish: (handle: string) => void
  savedSizes: Record<string, string>
  onSelectSize: (catHandle: string, size: string) => void
}) {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="display text-[18px]">My saved sizes</h2>
        <p className="mt-1 text-[13px] text-muted">
          Preselected automatically whenever you open a product page.
        </p>
        <div className="mt-4 space-y-4">
          {SIZE_CATEGORIES.map((cat) => (
            <div key={cat.handle}>
              <p className="mb-2 text-[13px] font-bold">{cat.label}</p>
              <div className="flex flex-wrap gap-1.5">
                {SIZE_OPTIONS.map((sz) => {
                  const active = savedSizes[cat.handle] === sz
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => onSelectSize(cat.handle, sz)}
                      aria-pressed={active}
                      className={clsx(
                        "h-9 min-w-[42px] rounded-sm border px-2.5 text-[13px] font-bold",
                        active
                          ? "border-ink bg-ink text-ground"
                          : "border-line bg-ground text-ink hover:border-ink"
                      )}
                    >
                      {sz}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="display text-[18px]">Wishlist ({wishProducts.length})</h2>
        {!wishProducts.length ? (
          <p className="mt-3 text-[13px] text-muted">
            Tap the heart on any piece to save it for restock and price-drop alerts.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-line">
            {wishProducts.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-3 first:pt-0">
                <Link href={`/products/${p.handle}`} className="shrink-0">
                  <TeeArt
                    hex={p.colours[0]?.hex ?? "#111111"}
                    className="h-[72px] w-[58px] rounded-xs"
                  />
                </Link>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/products/${p.handle}`}
                    className="block truncate text-[14px] font-bold hover:underline"
                  >
                    {p.title}
                  </Link>
                  <p className="text-[13px] font-semibold">
                    {formatINR(p.price)}{" "}
                    {p.mrp > p.price && (
                      <s className="text-[12px] font-normal text-muted">
                        {formatINR(p.mrp)}
                      </s>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleWish(p.handle)}
                  className="text-[12px] font-bold text-discount-text underline"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function ProfileAndPrivacyTab({
  customer,
  orders,
  savedSizes,
  onCustomerChange,
}: {
  customer: CustomerProfileView
  orders: OrderSummaryView[]
  savedSizes: Record<string, string>
  onCustomerChange: (c: CustomerProfileView) => void
}) {
  const [firstName, setFirstName] = useState(customer.firstName)
  const [lastName, setLastName] = useState(customer.lastName)
  const [birthday, setBirthday] = useState(customer.birthday)
  const [consentWa, setConsentWa] = useState(customer.consents.whatsapp)
  const [consentEmail, setConsentEmail] = useState(customer.consents.email)
  const [savedMsg, setSavedMsg] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSavedMsg(null)
    startTransition(async () => {
      const res = await updateCustomerProfileAction({
        firstName,
        lastName,
        birthday,
        consentWhatsapp: consentWa,
        consentEmail,
      })
      if (res.ok) {
        onCustomerChange(res.customer)
        setSavedMsg("Profile and communication preferences updated.")
      } else {
        setSavedMsg(res.error)
      }
    })
  }

  function handleExportData() {
    const payload = {
      exported_at: new Date().toISOString(),
      act: "India Digital Personal Data Protection (DPDP) Act export",
      customer: {
        ...customer,
        savedSizes,
      },
      orders,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `geb-account-data-${customer.id}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-lg border border-line bg-surface p-5"
      >
        <h2 className="display text-[18px]">Profile & consents</h2>
        {savedMsg && <Notice variant="success">{savedMsg}</Notice>}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="prof-first" className="mb-1 block text-[12px] font-bold text-muted">
              First name
            </label>
            <input
              id="prof-first"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="h-input w-full rounded-sm border border-line bg-surface px-3 text-[14px]"
            />
          </div>
          <div>
            <label htmlFor="prof-last" className="mb-1 block text-[12px] font-bold text-muted">
              Last name
            </label>
            <input
              id="prof-last"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="h-input w-full rounded-sm border border-line bg-surface px-3 text-[14px]"
            />
          </div>
          <div>
            <label htmlFor="prof-bday" className="mb-1 block text-[12px] font-bold text-muted">
              Birthday (for birthday drop perk)
            </label>
            <input
              id="prof-bday"
              type="date"
              value={birthday}
              onChange={(e) => setBirthday(e.target.value)}
              className="h-input w-full rounded-sm border border-line bg-surface px-3 text-[14px]"
            />
          </div>
        </div>

        <div className="space-y-2 border-t border-line pt-3 text-[13px]">
          <p className="font-bold">Communication consent (DPDP Act)</p>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={consentWa}
              onChange={(e) => setConsentWa(e.target.checked)}
              className="h-4 w-4 accent-ink"
            />
            WhatsApp updates for drops, back-in-stock alerts, and offers
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={consentEmail}
              onChange={(e) => setConsentEmail(e.target.checked)}
              className="h-4 w-4 accent-ink"
            />
            Email journal & seasonal archive access
          </label>
        </div>

        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save preferences"}
        </Button>
      </form>

      <section className="space-y-4 rounded-lg border border-line bg-surface p-5">
        <h2 className="display text-[18px]">Your data rights</h2>
        <p className="text-[13px] text-muted">
          Under India&apos;s DPDP Act, you can download a machine-readable copy of
          your profile, consent log, addresses, saved sizes, and orders anytime.
        </p>
        <Button variant="secondary" onClick={handleExportData}>
          Download my data (JSON)
        </Button>
      </section>
    </div>
  )
}
