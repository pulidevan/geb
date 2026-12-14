import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { adminOpsActionWorkflow } from "../../../../workflows/geb-ops-workflows"

export const AdminOpsActionBodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("dispatch_order"),
    order_id: z.string().min(1),
  }),
  z.object({
    action: z.literal("approve_return"),
    return_id: z.string().min(1),
  }),
  z.object({
    action: z.literal("resolve_ticket"),
    ticket_id: z.string().min(1),
    resolution_note: z.string().min(2).max(1000),
  }),
])

export type AdminOpsActionBody = z.infer<typeof AdminOpsActionBodySchema>

export async function POST(
  req: AuthenticatedMedusaRequest<AdminOpsActionBody>,
  res: MedusaResponse
) {
  const { result } = await adminOpsActionWorkflow(req.scope).run({
    input: req.validatedBody,
  })
  res.status(200).json(result)
}
