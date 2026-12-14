import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { addShippingMethodToCartWorkflow } from "@medusajs/medusa/core-flows"

export const CheckoutShippingBodySchema = z.object({
  option_ids: z.array(z.string().min(1)).min(1).max(3),
})

export type CheckoutShippingBody = z.infer<typeof CheckoutShippingBodySchema>

export async function POST(
  req: MedusaRequest<CheckoutShippingBody>,
  res: MedusaResponse
) {
  await addShippingMethodToCartWorkflow(req.scope).run({
    input: {
      cart_id: req.params.id,
      options: req.validatedBody.option_ids.map((id) => ({ id })),
    },
  })
  res.status(200).json({ ok: true })
}
