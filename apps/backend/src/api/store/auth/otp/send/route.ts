import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { sendPhoneOtpWorkflow } from "../../../../../workflows/send-phone-otp"

export const SendOtpBodySchema = z.object({
  phone: z.string().min(10).max(16),
  purpose: z.enum(["login", "cod"]).default("login"),
})

export type SendOtpBody = z.infer<typeof SendOtpBodySchema>

export async function POST(
  req: MedusaRequest<SendOtpBody>,
  res: MedusaResponse
) {
  const { result } = await sendPhoneOtpWorkflow(req.scope).run({
    input: req.validatedBody,
  })
  res.status(200).json(result)
}
