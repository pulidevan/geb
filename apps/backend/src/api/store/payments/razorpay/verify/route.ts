import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { verifyRazorpayPaymentWorkflow } from "../../../../../workflows/verify-razorpay-payment"

export const VerifyRazorpayBodySchema = z.object({
  cart_id: z.string().min(1),
  session_id: z.string().min(1),
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().nullish(),
  razorpay_signature: z.string().nullish(),
  payment_method: z.string().max(40).nullish(),
})

export type VerifyRazorpayBody = z.infer<typeof VerifyRazorpayBodySchema>

export async function POST(
  req: MedusaRequest<VerifyRazorpayBody>,
  res: MedusaResponse
) {
  const { result } = await verifyRazorpayPaymentWorkflow(req.scope).run({
    input: req.validatedBody,
  })
  res.status(200).json(result)
}
