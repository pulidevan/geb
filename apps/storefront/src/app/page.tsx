import { listProductReviews } from "@/lib/data/hub"
import Link from "next/link"
import { ProductRail } from "@/components/product/product-rail"
import { buttonClass } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { ProductImage } from "@/components/ui/product-image"
import { inCollection, listCategories, listProducts } from "@/lib/data/catalog"

export const revalidate = 300

const FITS = [
  { fit: "Regular", line: "True to size. Clean and classic." },
  { fit: "Relaxed", line: "A bit roomier through the body." },
  { fit: "Oversized", line: "Dropped shoulders. Big on purpose." },
]

export default async function Home() {
  const [products, categories] = await Promise.all([listProducts(), listCategories()])
  const featured = products.find((p) => p.handle === "heavy-loopback-hoodie") ?? products[0]

  const customerReviews = featured
    ? (await listProductReviews(featured.handle)).filter((review) => review.verified_buyer).slice(0, 3)
    : []

  return (
    <>
      {/* Hero: dark section, one signal CTA */}
      <section className="on-dark relative overflow-hidden bg-ink text-dark-text">
        <div className="mx-auto grid max-w-[1280px] gap-6 px-4 pb-10 pt-8 md:grid-cols-2 md:items-center md:py-16">
          <div className="relative z-10 space-y-5">
            <p className="eyebrow text-dark-text-muted">Drop 12 · Monsoon edit</p>
            <h1 className="display text-[56px] leading-[0.92] md:text-[80px]">
              Loud clothes
              <br />
              for quiet
              <br />
              people
            </h1>
            <p className="max-w-[34ch] text-[15px] leading-[1.5] text-dark-text-muted">
              Heavyweight tees, parachute cargos and shirts cut for Indian weather. Made in Tiruppur, worn everywhere.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/collections/new-drops" className={buttonClass("accent")}>
                Shop the drop <Icon name="arrow-right" size={18} />
              </Link>
              <Link href="/shop" className={buttonClass("ghost-dark")}>
                Shop all
              </Link>
            </div>
          </div>
          <figure className="relative overflow-hidden rounded-sm">
            <img src="/monsoon.jpg" width={1254} height={1254} fetchPriority="high" alt="Two models wearing oversized charcoal and orange tees at a skatepark" className="w-full" />
            <figcaption className="absolute bottom-3 left-3 rounded-pill bg-black/70 px-3 py-1 text-xs text-white">AI campaign image</figcaption>
          </figure>
        </div>
      </section>

      {/* Shop by category */}
      <nav aria-label="Shop by category" className="mx-auto max-w-[1280px] pt-6">
        <ul className="no-scrollbar flex gap-2 overflow-x-auto px-4">
          {categories.map((c) => (
            <li key={c.handle}>
              <Link href={`/categories/${c.handle}`} className="inline-flex h-touch items-center whitespace-nowrap rounded-pill border border-line bg-surface px-4 text-[14px] font-semibold hover:border-ink">
                {c.title}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <ProductRail eyebrow="Moving fast" title="Fastest selling" href="/collections/fastest-selling" products={inCollection(products, "fastest-selling")} />
      <ProductRail eyebrow="Just landed" title="New drops" href="/collections/new-drops" products={inCollection(products, "new-drops")} />

      {/* Feature banner: Talk of the town */}
      {featured && (
        <section className="mx-auto max-w-[1280px] px-4 pt-section">
          <div className="grid overflow-hidden rounded-md bg-surface md:grid-cols-2">
            <ProductImage product={featured} index={3} className="aspect-square" />
            <div className="space-y-3 p-5 md:p-10">
              <p className="eyebrow text-muted">Talk of the town</p>
              <h2 className="display text-[28px] leading-[1.05]">{featured.title}</h2>
              <p className="text-ink-soft">{featured.story}</p>
              <Link href={`/products/${featured.handle}`} className={buttonClass("primary", "mt-2")}>
                See why <Icon name="arrow-right" size={18} />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Shop by fit */}
      <section className="mx-auto max-w-[1280px] px-4 pt-section" aria-labelledby="fit-heading">
        <h2 id="fit-heading" className="display mb-4 text-[24px]">
          Shop by fit
        </h2>
        <ul className="grid grid-cols-3 gap-3">
          {FITS.map((f) => (
            <li key={f.fit}>
              <Link href={`/shop?fit=${f.fit}`} className="group block space-y-2">
                <ProductImage product={products.find((p) => p.fit === f.fit && p.category?.handle !== "accessories")} index={3} className="aspect-square rounded-sm" />
                <p className="display text-[16px]">{f.fit}</p>
                <p className="text-[12px] text-muted">{f.line}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <ProductRail eyebrow="It's getting cold" title="Winter layers" href="/collections/winter-layers" products={inCollection(products, "winter-layers")} />

      {featured && customerReviews.length > 0 && (
        <section className="mx-auto max-w-[1280px] px-4 pt-section">
          <h2 className="display mb-4 text-[24px]">
            <Link href={`/products/${featured.handle}#reviews-heading`}>{featured.title} reviews</Link>
          </h2>
          <div className="grid gap-3 md:grid-cols-3">
            {customerReviews.map((review) => (
              <figure key={review.id} className="rounded-sm bg-surface p-5">
                <blockquote className="line-clamp-5 break-words">{review.body}</blockquote>
                <figcaption className="mt-3 text-xs text-muted">{review.author_name} · Verified buyer</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
    </>
  )
}
