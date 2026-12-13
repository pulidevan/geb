import type { MetadataRoute } from "next"
import { listCategories, listCollections, listProducts } from "@/lib/data/catalog"
import { SITE_URL } from "@/lib/medusa"
import { STATIC_PAGES } from "@/lib/pages"

export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, collections, categories] = await Promise.all([listProducts(), listCollections(), listCategories()])
  const now = new Date()
  return [
    { url: SITE_URL, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/shop`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    ...collections.map((c) => ({ url: `${SITE_URL}/collections/${c.handle}`, lastModified: now, priority: 0.8 })),
    ...categories.map((c) => ({ url: `${SITE_URL}/categories/${c.handle}`, lastModified: now, priority: 0.8 })),
    ...products.map((p) => ({ url: `${SITE_URL}/products/${p.handle}`, lastModified: new Date(p.createdAt), priority: 0.7 })),
    ...Object.keys(STATIC_PAGES).map((slug) => ({ url: `${SITE_URL}/pages/${slug}`, lastModified: now, priority: 0.3 })),
  ]
}
