import type { Metadata } from "next"
import { CheckoutForm } from "@/components/checkout/checkout-form"
import { getCheckoutInitData } from "@/lib/data/checkout"

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false },
}

export const dynamic = "force-dynamic"

export default async function CheckoutPage() {
  const init = await getCheckoutInitData()
  return <CheckoutForm init={init} />
}
