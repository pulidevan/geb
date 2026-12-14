import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { askGebConciergeWorkflow } from "../../../../workflows/ask-geb-concierge"

export const AskConciergeBodySchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1).max(1500),
      })
    )
    .min(1)
    .max(16),
  product_handle: z.string().max(120).optional().nullable(),
  selected_colour: z.string().max(60).optional().nullable(),
  selected_size: z.string().max(20).optional().nullable(),
})

export type AskConciergeBody = z.infer<typeof AskConciergeBodySchema>

export async function POST(
  req: AuthenticatedMedusaRequest<AskConciergeBody>,
  res: MedusaResponse
) {
  const customerId =
    req.auth_context?.actor_type === "customer"
      ? req.auth_context.actor_id
      : null

  const { result } = await askGebConciergeWorkflow(req.scope).run({
    input: {
      messages: req.validatedBody.messages,
      productHandle: req.validatedBody.product_handle ?? null,
      selectedColour: req.validatedBody.selected_colour ?? null,
      selectedSize: req.validatedBody.selected_size ?? null,
      customerId,
    },
  })

  res.status(200).json(result)
}
