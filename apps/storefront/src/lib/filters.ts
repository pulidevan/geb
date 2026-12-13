import { SIZE_ORDER, type GebProduct } from "./product"

export type SortKey = "featured" | "newest" | "price-asc" | "price-desc" | "best-selling"

export const SORTS: { key: SortKey; label: string }[] = [
  { key: "featured", label: "Featured" },
  { key: "newest", label: "Newest" },
  { key: "best-selling", label: "Best selling" },
  { key: "price-asc", label: "Price: low to high" },
  { key: "price-desc", label: "Price: high to low" },
]

export const PRICE_BANDS = [
  { key: "under-999", label: "Under ₹999", min: 0, max: 998 },
  { key: "999-1499", label: "₹999 to ₹1,499", min: 999, max: 1499 },
  { key: "1500-1999", label: "₹1,500 to ₹1,999", min: 1500, max: 1999 },
  { key: "2000-plus", label: "₹2,000 and up", min: 2000, max: Infinity },
]

export type Filters = {
  size: string[]
  colour: string[]
  fit: string[]
  price: string[]
  category: string[]
  inStock: boolean
  sort: SortKey
  page: number
}

export const PAGE_SIZE = 12

type Params = Record<string, string | string[] | undefined>
const list = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? v.split(",") : []).filter(Boolean)

export function parseFilters(params: Params): Filters {
  const sort = (params.sort as SortKey) ?? "featured"
  return {
    size: list(params.size),
    colour: list(params.colour),
    fit: list(params.fit),
    price: list(params.price),
    category: list(params.category),
    inStock: params.instock === "1",
    sort: SORTS.some((s) => s.key === sort) ? sort : "featured",
    page: Math.max(1, Number(params.page) || 1),
  }
}

export function applyFilters(products: GebProduct[], f: Filters) {
  const filtered = products.filter((p) => {
    const variants = p.variants.filter(
      (v) => (!f.size.length || f.size.includes(v.size)) && (!f.colour.length || f.colour.includes(v.colour)) && (!f.inStock || v.stock > 0)
    )
    if ((f.size.length || f.colour.length || f.inStock) && !variants.length) {
      return false
    }
    if (f.fit.length && !f.fit.includes(p.fit)) {
      return false
    }
    if (f.category.length && !f.category.includes(p.category?.handle ?? "")) {
      return false
    }
    if (f.price.length) {
      const bands = PRICE_BANDS.filter((b) => f.price.includes(b.key))
      if (!bands.some((b) => p.price >= b.min && p.price <= b.max)) {
        return false
      }
    }
    return true
  })

  const sorted = [...filtered]
  switch (f.sort) {
    case "newest":
      sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      break
    case "price-asc":
      sorted.sort((a, b) => a.price - b.price)
      break
    case "price-desc":
      sorted.sort((a, b) => b.price - a.price)
      break
    case "best-selling":
      // Review count stands in for units sold until order analytics land (Phase 4).
      sorted.sort((a, b) => b.reviewCount - a.reviewCount)
      break
    default:
      sorted.sort((a, b) => Number(!!b.badge) - Number(!!a.badge) || b.rating - a.rating)
  }
  return sorted
}

/** Options shown in the filter sheet, derived from the products in scope. */
export function facetOptions(products: GebProduct[]) {
  const sizes = [...new Set(products.flatMap((p) => p.sizes))].sort((a, b) => SIZE_ORDER.indexOf(a) - SIZE_ORDER.indexOf(b))
  const colourMap = new Map<string, string>()
  products.forEach((p) => p.colours.forEach((c) => colourMap.set(c.name, c.hex)))
  const fits = [...new Set(products.map((p) => p.fit))].sort()
  const categories = [...new Map(products.filter((p) => p.category).map((p) => [p.category!.handle, p.category!.name])).entries()]
  return {
    sizes,
    colours: [...colourMap.entries()].map(([name, hex]) => ({ name, hex })),
    fits,
    categories: categories.map(([handle, name]) => ({ handle, name })),
  }
}

export function activeFilterCount(f: Filters) {
  return f.size.length + f.colour.length + f.fit.length + f.price.length + f.category.length + (f.inStock ? 1 : 0)
}
