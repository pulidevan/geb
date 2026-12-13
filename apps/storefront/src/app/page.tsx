import Link from "next/link"
import { ProductRail } from "@/components/product/product-rail"
import { buttonClass } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { TeeArt } from "@/components/ui/tee-art"
import { inCollection, listCategories, listProducts } from "@/lib/data/catalog"

export const revalidate = 300

const FITS = [
  { fit: "Regular", line: "True to size. Clean and classic.", hex: "#22314F" },
  { fit: "Relaxed", line: "A bit roomier through the body.", hex: "#5B6340" },
  { fit: "Oversized", line: "Dropped shoulders. Big on purpose.", hex: "#111111" },
]

const STORES = [
  { city: "Bengaluru", area: "Indiranagar, 100 Ft Rd", open: true },
  { city: "Mumbai", area: "Bandra West", open: false },
  { city: "Delhi", area: "Hauz Khas Village", open: false },
]

const REVIEWS = [
  { name: "Aarav, Pune", text: "The 240 GSM tee is the first oversized fit that doesn't look like a nightgown on me." },
  { name: "Meera, Kochi", text: "Exchanged a size in 4 days, and the pickup guy came on time. Rare." },
  { name: "Kabir, Delhi", text: "Cargo pants with pockets that actually hold a phone. Respect." },
]

export default async function Home() {
  const [products, categories] = await Promise.all([listProducts(), listCategories()])
  const featured = products.find((p) => p.handle === "heavy-loopback-hoodie") ?? products[0]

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
          <div className="grid grid-cols-2 gap-2" aria-hidden="true">
            <TeeArt hex="#FF5A1F" className="aspect-[4/5] rounded-sm" />
            <TeeArt hex="#D9D1C2" className="mt-8 aspect-[4/5] rounded-sm" />
          </div>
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
            <TeeArt hex={featured.colours[0]?.hex ?? "#111111"} className="aspect-[4/3] md:aspect-auto" label={featured.title} />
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
                <TeeArt hex={f.hex} className="aspect-square rounded-sm" />
                <p className="display text-[16px]">{f.fit}</p>
                <p className="text-[12px] text-muted">{f.line}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <ProductRail eyebrow="It's getting cold" title="Winter layers" href="/collections/winter-layers" products={inCollection(products, "winter-layers")} />

      {/* Store locator strip */}
      <section className="mx-auto max-w-[1280px] pt-section" aria-labelledby="stores-heading">
        <div className="gutter mb-4 flex items-end justify-between">
          <h2 id="stores-heading" className="display text-[24px]">
            Find us IRL
          </h2>
          <Link href="/stores" className="inline-flex h-touch items-center text-[13px] font-bold underline underline-offset-2">
            All stores
          </Link>
        </div>
        <ul className="no-scrollbar flex gap-3 overflow-x-auto px-4">
          {STORES.map((s) => (
            <li key={s.city} className="w-[70%] shrink-0 rounded-lg bg-surface p-4 md:w-[300px]">
              <p className="display text-[20px]">{s.city}</p>
              <p className="text-[13px] text-muted">{s.area}</p>
              {s.open ? (
                <a href={`https://maps.google.com/?q=GEB+${encodeURIComponent(s.area)}`} className="mt-3 inline-flex h-touch items-center gap-1 text-[13px] font-bold underline" target="_blank" rel="noopener">
                  <Icon name="pin" size={16} /> Directions
                </a>
              ) : (
                <p className="mt-3 inline-flex h-touch items-center text-[13px] font-bold text-muted">Coming soon</p>
              )}
            </li>
          ))}
        </ul>
      </section>

      {/* Social proof */}
      <section className="mx-auto max-w-[1280px] px-4 pt-section" aria-labelledby="reviews-heading">
        <h2 id="reviews-heading" className="display mb-4 text-[24px]">
          Heard on the street
        </h2>
        <ul className="grid gap-3 md:grid-cols-3">
          {REVIEWS.map((r) => (
            <li key={r.name} className="rounded-lg bg-surface p-4">
              <p className="text-[15px] leading-[1.5]">&ldquo;{r.text}&rdquo;</p>
              <p className="mt-3 text-[12px] font-semibold text-muted">{r.name} · Verified buyer</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
