import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  createShippingOptionsWorkflow,
  updateRegionsWorkflow,
} from "@medusajs/medusa/core-flows"
import { DEFAULT_REGION_STORE_POLICIES } from "../lib/region-store-policies"

/**
 * Upgrades existing Phase 1 stores to Phase 2:
 * 1. Enables Razorpay (`pp_razorpay_razorpay`) and COD (`pp_cod_cod`) payment providers on the India region.
 * 2. Creates the flat `Cash on Delivery Fee` shipping option (`type.code = "cod_fee"`) if missing.
 */
export default async function phase2CheckoutSetup({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id", "name", "currency_code", "metadata", "payment_providers.id"],
  })

  const india = regions.find((r) => r.currency_code === "inr") ?? regions[0]
  if (!india) {
    return
  }

  const desiredProviders = ["pp_system_default", "pp_razorpay_razorpay", "pp_cod_cod"]
  const currentProviders = new Set<string>(
    ((india.payment_providers as Array<{ id: string }> | undefined) ?? []).map(
      (p) => String(p.id)
    )
  )
  const missingProviders = desiredProviders.filter((id) => !currentProviders.has(id))

  if (missingProviders.length > 0) {
    await updateRegionsWorkflow(container).run({
      input: {
        selector: { id: india.id },
        update: {
          payment_providers: Array.from(
            new Set([...currentProviders, ...desiredProviders])
          ),
        },
      },
    })
    logger.info(
      `Phase 2: enabled payment providers ${missingProviders.join(", ")} on region "${india.name}"`
    )
  }

  const { data: shippingOptions } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "name", "service_zone_id", "shipping_profile_id", "type.code"],
  })

  const hasCodOption = shippingOptions.some(
    (so: any) =>
      so?.type?.code === "cod_fee" || /cash on delivery fee/i.test(so?.name ?? "")
  )

  if (!hasCodOption && shippingOptions[0]) {
    const ref = shippingOptions[0]
    const codFee = Number(
      (india.metadata as Record<string, unknown> | null)?.cod_fee ??
        DEFAULT_REGION_STORE_POLICIES.cod_fee
    )

    await createShippingOptionsWorkflow(container).run({
      input: [
        {
          name: "Cash on Delivery Fee",
          price_type: "flat",
          provider_id: "manual_manual",
          service_zone_id: ref.service_zone_id,
          shipping_profile_id: ref.shipping_profile_id,
          type: {
            label: "COD Handling",
            description: "Cash on Delivery handling fee.",
            code: "cod_fee",
          },
          prices: [
            { currency_code: "inr", amount: codFee },
            { region_id: india.id, amount: codFee },
          ],
          rules: [
            { attribute: "enabled_in_store", value: "true", operator: "eq" as const },
            { attribute: "is_return", value: "false", operator: "eq" as const },
          ],
        },
      ],
    })
    logger.info(`Phase 2: added Cash on Delivery Fee (Rs ${codFee}) shipping option`)
  }
}
