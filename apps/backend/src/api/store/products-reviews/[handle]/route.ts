import type {
  AuthenticatedMedusaRequest,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { GEB_OPS_MODULE } from "../../../../modules/geb-ops"
import type GebOpsModuleService from "../../../../modules/geb-ops/service"
import { createProductReviewWorkflow } from "../../../../workflows/geb-ops-workflows"

export const CreateReviewBodySchema = z.object({
  author_name: z.string().min(1).max(80),
  rating: z.number().int().min(1).max(5),
  fit_feedback: z.enum(["small", "true", "large"]).default("true"),
  title: z.string().min(2).max(120),
  body: z.string().min(4).max(1000),
})

export type CreateReviewBody = z.infer<typeof CreateReviewBodySchema>

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse
) {
  const ops = req.scope.resolve<GebOpsModuleService>(GEB_OPS_MODULE)
  const reviews = await ops.listProductReviews(
    { product_handle: req.params.handle, status: "approved" },
    { order: { created_at: "DESC" }, take: 30 }
  )
  res.status(200).json({ reviews })
}

export async function POST(
  req: AuthenticatedMedusaRequest<CreateReviewBody>,
  res: MedusaResponse
) {
  const customerId =
    req.auth_context?.actor_type === "customer"
      ? req.auth_context.actor_id || null
      : null

  const { result } = await createProductReviewWorkflow(req.scope).run({
    input: {
      product_handle: req.params.handle,
      customer_id: customerId,
      ...req.validatedBody,
    },
  })
  res.status(200).json({ review: result })
}
