import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { sendGebNotification } from "../lib/messaging"
import { GEB_OPS_MODULE } from "../modules/geb-ops"
import type GebOpsModuleService from "../modules/geb-ops/service"

/**
 * Hourly abandoned-cart recovery job:
 * Finds uncompleted carts between 1h and 24h old that have a customer phone number,
 * skips any cart that already received a recovery ping or was placed as an order,
 * and sends/logs a 1-hour WhatsApp cart recovery message.
 */
export default async function abandonedCartRecoveryJob(
  container: MedusaContainer
) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const ops = container.resolve<GebOpsModuleService>(GEB_OPS_MODULE)

  const now = Date.now()
  const oneHourAgo = now - 60 * 60 * 1000
  const oneDayAgo = now - 24 * 60 * 60 * 1000

  const { data: carts } = await query.graph({
    entity: "cart",
    fields: [
      "id",
      "created_at",
      "updated_at",
      "completed_at",
      "items.id",
      "shipping_address.phone",
      "shipping_address.first_name",
    ],
  })

  for (const cart of carts ?? []) {
    if (cart.completed_at || !cart.items?.length) {
      continue
    }
    const phone = cart.shipping_address?.phone
    if (!phone) {
      continue
    }
    const updatedMs = new Date(cart.updated_at ?? cart.created_at).getTime()
    if (updatedMs > oneHourAgo || updatedMs < oneDayAgo) {
      continue
    }

    const alreadySent = await ops.listMessageLogs({
      order_id: cart.id,
      template: "abandoned_cart_1h",
    })
    if (alreadySent.length > 0) {
      continue
    }

    const name = cart.shipping_address?.first_name || "there"
    await sendGebNotification(container, {
      recipient: String(phone),
      channel: "whatsapp",
      template: "abandoned_cart_1h",
      orderId: cart.id,
      textBody: `Hey ${name}, your GEB bag is still reserved, including your sizes. Use FIRST10 for 10% off if it is your first drop.`,
    })
  }
}

export const config = {
  name: "geb-abandoned-cart-recovery",
  schedule: "0 * * * *",
}
