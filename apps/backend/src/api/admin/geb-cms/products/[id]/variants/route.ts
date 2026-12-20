import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { addVariants } from "../../../../../../lib/geb-cms"
import { ColourSchema, SizeSchema } from "../../route"

export const AddVariantsBodySchema = z
  .object({
    colours: z.array(ColourSchema).max(20).optional(),
    sizes: z.array(SizeSchema).max(20).optional(),
    price: z.number().int().min(1).optional(),
    mrp: z.number().int().min(0).optional(),
    cost: z.number().int().min(0).optional(),
    stock: z.number().int().min(0).max(1_000_000).optional(),
  })
  .refine((b) => (b.colours?.length ?? 0) + (b.sizes?.length ?? 0) > 0, {
    message: "Add at least one colour or size.",
  })

export type AddVariantsBody = z.infer<typeof AddVariantsBodySchema>

/** Add colours and/or sizes to a product; every missing colour x size SKU is created. */
export async function POST(
  req: AuthenticatedMedusaRequest<AddVariantsBody>,
  res: MedusaResponse
) {
  res.json(
    await addVariants(req.scope, { product_id: req.params.id, ...req.validatedBody })
  )
}
