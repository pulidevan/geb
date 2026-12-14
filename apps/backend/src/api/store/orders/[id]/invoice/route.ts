import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { buildGstInvoice } from "../../../../../lib/gst-invoice"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse
) {
  const invoice = await buildGstInvoice(req.scope, req.params.id)
  res.status(200).json({ invoice })
}
