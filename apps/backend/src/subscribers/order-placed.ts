import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys, OrderWorkflowEvents } from "@medusajs/framework/utils"
import { sendGebNotification } from "../lib/messaging"
import { GEB_OPS_MODULE } from "../modules/geb-ops"
import type GebOpsModuleService from "../modules/geb-ops/service"

export default async function orderPlacedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const orderId = data?.id
  if (!orderId) {
    return
  }

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const ops = container.resolve<GebOpsModuleService>(GEB_OPS_MODULE)

  const { data: orders } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "display_id",
      "customer_id",
      "email",
      "total",
      "shipping_address.first_name",
      "shipping_address.phone",
    ],
    filters: { id: orderId },
  })

  const order = orders?.[0]
  if (!order) {
    return
  }

  const displayId = Number(order.display_id ?? 1)
  const orderNumber = `GEB-${String(displayId).padStart(4, "0")}`
  const total = Number(order.total ?? 0)

  // Award 5 loyalty points per Rs 100 spent (minimum 10 points per order).
  if (order.customer_id && total > 0) {
    const existing = await ops.listLoyaltyEntries({
      customer_id: order.customer_id,
      order_id: order.id,
      kind: "points",
    })
    if (!existing.length) {
      const points = Math.max(10, Math.floor(total / 20))
      await ops.createLoyaltyEntries({
        customer_id: order.customer_id,
        kind: "points",
        delta: points,
        reason: `Order #${orderNumber}`,
        order_id: order.id,
      })
    }
  }

  const phone = order.shipping_address?.phone
  const name = order.shipping_address?.first_name || "there"
  if (phone) {
    await sendGebNotification(container, {
      recipient: String(phone),
      channel: "whatsapp",
      template: "order_confirmed",
      orderId: order.id,
      textBody: `Hey ${name}, your GEB order #${orderNumber} (Rs ${Math.round(total)}) is locked in at our Bengaluru warehouse. Track anytime at /track.`,
    })
  }

  if (order.email) {
    await sendGebNotification(container, {
      recipient: String(order.email),
      channel: "email",
      template: "order_confirmed_email",
      orderId: order.id,
      subject: `GEB Order #${orderNumber} confirmed`,
      textBody: `Thanks ${name}! Your GEB order #${orderNumber} for Rs ${Math.round(total)} is confirmed and GST invoice is ready in your account.`,
    })
  }
}

export const config: SubscriberConfig = {
  event: OrderWorkflowEvents.PLACED,
}
