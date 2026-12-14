import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { createSupportTicketWorkflow } from "../../../../../workflows/geb-ops-workflows"

export const CreateTicketBodySchema = z.object({
  order_number: z.string().max(40).nullish(),
  subject: z.string().min(3).max(160),
  message: z.string().min(5).max(2000),
})

export type CreateTicketBody = z.infer<typeof CreateTicketBodySchema>

export async function POST(
  req: AuthenticatedMedusaRequest<CreateTicketBody>,
  res: MedusaResponse
) {
  const customerId = req.auth_context?.actor_id
  if (!customerId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sign in required.")
  }

  const customerModule = req.scope.resolve(Modules.CUSTOMER)
  const customer = await customerModule.retrieveCustomer(customerId)

  const { result } = await createSupportTicketWorkflow(req.scope).run({
    input: {
      customer_id: customerId,
      phone: customer.phone ?? "",
      ...req.validatedBody,
    },
  })

  res.status(200).json({ ticket: result })
}
