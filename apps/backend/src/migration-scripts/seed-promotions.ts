import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createPromotionsWorkflow } from "@medusajs/medusa/core-flows"

/**
 * Launch promotion: FIRST10, 10% off the bag. Per-customer "first order"
 * enforcement arrives with phone OTP accounts (Phase 2); BxGy, prepaid-only
 * and free-shipping rules arrive with the offers engine (Phase 4).
 */
export default async function seedPromotions({ container }: { container: MedusaContainer }) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  const { data: existing } = await query.graph({
    entity: "promotion",
    fields: ["id"],
    filters: { code: "FIRST10" },
  })
  if (existing.length) {
    return
  }

  await createPromotionsWorkflow(container).run({
    input: {
      promotionsData: [
        {
          code: "FIRST10",
          type: "standard",
          status: "active",
          is_automatic: false,
          is_tax_inclusive: true,
          application_method: {
            type: "percentage",
            target_type: "order",
            allocation: "across",
            value: 10,
            currency_code: "inr",
          },
        },
      ],
    },
  })
  logger.info("GEB: FIRST10 promotion created.")
}
