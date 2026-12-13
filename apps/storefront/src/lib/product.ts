import type { HttpTypes } from "@medusajs/types"
import { percentOff } from "./format"

export const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", "3XL", "One Size"]

export type Colour = { name: string; hex: string }

export type GebVariant = {
  id: string
  size: string
  colour: string
  sku: string | null
  price: number
  mrp: number
  stock: number
}

export type GebProduct = {
  id: string
  handle: string
  title: string
  description: string
  fit: string
  fabric: string
  gsm: number | null
  hsn: string | null
  story: string
  washCare: string
  modelInfo: string | null
  badge: string | null
  rating: number
  reviewCount: number
  category: { name: string; handle: string } | null
  collections: string[]
  colours: Colour[]
  sizes: string[]
  variants: GebVariant[]
  price: number
  mrp: number
  discount: number
  inStock: boolean
  createdAt: string
  thumbnail: string | null
  images: string[]
}

/** Fields requested from /store/products for every product read. */
export const PRODUCT_FIELDS = [
  "id",
  "handle",
  "title",
  "description",
  "thumbnail",
  "created_at",
  "+metadata",
  "*images",
  "*categories",
  "*collection",
  "*variants.calculated_price",
  "+variants.inventory_quantity",
  "+variants.metadata",
  "*variants.options",
  "*variants.options.option",
].join(",")

const meta = (p: HttpTypes.StoreProduct) => (p.metadata ?? {}) as Record<string, unknown>
const str = (v: unknown, fallback = "") => (typeof v === "string" ? v : fallback)
const num = (v: unknown, fallback = 0) => (typeof v === "number" ? v : Number(v) || fallback)

function parseColours(raw: unknown): Colour[] {
  return str(raw)
    .split(",")
    .filter(Boolean)
    .map((pair) => {
      const [name, hex] = pair.split(":")
      return { name, hex: hex ?? "#8A8780" }
    })
}

export function toGebProduct(p: HttpTypes.StoreProduct): GebProduct {
  const m = meta(p)
  const productMrp = num(m.mrp)

  const variants: GebVariant[] = (p.variants ?? []).map((v) => {
    const opt = (title: string) =>
      v.options?.find((o) => o.option?.title === title)?.value ?? ""
    const vm = (v.metadata ?? {}) as Record<string, unknown>
    const price = num(v.calculated_price?.calculated_amount)
    return {
      id: v.id,
      size: opt("Size"),
      colour: opt("Colour"),
      sku: v.sku ?? null,
      price,
      mrp: num(vm.mrp, productMrp) || price,
      stock: num(v.inventory_quantity),
    }
  })

  const colours = parseColours(m.colours)
  const sizes = [...new Set(variants.map((v) => v.size))].sort(
    (a, b) => SIZE_ORDER.indexOf(a) - SIZE_ORDER.indexOf(b)
  )
  const price = variants.length ? Math.min(...variants.map((v) => v.price)) : 0
  const mrp = variants.find((v) => v.price === price)?.mrp ?? productMrp
  const category = p.categories?.[0]

  return {
    id: p.id,
    handle: p.handle ?? "",
    title: p.title ?? "",
    description: p.description ?? "",
    fit: str(m.fit, "Regular"),
    fabric: str(m.fabric),
    gsm: m.gsm ? num(m.gsm) : null,
    hsn: str(m.hsn_code) || null,
    story: str(m.design_story),
    washCare: str(m.wash_care),
    modelInfo: str(m.model_info) || null,
    badge: str(m.badge) || null,
    rating: num(m.rating),
    reviewCount: num(m.review_count),
    category: category ? { name: category.name, handle: category.handle } : null,
    collections: str(m.collections).split(",").filter(Boolean),
    colours: colours.length
      ? colours
      : [...new Set(variants.map((v) => v.colour))].map((name) => ({ name, hex: "#8A8780" })),
    sizes,
    variants,
    price,
    mrp,
    discount: percentOff(price, mrp),
    inStock: variants.some((v) => v.stock > 0),
    createdAt: String(p.created_at ?? ""),
    thumbnail: p.thumbnail ?? null,
    images: (p.images ?? []).map((i) => i.url),
  }
}

export function variantFor(product: GebProduct, colour: string, size: string) {
  return product.variants.find((v) => v.colour === colour && v.size === size)
}

export function stockForColour(product: GebProduct, colour: string) {
  return Object.fromEntries(
    product.sizes.map((size) => [size, variantFor(product, colour, size)?.stock ?? 0])
  )
}
