"use client"

import clsx from "clsx"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useMemo, useState, useTransition } from "react"
import {
  sendOtpAction,
  verifyOtpLoginAction,
  type CustomerProfileView,
} from "@/lib/data/auth"
import { applyPromoCode, type CartView } from "@/lib/data/cart"
import {
  completeCodCheckoutAction,
  completeRazorpayCheckoutAction,
  prepareCheckoutSessionAction,
  type CheckoutInitData,
  type PreparedCodSession,
  type PreparedRazorpaySession,
} from "@/lib/data/checkout"
import { formatDeliveryDate, formatINR } from "@/lib/format"
import {
  INDIAN_STATES,
  isValidGstin,
  isValidIndianMobile,
  lookupIndianPincode,
  normalizeDigits10,
} from "@/lib/pincode"
import { useCart } from "../cart/cart-provider"
import { Button, LinkButton } from "../ui/button"
import { Chip, Notice } from "../ui/chip"
import { Icon } from "../ui/icon"
import { Sheet } from "../ui/sheet"
import { TeeArt } from "../ui/tee-art"

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void
      on: (event: string, cb: (res: unknown) => void) => void
    }
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") {
    return Promise.resolve(false)
  }
  if (window.Razorpay) {
    return Promise.resolve(true)
  }
  return new Promise((resolve) => {
    const script = document.createElement("script")
    script.src = "https://checkout.razorpay.com/v1/checkout.js"
    script.async = true
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
}

export function CheckoutForm({ init }: { init: CheckoutInitData }) {
  const router = useRouter()
  const { refresh } = useCart()

  const [cart, setCart] = useState<CartView | null>(init.cart)
  const [customer, setCustomer] = useState<CustomerProfileView | null>(init.customer)

  const [phone, setPhone] = useState(init.savedAddressDraft.phone)
  const [email, setEmail] = useState(init.savedAddressDraft.email)
  const [fullName, setFullName] = useState(init.savedAddressDraft.fullName)
  const [pincode, setPincode] = useState(init.savedAddressDraft.pincode)
  const [address1, setAddress1] = useState(init.savedAddressDraft.address1)
  const [address2, setAddress2] = useState(init.savedAddressDraft.address2)
  const [city, setCity] = useState(init.savedAddressDraft.city)
  const [stateName, setStateName] = useState(
    init.savedAddressDraft.state || "Karnataka"
  )
  const [showGstin, setShowGstin] = useState(Boolean(init.savedAddressDraft.gstin))
  const [gstin, setGstin] = useState(init.savedAddressDraft.gstin)

  const defaultOptionId =
    init.deliveryOptions.find((o) => o.code === "standard")?.id ??
    init.deliveryOptions[0]?.id ??
    ""
  const [shippingOptionId, setShippingOptionId] = useState(defaultOptionId)
  const [paymentMethod, setPaymentMethod] = useState<"razorpay" | "cod">("razorpay")

  const [couponCode, setCouponCode] = useState("")
  const [couponFeedback, setCouponFeedback] = useState<string | null>(null)
  const [summaryOpenMobile, setSummaryOpenMobile] = useState(false)

  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  // Inline phone sign-in state (optional for guests)
  const [loginSheetOpen, setLoginSheetOpen] = useState(false)
  const [loginOtpCode, setLoginOtpCode] = useState("")
  const [loginDevOtp, setLoginDevOtp] = useState<string | null>(null)
  const [loginOtpSent, setLoginOtpSent] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)

  // Fallback Razorpay test gateway sheet
  const [testGatewaySession, setTestGatewaySession] =
    useState<PreparedRazorpaySession | null>(null)
  const [testPayChannel, setTestPayChannel] = useState<"upi" | "card">("upi")

  // COD OTP confirmation sheet
  const [codSession, setCodSession] = useState<PreparedCodSession | null>(null)
  const [codOtpCode, setCodOtpCode] = useState("")
  const [codDevOtp, setCodDevOtp] = useState<string | null>(null)
  const [codResendLeft, setCodResendLeft] = useState(0)
  const [codError, setCodError] = useState<string | null>(null)

  useEffect(() => {
    if (codResendLeft <= 0) {
      return
    }
    const timer = window.setTimeout(() => setCodResendLeft((n) => n - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [codResendLeft])

  // Prefill PIN code saved from PDP if none is set yet.
  useEffect(() => {
    if (!pincode) {
      const savedPin = localStorage.getItem("geb_pincode")
      if (savedPin && /^[1-9][0-9]{5}$/.test(savedPin)) {
        handlePincodeChange(savedPin)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const pinLookup = useMemo(() => lookupIndianPincode(pincode), [pincode])

  function handlePincodeChange(raw: string) {
    const clean = raw.replace(/\D/g, "").slice(0, 6)
    setPincode(clean)
    if (clean.length === 6) {
      const info = lookupIndianPincode(clean)
      if (info.city) {
        setCity(info.city)
      }
      if (info.state) {
        setStateName(info.state)
      }
      if (info.estimate?.serviceable) {
        localStorage.setItem("geb_pincode", clean)
        if (!info.estimate.cod && paymentMethod === "cod") {
          setPaymentMethod("razorpay")
        }
      }
    }
  }

  if (!cart || !cart.lines.length) {
    return (
      <div className="mx-auto max-w-[540px] px-4 py-16 text-center">
        <p className="eyebrow text-muted">Checkout</p>
        <h1 className="display mt-2 text-[32px]">Your bag is empty</h1>
        <p className="mt-3 text-[15px] text-muted">
          Add something from the latest drop before heading to checkout.
        </p>
        <LinkButton href="/shop" className="mt-6">
          Browse the collection
        </LinkButton>
      </div>
    )
  }

  const itemTotal = cart.total
  const selectedShipping = init.deliveryOptions.find(
    (o) => o.id === shippingOptionId
  )
  const deliveryFee =
    selectedShipping?.code === "standard" &&
    itemTotal >= init.policies.free_shipping_threshold
      ? 0
      : (selectedShipping?.amount ?? 0)

  const codAllowedByPin =
    !pinLookup.estimate ||
    (pinLookup.estimate.serviceable && pinLookup.estimate.cod)
  const codFee = paymentMethod === "cod" ? init.policies.cod_fee : 0
  const estimatedGrandTotal = itemTotal + deliveryFee + codFee
  const codAllowedByValue =
    itemTotal + deliveryFee + init.policies.cod_fee <=
    init.policies.cod_max_order_value
  const codEligible =
    init.policies.cod_enabled && codAllowedByPin && codAllowedByValue

  const phoneVerifiedMatches =
    Boolean(customer) && normalizeDigits10(customer!.phone) === normalizeDigits10(phone)

  async function handleApplyCoupon(e: React.FormEvent) {
    e.preventDefault()
    if (!couponCode.trim()) {
      return
    }
    setCouponFeedback(null)
    const res = await applyPromoCode(couponCode)
    if (res.cart) {
      setCart(res.cart)
      refresh().catch(() => {})
    }
    setCouponFeedback(res.ok ? `${couponCode.trim().toUpperCase()} applied.` : res.error)
  }

  async function handleQuickSignInSend() {
    setLoginError(null)
    if (!isValidIndianMobile(phone)) {
      setLoginError("Enter a valid 10-digit Indian mobile number first.")
      return
    }
    const res = await sendOtpAction(phone, "login")
    if (!res.ok) {
      setLoginError(res.error)
      return
    }
    setLoginOtpSent(true)
    setLoginDevOtp(res.devOtp ?? null)
  }

  async function handleQuickSignInVerify(e: React.FormEvent) {
    e.preventDefault()
    setLoginError(null)
    const res = await verifyOtpLoginAction({
      phone,
      code: loginOtpCode,
      email: email || undefined,
    })
    if (!res.ok) {
      setLoginError(res.error)
      return
    }
    setCustomer(res.customer)
    if (!fullName && (res.customer.firstName || res.customer.lastName)) {
      setFullName(
        [res.customer.firstName, res.customer.lastName].filter(Boolean).join(" ")
      )
    }
    if (!email && res.customer.email) {
      setEmail(res.customer.email)
    }
    const defAddr =
      res.customer.addresses.find((a) => a.isDefaultShipping) ??
      res.customer.addresses[0]
    if (defAddr && !address1) {
      setFullName(defAddr.name || fullName)
      setAddress1(defAddr.address1)
      setAddress2(defAddr.address2)
      setPincode(defAddr.pincode)
      setCity(defAddr.city)
      setStateName(defAddr.state || stateName)
    }
    setLoginSheetOpen(false)
    setLoginOtpCode("")
  }

  function handlePlaceOrderSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!isValidIndianMobile(phone)) {
      setError("Enter a valid 10-digit Indian mobile number.")
      return
    }
    if (!fullName.trim()) {
      setError("Enter the recipient's full name.")
      return
    }
    if (pincode.length !== 6 || !pinLookup.estimate?.serviceable) {
      setError(
        pinLookup.estimate && !pinLookup.estimate.serviceable
          ? pinLookup.estimate.reason
          : "Enter a serviceable 6-digit Indian PIN code."
      )
      return
    }
    if (!address1.trim() || !city.trim() || !stateName.trim()) {
      setError("Complete your flat/house address, city, and state.")
      return
    }
    if (showGstin && gstin.trim() && !isValidGstin(gstin)) {
      setError("Check your 15-character GSTIN (for example 29ABCDE1234F1Z5).")
      return
    }

    startTransition(async () => {
      const prep = await prepareCheckoutSessionAction({
        phone,
        email: email.trim() || undefined,
        fullName,
        address1,
        address2,
        city,
        state: stateName,
        pincode,
        gstin: showGstin ? gstin : undefined,
        shippingOptionId,
        paymentMethod,
      })

      if (!prep.ok) {
        setError(prep.error)
        return
      }

      if (prep.method === "razorpay") {
        if (prep.razorpay.mode === "fallback") {
          setTestGatewaySession(prep.razorpay)
          return
        }

        const loaded = await loadRazorpayScript()
        if (!loaded || !window.Razorpay) {
          setError("Could not load Razorpay checkout. Check your connection and retry.")
          return
        }

        const rzp = new window.Razorpay({
          key: prep.razorpay.razorpayKeyId,
          amount: prep.razorpay.amountPaise,
          currency: prep.razorpay.currency,
          name: "GEB",
          description: "GEB Apparel Order",
          order_id: prep.razorpay.razorpayOrderId,
          prefill: {
            name: fullName,
            email: email || undefined,
            contact: `+91${normalizeDigits10(phone)}`,
          },
          theme: { color: "#111111" },
          handler: async (response: Record<string, string>) => {
            const done = await completeRazorpayCheckoutAction({
              cartId: prep.razorpay.cartId,
              sessionId: prep.razorpay.sessionId,
              razorpayOrderId:
                response.razorpay_order_id || prep.razorpay.razorpayOrderId,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
              paymentMethod: "razorpay",
            })
            if (!done.ok) {
              setError(done.error)
              return
            }
            await refresh().catch(() => {})
            router.push(`/checkout/confirmation/${done.order.id}`)
          },
        })
        rzp.on("payment.failed", () => {
          setError("Payment wasn't completed. Your bag is reserved — try UPI or another card.")
        })
        rzp.open()
        return
      }

      // COD flow
      if (!prep.cod.requiresOtp) {
        const done = await completeCodCheckoutAction({
          cartId: prep.cod.cartId,
          sessionId: prep.cod.sessionId,
          phone,
          fullName,
          email,
        })
        if (!done.ok) {
          setError(done.error)
          return
        }
        await refresh().catch(() => {})
        router.push(`/checkout/confirmation/${done.order.id}`)
        return
      }

      // Send COD OTP automatically and open confirmation sheet
      const otpRes = await sendOtpAction(phone, "cod")
      if (!otpRes.ok) {
        setError(otpRes.error)
        return
      }
      setCodSession(prep.cod)
      setCodDevOtp(otpRes.devOtp ?? null)
      setCodResendLeft(otpRes.resendIn)
      setCodOtpCode("")
      setCodError(null)
    })
  }

  function handleApproveTestRazorpay() {
    if (!testGatewaySession) {
      return
    }
    startTransition(async () => {
      const done = await completeRazorpayCheckoutAction({
        cartId: testGatewaySession.cartId,
        sessionId: testGatewaySession.sessionId,
        razorpayOrderId: testGatewaySession.razorpayOrderId,
        razorpayPaymentId: `pay_test_${testPayChannel}_${Date.now()}`,
        paymentMethod: testPayChannel,
      })
      if (!done.ok) {
        setTestGatewaySession(null)
        setError(done.error)
        return
      }
      setTestGatewaySession(null)
      await refresh().catch(() => {})
      router.push(`/checkout/confirmation/${done.order.id}`)
    })
  }

  function handleConfirmCodOtp(e: React.FormEvent) {
    e.preventDefault()
    if (!codSession) {
      return
    }
    setCodError(null)
    startTransition(async () => {
      const done = await completeCodCheckoutAction({
        cartId: codSession.cartId,
        sessionId: codSession.sessionId,
        phone,
        code: codOtpCode,
        fullName,
        email,
      })
      if (!done.ok) {
        setCodError(done.error)
        return
      }
      setCodSession(null)
      await refresh().catch(() => {})
      router.push(`/checkout/confirmation/${done.order.id}`)
    })
  }

  return (
    <div className="mx-auto max-w-[1140px] px-4 py-6 md:py-10">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <p className="eyebrow text-muted">Secure checkout</p>
          <h1 className="display mt-1 text-[28px] md:text-[34px]">One step to drop</h1>
        </div>
        <Link
          href="/shop"
          className="text-[13px] font-semibold underline underline-offset-4"
        >
          Keep shopping
        </Link>
      </div>

      {/* Collapsible summary bar on mobile */}
      <div className="mb-5 rounded-lg border border-line bg-surface md:hidden">
        <button
          type="button"
          onClick={() => setSummaryOpenMobile((v) => !v)}
          aria-expanded={summaryOpenMobile}
          className="flex h-[52px] w-full items-center justify-between px-4 text-[14px] font-bold"
        >
          <span className="flex items-center gap-2">
            <Icon name="cart" size={18} />
            {summaryOpenMobile ? "Hide" : "Show"} order summary ({cart.itemCount})
          </span>
          <span>{formatINR(estimatedGrandTotal)}</span>
        </button>
        {summaryOpenMobile && (
          <div className="border-t border-line p-4">
            <OrderSummaryPanel
              cart={cart}
              deliveryFee={deliveryFee}
              codFee={codFee}
              total={estimatedGrandTotal}
              couponCode={couponCode}
              setCouponCode={setCouponCode}
              couponFeedback={couponFeedback}
              onApplyCoupon={handleApplyCoupon}
            />
          </div>
        )}
      </div>

      <div className="grid gap-8 md:grid-cols-[1.25fr_0.85fr]">
        <form onSubmit={handlePlaceOrderSubmit} className="space-y-6" noValidate>
          {error && <Notice variant="warning">{error}</Notice>}

          {/* 1. Contact */}
          <section className="space-y-4 rounded-lg border border-line bg-surface p-4 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="display text-[18px]">1. Contact</h2>
              {customer ? (
                <Chip variant="success">
                  Signed in · {customer.phone}
                </Chip>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setLoginError(null)
                    setLoginSheetOpen(true)
                  }}
                  className="text-[13px] font-bold underline underline-offset-4"
                >
                  Have an account? Sign in with OTP
                </button>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="checkout-phone"
                  className="mb-1 block text-[12px] font-bold text-muted"
                >
                  Mobile number (for delivery & WhatsApp updates) *
                </label>
                <div className="flex">
                  <span className="inline-flex h-input items-center rounded-l-sm border border-r-0 border-line bg-tile px-3 text-[14px] font-bold">
                    +91
                  </span>
                  <input
                    id="checkout-phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    maxLength={10}
                    required
                    value={phone}
                    onChange={(e) =>
                      setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                    }
                    placeholder="10-digit mobile"
                    className="h-input min-w-0 flex-1 rounded-r-sm border border-line bg-surface px-3 text-[15px]"
                  />
                </div>
                {phoneVerifiedMatches && (
                  <p className="mt-1 text-[12px] font-semibold text-success-text">
                    OTP verified — instant COD & order tracking unlocked.
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="checkout-email"
                  className="mb-1 block text-[12px] font-bold text-muted"
                >
                  Email (optional, for GST invoice PDF)
                </label>
                <input
                  id="checkout-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-input w-full rounded-sm border border-line bg-surface px-3 text-[15px]"
                />
              </div>
            </div>
          </section>

          {/* 2. Delivery address */}
          <section className="space-y-4 rounded-lg border border-line bg-surface p-4 md:p-6">
            <h2 className="display text-[18px]">2. Delivery address</h2>

            {customer && customer.addresses.length > 0 && (
              <div className="space-y-2">
                <p className="text-[12px] font-bold text-muted">Saved addresses</p>
                <div className="flex flex-wrap gap-2">
                  {customer.addresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => {
                        setFullName(addr.name || fullName)
                        if (addr.phone) {
                          setPhone(normalizeDigits10(addr.phone))
                        }
                        setAddress1(addr.address1)
                        setAddress2(addr.address2)
                        handlePincodeChange(addr.pincode)
                        if (addr.city) setCity(addr.city)
                        if (addr.state) setStateName(addr.state)
                      }}
                      className="rounded-sm border border-line bg-ground px-3 py-2 text-left text-[13px] hover:border-ink"
                    >
                      <span className="block font-bold">{addr.name}</span>
                      <span className="block text-muted">
                        {addr.address1}, {addr.city} {addr.pincode}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="checkout-name"
                  className="mb-1 block text-[12px] font-bold text-muted"
                >
                  Full name *
                </label>
                <input
                  id="checkout-name"
                  autoComplete="name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="h-input w-full rounded-sm border border-line bg-surface px-3 text-[15px]"
                />
              </div>

              <div>
                <label
                  htmlFor="checkout-pincode"
                  className="mb-1 block text-[12px] font-bold text-muted"
                >
                  PIN code *
                </label>
                <input
                  id="checkout-pincode"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  maxLength={6}
                  required
                  value={pincode}
                  onChange={(e) => handlePincodeChange(e.target.value)}
                  placeholder="560038"
                  className="h-input w-full rounded-sm border border-line bg-surface px-3 text-[15px] tracking-wider"
                />
                {pinLookup.estimate && (
                  <p
                    className={clsx(
                      "mt-1 text-[12px] font-semibold",
                      pinLookup.estimate.serviceable
                        ? "text-success-text"
                        : "text-discount-text"
                    )}
                  >
                    {pinLookup.estimate.serviceable
                      ? `Delivers by ${formatDeliveryDate(new Date(pinLookup.estimate.latest))}${pinLookup.estimate.cod ? " · COD available" : " · Prepaid only"}`
                      : pinLookup.estimate.reason}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="checkout-city"
                  className="mb-1 block text-[12px] font-bold text-muted"
                >
                  City / Town *
                </label>
                <input
                  id="checkout-city"
                  autoComplete="address-level2"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Bengaluru"
                  className="h-input w-full rounded-sm border border-line bg-surface px-3 text-[15px]"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="checkout-address1"
                  className="mb-1 block text-[12px] font-bold text-muted"
                >
                  Flat, house no., building, street *
                </label>
                <input
                  id="checkout-address1"
                  autoComplete="address-line1"
                  required
                  value={address1}
                  onChange={(e) => setAddress1(e.target.value)}
                  placeholder="42, 12th Main, Indiranagar"
                  className="h-input w-full rounded-sm border border-line bg-surface px-3 text-[15px]"
                />
              </div>

              <div>
                <label
                  htmlFor="checkout-address2"
                  className="mb-1 block text-[12px] font-bold text-muted"
                >
                  Area / Landmark (optional)
                </label>
                <input
                  id="checkout-address2"
                  autoComplete="address-line2"
                  value={address2}
                  onChange={(e) => setAddress2(e.target.value)}
                  placeholder="Near Metro Pillar 54"
                  className="h-input w-full rounded-sm border border-line bg-surface px-3 text-[15px]"
                />
              </div>

              <div>
                <label
                  htmlFor="checkout-state"
                  className="mb-1 block text-[12px] font-bold text-muted"
                >
                  State *
                </label>
                <select
                  id="checkout-state"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="h-input w-full rounded-sm border border-line bg-surface px-3 text-[15px]"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-semibold">
                <input
                  type="checkbox"
                  checked={showGstin}
                  onChange={(e) => setShowGstin(e.target.checked)}
                  className="h-4 w-4 accent-ink"
                />
                Claim B2B GST input credit (add GSTIN)
              </label>
              {showGstin && (
                <div className="mt-2">
                  <label htmlFor="checkout-gstin" className="sr-only">
                    15-character GSTIN
                  </label>
                  <input
                    id="checkout-gstin"
                    maxLength={15}
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value.toUpperCase())}
                    placeholder="29ABCDE1234F1Z5"
                    className="h-input w-full rounded-sm border border-line bg-surface px-3 text-[15px] uppercase sm:max-w-[280px]"
                  />
                </div>
              )}
            </div>
          </section>

          {/* 3. Shipping speed */}
          <section className="space-y-3 rounded-lg border border-line bg-surface p-4 md:p-6">
            <h2 className="display text-[18px]">3. Delivery speed</h2>
            <div className="space-y-2" role="radiogroup" aria-label="Delivery speed">
              {init.deliveryOptions.map((opt) => {
                const isFree =
                  opt.code === "standard" &&
                  itemTotal >= init.policies.free_shipping_threshold
                const price = isFree ? 0 : opt.amount
                const checked = shippingOptionId === opt.id
                return (
                  <label
                    key={opt.id}
                    className={clsx(
                      "flex cursor-pointer items-center justify-between rounded-md border-2 p-3 transition-colors",
                      checked ? "border-ink bg-ground" : "border-line bg-surface"
                    )}
                  >
                    <span className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="shipping-option"
                        checked={checked}
                        onChange={() => setShippingOptionId(opt.id)}
                        className="h-4 w-4 accent-ink"
                      />
                      <span>
                        <span className="block text-[14px] font-bold">{opt.name}</span>
                        <span className="block text-[12px] text-muted">
                          {opt.description}
                        </span>
                      </span>
                    </span>
                    <span className="text-[14px] font-bold">
                      {price === 0 ? (
                        <span className="text-success-text">FREE</span>
                      ) : (
                        formatINR(price)
                      )}
                    </span>
                  </label>
                )
              })}
            </div>
          </section>

          {/* 4. Payment method */}
          <section className="space-y-3 rounded-lg border border-line bg-surface p-4 md:p-6">
            <h2 className="display text-[18px]">4. Payment</h2>
            <div className="space-y-2" role="radiogroup" aria-label="Payment method">
              <label
                className={clsx(
                  "flex cursor-pointer items-start justify-between gap-3 rounded-md border-2 p-3 transition-colors",
                  paymentMethod === "razorpay"
                    ? "border-ink bg-ground"
                    : "border-line bg-surface"
                )}
              >
                <span className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="payment-method"
                    value="razorpay"
                    checked={paymentMethod === "razorpay"}
                    onChange={() => setPaymentMethod("razorpay")}
                    className="mt-1 h-4 w-4 accent-ink"
                  />
                  <span>
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-[14px] font-bold">
                        UPI, Cards, Netbanking & Wallets
                      </span>
                      <Chip variant="success">No extra fee</Chip>
                    </span>
                    <span className="mt-1 block text-[12px] text-muted">
                      GPay, PhonePe, Paytm, Visa/Mastercard/RuPay & EMI via Razorpay.
                    </span>
                  </span>
                </span>
                <Icon name="card" size={20} className="shrink-0" />
              </label>

              <label
                className={clsx(
                  "flex items-start justify-between gap-3 rounded-md border-2 p-3 transition-colors",
                  !codEligible && "cursor-not-allowed opacity-60",
                  codEligible && "cursor-pointer",
                  paymentMethod === "cod"
                    ? "border-ink bg-ground"
                    : "border-line bg-surface"
                )}
              >
                <span className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="payment-method"
                    value="cod"
                    disabled={!codEligible}
                    checked={paymentMethod === "cod"}
                    onChange={() => setPaymentMethod("cod")}
                    className="mt-1 h-4 w-4 accent-ink"
                  />
                  <span>
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-[14px] font-bold">Cash on Delivery</span>
                      <Chip>+{formatINR(init.policies.cod_fee)} fee</Chip>
                    </span>
                    <span className="mt-1 block text-[12px] text-muted">
                      {!codAllowedByPin
                        ? "Not available for this PIN code."
                        : !codAllowedByValue
                          ? `Available on orders up to ${formatINR(init.policies.cod_max_order_value)}.`
                          : phoneVerifiedMatches
                            ? "Phone already verified — one-tap COD ready."
                            : "Pay by cash or UPI at the door. Confirmed via 6-digit SMS OTP."}
                    </span>
                  </span>
                </span>
              </label>
            </div>
          </section>

          <Button
            type="submit"
            size="lg"
            disabled={pending}
            data-testid="place-order-btn"
            className="w-full"
          >
            <Icon name="lock" size={18} />
            {pending
              ? "Processing…"
              : paymentMethod === "cod"
                ? phoneVerifiedMatches
                  ? `Place COD order · ${formatINR(estimatedGrandTotal)}`
                  : `Verify OTP & place COD order · ${formatINR(estimatedGrandTotal)}`
                : `Pay ${formatINR(estimatedGrandTotal)}`}
          </Button>

          <p className="text-center text-[12px] text-muted">
            No card details touch GEB servers. All prices include 5% GST.
          </p>
        </form>

        {/* Desktop sticky summary */}
        <aside className="hidden md:block">
          <div className="sticky top-[72px] rounded-lg border border-line bg-surface p-6">
            <h2 className="display mb-4 text-[18px]">
              Your bag ({cart.itemCount})
            </h2>
            <OrderSummaryPanel
              cart={cart}
              deliveryFee={deliveryFee}
              codFee={codFee}
              total={estimatedGrandTotal}
              couponCode={couponCode}
              setCouponCode={setCouponCode}
              couponFeedback={couponFeedback}
              onApplyCoupon={handleApplyCoupon}
            />
          </div>
        </aside>
      </div>

      {/* Inline quick sign-in sheet */}
      <Sheet
        open={loginSheetOpen}
        onClose={() => setLoginSheetOpen(false)}
        title="Sign in with phone OTP"
        side="bottom"
      >
        <div className="mx-auto max-w-[420px] space-y-4">
          {loginError && <Notice variant="warning">{loginError}</Notice>}
          {!loginOtpSent ? (
            <div className="space-y-3">
              <p className="text-[14px] text-muted">
                We&apos;ll text a 6-digit code to autofill your saved addresses.
              </p>
              <div className="flex">
                <span className="inline-flex h-input items-center rounded-l-sm border border-r-0 border-line bg-tile px-3 text-[14px] font-bold">
                  +91
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={phone}
                  onChange={(e) =>
                    setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                  }
                  placeholder="10-digit mobile"
                  className="h-input min-w-0 flex-1 rounded-r-sm border border-line bg-surface px-3 text-[15px]"
                />
              </div>
              <Button onClick={handleQuickSignInSend} className="w-full">
                Send OTP
              </Button>
            </div>
          ) : (
            <form onSubmit={handleQuickSignInVerify} className="space-y-3">
              {loginDevOtp && (
                <Notice variant="offer">
                  Test mode OTP (MSG91 key not set):{" "}
                  <strong data-testid="login-dev-otp">{loginDevOtp}</strong>
                </Notice>
              )}
              <label
                htmlFor="quick-login-otp"
                className="block text-[12px] font-bold text-muted"
              >
                6-digit OTP sent to +91 {phone}
              </label>
              <input
                id="quick-login-otp"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={loginOtpCode}
                onChange={(e) =>
                  setLoginOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="6-digit OTP"
                className="h-input w-full rounded-sm border border-line bg-surface px-3 text-center text-[18px] font-bold tracking-[0.3em]"
              />
              <Button
                type="submit"
                disabled={loginOtpCode.length !== 6}
                className="w-full"
              >
                Verify & continue
              </Button>
            </form>
          )}
        </div>
      </Sheet>

      {/* Fallback Razorpay Test Payment Sheet (active when RAZORPAY_KEY_ID is unset) */}
      <Sheet
        open={Boolean(testGatewaySession)}
        onClose={() => setTestGatewaySession(null)}
        title="Razorpay Test Checkout"
        side="bottom"
      >
        {testGatewaySession && (
          <div className="mx-auto max-w-[440px] space-y-4">
            <Notice variant="offer">
              Test payment mode is active because live Razorpay keys aren&apos;t set yet.
              Order ref: <span className="font-mono">{testGatewaySession.razorpayOrderId}</span>
            </Notice>

            <div className="flex items-baseline justify-between rounded-md bg-surface p-3">
              <span className="text-[14px] font-semibold">Payable to GEB</span>
              <span className="text-[20px] font-bold">
                {formatINR(testGatewaySession.totalInr)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Test payment method">
              <button
                type="button"
                role="radio"
                aria-checked={testPayChannel === "upi"}
                onClick={() => setTestPayChannel("upi")}
                className={clsx(
                  "rounded-md border-2 p-3 text-left text-[13px]",
                  testPayChannel === "upi"
                    ? "border-ink bg-surface font-bold"
                    : "border-line"
                )}
              >
                UPI Intent
                <span className="block text-[11px] font-normal text-muted">
                  shopper@okaxis
                </span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={testPayChannel === "card"}
                onClick={() => setTestPayChannel("card")}
                className={clsx(
                  "rounded-md border-2 p-3 text-left text-[13px]",
                  testPayChannel === "card"
                    ? "border-ink bg-surface font-bold"
                    : "border-line"
                )}
              >
                Test Card
                <span className="block text-[11px] font-normal text-muted">
                  Visa •••• 4242
                </span>
              </button>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                onClick={handleApproveTestRazorpay}
                disabled={pending}
                data-testid="approve-test-payment"
                className="w-full"
              >
                {pending
                  ? "Confirming…"
                  : `Approve ${formatINR(testGatewaySession.totalInr)}`}
              </Button>
              <Button
                variant="secondary"
                disabled={pending}
                onClick={() => {
                  setTestGatewaySession(null)
                  setError(
                    "Simulated payment decline. Your stock is held — retry or switch to COD."
                  )
                }}
                className="w-full"
              >
                Simulate decline
              </Button>
            </div>
          </div>
        )}
      </Sheet>

      {/* COD OTP confirmation sheet */}
      <Sheet
        open={Boolean(codSession)}
        onClose={() => setCodSession(null)}
        title="Confirm Cash on Delivery"
        side="bottom"
      >
        {codSession && (
          <form
            onSubmit={handleConfirmCodOtp}
            className="mx-auto max-w-[440px] space-y-4"
          >
            <p className="text-[14px] text-muted">
              Enter the 6-digit OTP sent to <strong>{codSession.phoneE164}</strong> to
              confirm your {formatINR(codSession.totalInr)} COD order.
            </p>

            {codDevOtp && (
              <Notice variant="offer">
                Test mode OTP (MSG91 key not set):{" "}
                <strong data-testid="cod-dev-otp">{codDevOtp}</strong>
              </Notice>
            )}

            {codError && <Notice variant="warning">{codError}</Notice>}

            <div>
              <label htmlFor="cod-otp-input" className="sr-only">
                6-digit COD OTP
              </label>
              <input
                id="cod-otp-input"
                data-autofocus
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={codOtpCode}
                onChange={(e) =>
                  setCodOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="000000"
                className="h-input w-full rounded-sm border border-line bg-surface px-3 text-center text-[20px] font-bold tracking-[0.35em]"
              />
            </div>

            <Button
              type="submit"
              disabled={pending || codOtpCode.length !== 6}
              data-testid="confirm-cod-otp-btn"
              className="w-full"
            >
              {pending ? "Placing order…" : "Confirm & place COD order"}
            </Button>

            <div className="text-center">
              <button
                type="button"
                disabled={codResendLeft > 0 || pending}
                onClick={async () => {
                  const res = await sendOtpAction(phone, "cod")
                  if (res.ok) {
                    setCodDevOtp(res.devOtp ?? null)
                    setCodResendLeft(res.resendIn)
                  } else {
                    setCodError(res.error)
                  }
                }}
                className="text-[13px] font-semibold underline underline-offset-4 disabled:no-underline disabled:opacity-50"
              >
                {codResendLeft > 0
                  ? `Resend OTP in ${codResendLeft}s`
                  : "Resend OTP"}
              </button>
            </div>
          </form>
        )}
      </Sheet>
    </div>
  )
}

function OrderSummaryPanel({
  cart,
  deliveryFee,
  codFee,
  total,
  couponCode,
  setCouponCode,
  couponFeedback,
  onApplyCoupon,
}: {
  cart: CartView
  deliveryFee: number
  codFee: number
  total: number
  couponCode: string
  setCouponCode: (v: string) => void
  couponFeedback: string | null
  onApplyCoupon: (e: React.FormEvent) => void
}) {
  const mrpDiscount = Math.max(0, cart.mrpTotal - cart.subtotal)

  return (
    <div className="space-y-4">
      <ul className="max-h-[280px] divide-y divide-line overflow-y-auto pr-1">
        {cart.lines.map((line) => (
          <li key={line.id} className="flex gap-3 py-3 first:pt-0">
            <TeeArt
              hex={line.colourHex}
              className="h-[76px] w-[60px] shrink-0 rounded-sm"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-bold">{line.title}</p>
              <p className="text-[12px] text-muted">
                {line.colour} · Size {line.size} · Qty {line.quantity}
              </p>
              <p className="mt-1 flex items-baseline gap-2 text-[13px] font-bold">
                <span>{formatINR(line.unitPrice * line.quantity)}</span>
                {line.mrp > line.unitPrice && (
                  <s className="text-[11px] font-normal text-muted">
                    {formatINR(line.mrp * line.quantity)}
                  </s>
                )}
              </p>
            </div>
          </li>
        ))}
      </ul>

      <form onSubmit={onApplyCoupon} className="space-y-1.5 border-t border-line pt-3">
        <label
          htmlFor="checkout-coupon"
          className="block text-[12px] font-semibold text-muted"
        >
          Coupon code
        </label>
        <div className="flex gap-2">
          <input
            id="checkout-coupon"
            value={couponCode}
            onChange={(e) => setCouponCode(e.target.value)}
            placeholder="FIRST10"
            className="h-input min-w-0 flex-1 rounded-sm border border-line bg-ground px-3 text-[14px] uppercase placeholder:normal-case"
          />
          <button
            type="submit"
            disabled={!couponCode.trim()}
            className="h-input rounded-sm border-2 border-ink px-4 text-[13px] font-bold disabled:opacity-40"
          >
            Apply
          </button>
        </div>
        {couponFeedback && (
          <p className="text-[12px] font-semibold text-ink">{couponFeedback}</p>
        )}
        {cart.promoCodes.length > 0 && (
          <p className="text-[12px] text-success-text">
            Active: <strong>{cart.promoCodes.join(", ")}</strong>
          </p>
        )}
      </form>

      <dl className="space-y-2 border-t border-line pt-3 text-[14px]">
        <div className="flex justify-between">
          <dt className="text-muted">Bag MRP</dt>
          <dd>{formatINR(cart.mrpTotal)}</dd>
        </div>
        {mrpDiscount > 0 && (
          <div className="flex justify-between text-success-text">
            <dt>Discount on MRP</dt>
            <dd>-{formatINR(mrpDiscount)}</dd>
          </div>
        )}
        {cart.discountTotal > 0 && (
          <div className="flex justify-between text-success-text">
            <dt>Coupon savings</dt>
            <dd>-{formatINR(cart.discountTotal)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="text-muted">Delivery</dt>
          <dd className="font-semibold">
            {deliveryFee === 0 ? (
              <span className="text-success-text">FREE</span>
            ) : (
              formatINR(deliveryFee)
            )}
          </dd>
        </div>
        {codFee > 0 && (
          <div className="flex justify-between">
            <dt className="text-muted">COD handling fee</dt>
            <dd className="font-semibold">{formatINR(codFee)}</dd>
          </div>
        )}
        <div className="flex justify-between border-t border-line pt-2 text-[17px] font-bold">
          <dt>Total</dt>
          <dd data-testid="checkout-grand-total">{formatINR(total)}</dd>
        </div>
        <p className="text-[12px] text-muted">Inclusive of all taxes (5% GST).</p>
      </dl>
    </div>
  )
}
