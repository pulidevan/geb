import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { updateSkus } from "../../../../lib/geb-cms"

const money = z.number().int().min(0).max(1_000_000)

export const UpdateSkusBodySchema = z.object({
  updates: z
    .array(
      z.object({
        variant_id: z.string().min(1),
        price: money.min(1).optional(),
        mrp: money.optional(),
        cost: money.optional(),
        stock: z.number().int().min(0).max(1_000_000).optional(),
      })
    )
    .min(1)
    .max(500),
})

export type UpdateSkusBody = z.infer<typeof UpdateSkusBodySchema>

/** Bulk edit price, MRP, cost and warehouse stock for SKUs. */
export async function POST(
  req: AuthenticatedMedusaRequest<UpdateSkusBody>,
  res: MedusaResponse
) {
  res.json(await updateSkus(req.scope, req.validatedBody.updates))
}
