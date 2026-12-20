import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { schedulePublish } from "../lib/storefront-publish"

/** Any product, variant or image change refreshes the storefront's cached pages. */
export default async function productChangedHandler({ container }: SubscriberArgs<{ id: string }>) {
  schedulePublish(container.resolve(ContainerRegistrationKeys.LOGGER))
}

export const config: SubscriberConfig = {
  event: [
    "product.created",
    "product.updated",
    "product.deleted",
    "product-variant.created",
    "product-variant.updated",
    "product-variant.deleted",
  ],
}
