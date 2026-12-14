import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { verifyPhoneOtpLoginWorkflow } from "../../../../../workflows/verify-phone-otp-login"

export const VerifyOtpBodySchema = z.object({
  phone: z.string().min(10).max(16),
  code: z.string().regex(/^[0-9]{6}$/, "Enter the 6-digit OTP."),
  cart_id: z.string().nullish(),
  first_name: z.string().max(80).nullish(),
  last_name: z.string().max(80).nullish(),
  email: z.string().email().nullish(),
})

export type VerifyOtpBody = z.infer<typeof VerifyOtpBodySchema>

export async function POST(
  req: MedusaRequest<VerifyOtpBody>,
  res: MedusaResponse
) {
  const { result } = await verifyPhoneOtpLoginWorkflow(req.scope).run({
    input: req.validatedBody,
  })
  res.status(200).json(result)
}
