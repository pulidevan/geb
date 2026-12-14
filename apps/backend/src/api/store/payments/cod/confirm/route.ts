import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { confirmCodPaymentWorkflow } from "../../../../../workflows/confirm-cod-payment"

export const ConfirmCodBodySchema = z.object({
  cart_id: z.string().min(1),
  session_id: z.string().min(1),
  phone: z.string().min(10).max(16),
  code: z.string().regex(/^[0-9]{6}$/).nullish(),
  first_name: z.string().max(80).nullish(),
  last_name: z.string().max(80).nullish(),
  email: z.string().email().nullish(),
})

export type ConfirmCodBody = z.infer<typeof ConfirmCodBodySchema>

export async function POST(
  req: AuthenticatedMedusaRequest<ConfirmCodBody>,
  res: MedusaResponse
) {
  const actorId =
    req.auth_context?.actor_type === "customer"
      ? req.auth_context.actor_id || null
      : null

  const { result } = await confirmCodPaymentWorkflow(req.scope).run({
    input: {
      ...req.validatedBody,
      authenticated_customer_id: actorId,
    },
  })
  res.status(200).json(result)
}
