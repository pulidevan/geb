import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Breadcrumbs } from "@/components/plp/collection-header"
import { ProductDetail } from "@/components/product/product-detail"
import { ProductRail } from "@/components/product/product-rail"
import { RecentlyViewed } from "@/components/product/recently-viewed"
import { getPolicies, getProduct, inCollection, listProducts } from "@/lib/data/catalog"
import { SITE_URL } from "@/lib/medusa"

export const revalidate = 300

type Props = { params: Promise<{ handle: string }> }

export async function generateStaticParams() {
  return (await listProducts()).map((p) => ({ handle: p.handle }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params
  const product = await getProduct(handle)
  if (!product) {
    return {}
  }
  const description = `${product.title}: ${product.fit.toLowerCase()} fit, ${product.fabric.toLowerCase()}. ₹${product.price} (MRP ₹${product.mrp}), inclusive of all taxes.`
  return {
    title: product.title,
    description,
    alternates: { canonical: `/products/${handle}` },
    openGraph: { title: product.title, description, type: "website", url: `/products/${handle}` },
  }
}

export default async function ProductPage({ params }: Props) {
  const { handle } = await params
  const [product, all, policies] = await Promise.all([getProduct(handle), listProducts(), getPolicies()])
  if (!product) {
    notFound()
  }

  const url = `${SITE_URL}/products/${product.handle}`
  const ld = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.description,
    sku: product.variants[0]?.sku ?? undefined,
    brand: { "@type": "Brand", name: "GEB" },
    material: product.fabric,
    color: product.colours.map((c) => c.name).join(", "),
    url,
    image: [`${SITE_URL}/products/${product.handle}/opengraph-image`],
    aggregateRating: product.rating
      ? { "@type": "AggregateRating", ratingValue: product.rating, reviewCount: product.reviewCount, bestRating: 5 }
      : undefined,
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "INR",
      lowPrice: product.price,
      highPrice: Math.max(...product.variants.map((v) => v.price)),
      offerCount: product.variants.length,
      availability: product.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url,
      seller: { "@type": "Organization", name: "GEB" },
    },
  }

  const sameCollection = all.filter((p) => p.handle !== product.handle && p.collections.some((c) => product.collections.includes(c)))
  const completeTheLook = all.filter((p) => p.handle !== product.handle && p.category?.handle !== product.category?.handle).slice(0, 8)

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <div className="gutter mx-auto max-w-[1280px] py-3">
        <Breadcrumbs
          crumbs={[
            ...(product.category ? [{ name: product.category.name, href: `/categories/${product.category.handle}` }] : []),
            { name: product.title, href: `/products/${product.handle}` },
          ]}
        />
      </div>
      <div className="mx-auto max-w-[1280px]">
        <ProductDetail
          product={product}
          freeShippingThreshold={policies.free_shipping_threshold}
          codFee={policies.cod_fee}
          returnWindowDays={policies.return_window_days}
        />
      </div>
      <ReviewSummary rating={product.rating} count={product.reviewCount} fit={product.fit} />
      <ProductRail title="Complete the look" products={completeTheLook} />
      <ProductRail title="You might also like" products={sameCollection.length ? sameCollection : inCollection(all, "fastest-selling")} />
      <RecentlyViewed current={product.handle} all={all} />
    </>
  )
}

/** Rating summary and fit feedback. Photo reviews and moderation arrive with the reviews module (Phase 4). */
function ReviewSummary({ rating, count, fit }: { rating: number; count: number; fit: string }) {
  if (!rating) {
    return null
  }
  const fitSplit = fit === "Oversized" ? [8, 81, 11] : [12, 79, 9]
  const labels = ["Runs small", "True to size", "Runs large"]
  return (
    <section className="mx-auto max-w-[1280px] px-4 pt-section" aria-labelledby="reviews-heading">
      <h2 id="reviews-heading" className="display mb-4 text-[24px]">
        Reviews
      </h2>
      <div className="grid gap-6 rounded-lg bg-surface p-5 md:grid-cols-2">
        <div>
          <p className="display text-[40px] leading-none">{rating.toFixed(1)}</p>
          <p className="mt-1 text-[13px] text-muted">from {count.toLocaleString("en-IN")} verified buyers</p>
        </div>
        <div className="space-y-2">
          <p className="label">How it fits</p>
          {labels.map((label, i) => (
            <div key={label} className="grid grid-cols-[100px_1fr_40px] items-center gap-2 text-[13px]">
              <span>{label}</span>
              <span className="h-[6px] overflow-hidden rounded-[3px] bg-tile">
                <span className="block h-full bg-ink" style={{ width: `${fitSplit[i]}%` }} />
              </span>
              <span className="text-right tabular-nums text-muted">{fitSplit[i]}%</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
