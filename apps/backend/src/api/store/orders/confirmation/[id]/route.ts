import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { retrievePublicOrderById } from "../../../../../lib/order-view"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse
) {
  const order = await retrievePublicOrderById(req.scope, req.params.id)
  res.status(200).json({ order })
}
