import type { Metadata } from "next"
import { TrackOrderClient } from "@/components/order/track-order-client"
import { trackOrderAction } from "@/lib/data/orders"

export const metadata: Metadata = {
  title: "Track your order",
}

export const dynamic = "force-dynamic"

export default async function TrackPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string; phone?: string }>
}) {
  const sp = await searchParams
  const orderRef = sp.order?.trim() ?? ""
  const phone = sp.phone?.replace(/\D/g, "").slice(-10) ?? ""

  let initialOrder = null
  let initialError = null

  if (orderRef && phone.length === 10) {
    const res = await trackOrderAction(orderRef, phone)
    if (res.ok) {
      initialOrder = res.order
    } else {
      initialError = res.error
    }
  }

  return (
    <TrackOrderClient
      initialOrderRef={orderRef}
      initialPhone={phone}
      initialOrder={initialOrder}
      initialError={initialError}
    />
  )
}
