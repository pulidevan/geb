import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { createCmsProduct } from "../../../../lib/geb-cms"

export const ColourSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Colour names need at least 3 letters (they form the SKU colour code).")
    .max(30)
    .regex(/^[A-Za-z][A-Za-z ]*$/, "Colour names may only use letters and spaces."),
  hex: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional(),
})

export const SizeSchema = z
  .string()
  .trim()
  .min(1)
  .max(12)
  .regex(/^[A-Za-z0-9 ]+$/, "Sizes may only use letters, digits and spaces.")

export const CreateCmsProductBodySchema = z
  .object({
    title: z.string().trim().min(2).max(120),
    handle: z
      .string()
      .trim()
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Handle must be lowercase words joined by hyphens."),
    category_handle: z.string().min(1),
    description: z.string().trim().min(10).max(2000),
    fit: z.enum(["Regular", "Relaxed", "Oversized"]),
    fabric: z.string().trim().min(2).max(120),
    gsm: z.number().int().min(0).max(1000).optional(),
    hsn: z.string().regex(/^\d{4,8}$/, "HSN must be 4-8 digits."),
    type: z.enum(["tee", "shirt", "heavy"]).optional(),
    price: z.number().int().min(1),
    mrp: z.number().int().min(1),
    cost: z.number().int().min(0).optional(),
    colours: z.array(ColourSchema).min(1).max(20),
    sizes: z.array(SizeSchema).min(1).max(20),
    stock: z.number().int().min(0).max(1_000_000),
    badge: z.string().trim().max(30).optional(),
    story: z.string().trim().max(500).optional(),
    publish: z.boolean(),
  })
  .refine((b) => b.mrp >= b.price, { message: "MRP must be at least the price.", path: ["mrp"] })

export type CreateCmsProductBody = z.infer<typeof CreateCmsProductBodySchema>

/** Create a product with one SKU per colour x size, priced in INR and stocked at the warehouse. */
export async function POST(
  req: AuthenticatedMedusaRequest<CreateCmsProductBody>,
  res: MedusaResponse
) {
  res.status(201).json(await createCmsProduct(req.scope, req.validatedBody))
}
