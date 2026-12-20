import type { Metadata } from "next"
import { CollectionHeader } from "@/components/plp/collection-header"
import { ProductListing } from "@/components/plp/product-listing"
import { listProducts } from "@/lib/data/catalog"

export const revalidate = 300

export const metadata: Metadata = {
  title: "Shop all",
  description: "Every GEB style: oversized tees, shirts, essentials, bottomwear and accessories.",
  alternates: { canonical: "/shop" },
}

export default async function ShopPage() {
  const products = await listProducts()
  const colours = new Set(products.flatMap((p) => p.colours.map((c) => c.name)))
  return (
    <>
      <CollectionHeader title="Shop all" blurb={`${products.length} ${products.length === 1 ? "style" : "styles"} in ${colours.size} ${colours.size === 1 ? "colour" : "colours"}`} crumbs={[{ name: "Shop all", href: "/shop" }]} />
      <ProductListing products={products} />
      <section className="gutter mx-auto max-w-[1280px] pt-section text-[13px] leading-[1.6] text-muted">
        <h2 className="label mb-2 text-ink">Streetwear, made in India</h2>
        <p className="max-w-[72ch]">
          GEB makes oversized tees, relaxed shirts, parachute cargos and heavyweight essentials in small runs. Every piece is cut and sewn in India, priced inclusive of GST, and
          ships free over ₹999 with UPI, cards, netbanking and cash on delivery.
        </p>
      </section>
    </>
  )
}
