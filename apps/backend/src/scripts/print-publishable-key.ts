import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

/** Prints the storefront publishable key (used by deploy scripts). */
export default async function printPublishableKey({ container }: ExecArgs) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "api_key", fields: ["token", "type"], filters: { type: "publishable" } })
  console.log(`PUBLISHABLE_KEY=${data[0]?.token ?? ""}`)
}
