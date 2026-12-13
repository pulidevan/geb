import type { Metadata } from "next"
import { Placeholder } from "@/components/layout/placeholder"

export const metadata: Metadata = { title: "Checkout", robots: { index: false } }

/** Phase 2: one-page checkout with phone OTP, address + pincode autofill, Razorpay (UPI/cards/netbanking/EMI) and COD with OTP. */
export default function CheckoutPage() {
  return (
    <Placeholder
      eyebrow="Checkout"
      title="Almost there"
      body="Checkout with UPI, cards and cash on delivery opens in the next release. Your bag is saved on this device until then."
      cta={{ label: "Keep shopping", href: "/shop" }}
    />
  )
}
