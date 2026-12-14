import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { subscribeBackInStockWorkflow } from "../../../workflows/geb-ops-workflows"

export const BackInStockBodySchema = z.object({
  product_handle: z.string().min(1).max(120),
  product_title: z.string().min(1).max(160),
  colour: z.string().min(1).max(60),
  size: z.string().min(1).max(20),
  phone: z.string().min(10).max(16),
})

export type BackInStockBody = z.infer<typeof BackInStockBodySchema>

export async function POST(
  req: MedusaRequest<BackInStockBody>,
  res: MedusaResponse
) {
  const { result } = await subscribeBackInStockWorkflow(req.scope).run({
    input: req.validatedBody,
  })
  res.status(200).json(result)
}
