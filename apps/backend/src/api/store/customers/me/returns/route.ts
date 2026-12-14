import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { createReturnRequestWorkflow } from "../../../../../workflows/geb-ops-workflows"

export const CreateReturnBodySchema = z.object({
  order_id: z.string().min(1),
  line_item_id: z.string().min(1),
  type: z.enum(["refund", "exchange"]),
  refund_destination: z.enum(["source", "wallet"]).nullish(),
  exchange_size: z.string().max(16).nullish(),
  reason: z.string().min(3).max(400),
})

export type CreateReturnBody = z.infer<typeof CreateReturnBodySchema>

export async function POST(
  req: AuthenticatedMedusaRequest<CreateReturnBody>,
  res: MedusaResponse
) {
  const customerId = req.auth_context?.actor_id
  if (!customerId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sign in required.")
  }

  const { result } = await createReturnRequestWorkflow(req.scope).run({
    input: {
      customer_id: customerId,
      ...req.validatedBody,
    },
  })

  res.status(200).json({ return_request: result })
}
