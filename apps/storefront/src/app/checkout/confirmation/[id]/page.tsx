import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ClearCartOnMount, OrderStatusCard } from "@/components/order/order-status-card"
import { LinkButton } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { getOrderConfirmation } from "@/lib/data/orders"

export const metadata: Metadata = {
  title: "Order confirmed",
  robots: { index: false },
}

export const dynamic = "force-dynamic"

export default async function OrderConfirmationPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const order = await getOrderConfirmation(id)
  if (!order) {
    notFound()
  }

  const digits10 = order.shipping_address.phone.replace(/\D/g, "").slice(-10)

  return (
    <div className="mx-auto max-w-[1040px] px-4 py-8 md:py-12">
      <ClearCartOnMount />

      <div className="mb-8 rounded-lg bg-ink p-6 text-ground md:p-8">
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-pill bg-signal text-ink">
          <Icon name="check" size={22} />
        </div>
        <p className="eyebrow mt-4 text-dark-text-muted">Order locked in</p>
        <h1 className="display mt-1 text-[30px] leading-none md:text-[38px]">
          Thanks, {order.shipping_address.name.split(" ")[0]}
        </h1>
        <p className="mt-2 max-w-[540px] text-[14px] text-dark-text-muted">
          Order <strong className="text-ground">#{order.order_number}</strong> is queued at
          our Bengaluru warehouse. Updates hit your phone as soon as it scans out.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <LinkButton
            variant="accent"
            href={`/track?order=${encodeURIComponent(order.order_number)}&phone=${encodeURIComponent(digits10)}`}
          >
            <Icon name="truck" size={18} /> Track order
          </LinkButton>
          <LinkButton variant="ghost-dark" href="/account">
            View in My Account
          </LinkButton>
          <LinkButton variant="ghost-dark" href="/shop">
            Keep shopping
          </LinkButton>
        </div>
      </div>

      <OrderStatusCard order={order} />
    </div>
  )
}
