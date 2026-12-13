import type { Metadata } from "next"
import { Placeholder } from "@/components/layout/placeholder"

export const metadata: Metadata = { title: "Track your order" }

/** Phase 3: order ID + phone lookup, Shiprocket timeline, courier link. */
export default function TrackPage() {
  return (
    <Placeholder
      eyebrow="Track order"
      title="Where's my stuff?"
      body="Order tracking by order ID and phone number goes live with shipping. Need help now? Ping us on WhatsApp."
      cta={{ label: "Shop the drop", href: "/collections/new-drops" }}
    />
  )
}
