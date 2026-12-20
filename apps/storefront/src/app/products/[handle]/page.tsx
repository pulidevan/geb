import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Breadcrumbs } from "@/components/plp/collection-header"
import { ProductDetail } from "@/components/product/product-detail"
import { ProductRail } from "@/components/product/product-rail"
import { reviewSummaries } from "@/lib/data/catalog"
import { ProductReviewsSection } from "@/components/product/product-reviews"
import { RecentlyViewed } from "@/components/product/recently-viewed"
import { getPolicies, getProduct, inCollection, listProducts } from "@/lib/data/catalog"
import { listProductReviews } from "@/lib/data/hub"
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
  const [product, all, policies, liveReviews, summaries] = await Promise.all([
    getProduct(handle),
    listProducts(),
    getPolicies(),
    listProductReviews(handle),
    reviewSummaries(),
  ])
  if (!product) {
    notFound()
  }

  const summary = summaries[handle] ?? {
    count: liveReviews.length,
    stars: liveReviews.reduce((sum, review) => sum + review.rating, 0),
    fits: ["small", "true", "large"].map((fit) => liveReviews.filter((r) => r.fit_feedback === fit).length),
  }
  product.reviewCount = summary.count
  product.rating = summary.count ? summary.stars / summary.count : 0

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
      <ProductReviewsSection
        productHandle={product.handle}
        productTitle={product.title}
        summary={summary}
        initialReviews={liveReviews}
      />
      <ProductRail title="Complete the look" products={completeTheLook} />
      <ProductRail title="You might also like" products={sameCollection.length ? sameCollection : inCollection(all, "fastest-selling")} />
      <RecentlyViewed current={product.handle} all={all} />
    </>
  )
}
