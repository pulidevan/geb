import "server-only"
import type { HttpTypes } from "@medusajs/types"
import { sdk } from "../medusa"
import { PRODUCT_FIELDS, toGebProduct, type GebProduct } from "../product"

const REVALIDATE = 300

type FetchArgs = Parameters<typeof sdk.client.fetch>[1]

/** GET through the Medusa SDK with Next's data cache (revalidate + tags). */
function cachedGet<T>(path: string, query: Record<string, unknown>, revalidate: number, tags: string[]) {
  return sdk.client.fetch<T>(path, { query, next: { revalidate, tags } } as unknown as FetchArgs)
}

export type ReviewSummary = { count: number, stars: number, fits: number[] }

export async function reviewSummaries(): Promise<Record<string, ReviewSummary>> {
  try {
    const { summaries } = await cachedGet<{ summaries: Record<string, ReviewSummary> }>(
      "/store/review-summaries", {}, 30, ["review-summaries"]
    )
    return summaries
  } catch {
    return {}
  }
}

export async function getRegion(): Promise<HttpTypes.StoreRegion> {
  const { regions } = await cachedGet<{ regions: HttpTypes.StoreRegion[] }>("/store/regions", {}, 3600, ["regions"])
  const india = regions.find((r) => r.countries?.some((c) => c.iso_2 === "in")) ?? regions[0]
  if (!india) {
    throw new Error("No region configured in Medusa. Run the backend migrations.")
  }
  return india
}

export type StorePolicies = {
  return_window_days: number
  shipping_rate: number
  free_shipping_threshold: number
  cod_enabled: boolean
  cod_fee: number
  cod_max_order_value: number
  handling_days_max: number
  transit_days_min: number
  transit_days_max: number
}

export async function getPolicies(): Promise<StorePolicies> {
  const region = await getRegion()
  const m = (region.metadata ?? {}) as Partial<StorePolicies>
  return {
    return_window_days: m.return_window_days ?? 7,
    shipping_rate: m.shipping_rate ?? 79,
    free_shipping_threshold: m.free_shipping_threshold ?? 999,
    cod_enabled: m.cod_enabled ?? true,
    cod_fee: m.cod_fee ?? 49,
    cod_max_order_value: m.cod_max_order_value ?? 10000,
    handling_days_max: m.handling_days_max ?? 1,
    transit_days_min: m.transit_days_min ?? 2,
    transit_days_max: m.transit_days_max ?? 6,
  }
}

/** The launch catalog is small, so the storefront reads it whole and filters in memory (cached 5 min). */
export async function listProducts(): Promise<GebProduct[]> {
  const region = await getRegion()
  const { products } = await cachedGet<{ products: HttpTypes.StoreProduct[] }>(
    "/store/products",
    { fields: PRODUCT_FIELDS, region_id: region.id, limit: 200, order: "-created_at" },
    REVALIDATE,
    ["products"]
  )
  const summaries = await reviewSummaries()
  return products.map((raw) => {
    const product = toGebProduct(raw)
    const summary = summaries[product.handle]
    return summary?.count
      ? { ...product, rating: summary.stars / summary.count, reviewCount: summary.count }
      : product
  })
}

export async function getProduct(handle: string): Promise<GebProduct | null> {
  const region = await getRegion()
  const { products } = await cachedGet<{ products: HttpTypes.StoreProduct[] }>(
    "/store/products",
    { fields: PRODUCT_FIELDS, region_id: region.id, handle, limit: 1 },
    REVALIDATE,
    ["products", `product:${handle}`]
  )
  return products[0] ? toGebProduct(products[0]) : null
}

export type Collection = { handle: string; title: string }

export async function listCollections(): Promise<Collection[]> {
  const { collections } = await cachedGet<{ collections: HttpTypes.StoreCollection[] }>(
    "/store/collections",
    { limit: 50 },
    3600,
    ["collections"]
  )
  return collections.map((c) => ({ handle: c.handle, title: c.title }))
}

export async function listCategories(): Promise<Collection[]> {
  const { product_categories } = await cachedGet<{ product_categories: HttpTypes.StoreProductCategory[] }>(
    "/store/product-categories",
    { limit: 50 },
    3600,
    ["categories"]
  )
  return product_categories.map((c) => ({ handle: c.handle, title: c.name }))
}

/** Products in a merchandising collection (a product can sit in several; see product.metadata.collections). */
export function inCollection(products: GebProduct[], handle: string) {
  return products.filter((p) => p.collections.includes(handle))
}

/** Typo-tolerant search through Medusa's Search Module (POST /store/search). */
export async function searchProducts(q: string): Promise<GebProduct[]> {
  if (!q.trim()) {
    return []
  }
  try {
    const res = await sdk.client.fetch<{ results?: { hits?: { id: string }[] }[] }>("/store/search", {
      method: "POST",
      body: { queries: [{ entity: "product", filters: { q }, pagination: { take: 40 } }] },
      cache: "no-store",
    } as unknown as FetchArgs)
    const ids = new Set((res.results?.[0]?.hits ?? []).map((h) => h.id))
    const all = await listProducts()
    if (ids.size) {
      return all.filter((p) => ids.has(p.id))
    }
    return fallbackSearch(all, q)
  } catch {
    return fallbackSearch(await listProducts(), q)
  }
}

function fallbackSearch(all: GebProduct[], q: string) {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean)
  return all.filter((p) => {
    const hay = `${p.title} ${p.fit} ${p.fabric} ${p.category?.name ?? ""} ${p.colours.map((c) => c.name).join(" ")}`.toLowerCase()
    return terms.every((t) => hay.includes(t))
  })
}
