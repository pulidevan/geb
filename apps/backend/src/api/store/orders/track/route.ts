import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { lookupOrderByNumberAndPhone } from "../../../../lib/order-view"

export const TrackOrderQuerySchema = z.object({
  order: z.string().min(1).max(64),
  phone: z.string().min(10).max(16),
})

export type TrackOrderQuery = z.infer<typeof TrackOrderQuerySchema>

export async function GET(
  req: MedusaRequest<unknown, TrackOrderQuery>,
  res: MedusaResponse
) {
  const { order: orderRef, phone } = req.validatedQuery
  const order = await lookupOrderByNumberAndPhone(req.scope, {
    orderRef,
    phone,
  })
  res.status(200).json({ order })
}
