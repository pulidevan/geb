import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { publishToStorefront } from "../../../../lib/storefront-publish"

export const PublishBodySchema = z.object({
  product_ids: z.array(z.string().min(1)).max(200).optional(),
})

export type PublishBody = z.infer<typeof PublishBodySchema>

/** "Publish to store": rebuild the storefront pages now (all of them, plus the given products). */
export async function POST(req: AuthenticatedMedusaRequest<PublishBody>, res: MedusaResponse) {
  const ids = req.validatedBody.product_ids ?? []
  let handles: string[] = []
  if (ids.length) {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({ entity: "product", fields: ["handle"], filters: { id: ids } })
    handles = data.map((p) => String(p.handle))
  }
  res.json(await publishToStorefront(handles))
}
