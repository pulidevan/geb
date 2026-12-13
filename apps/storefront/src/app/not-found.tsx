import Link from "next/link"
import { ProductRail } from "@/components/product/product-rail"
import { buttonClass } from "@/components/ui/button"
import { inCollection, listProducts } from "@/lib/data/catalog"

export default async function NotFound() {
  const products = await listProducts().catch(() => [])
  return (
    <>
      <section className="gutter mx-auto max-w-[1280px] py-12 text-center">
        <p className="eyebrow text-muted">Error 404</p>
        <h1 className="display mt-2 text-[40px] leading-[0.95]">This page left the chat</h1>
        <p className="mt-3 text-muted">It might have sold out, moved, or never existed. These didn&apos;t.</p>
        <Link href="/shop" className={buttonClass("primary", "mt-6")}>
          Shop all
        </Link>
      </section>
      <ProductRail title="Fastest selling" products={inCollection(products, "fastest-selling")} />
    </>
  )
}
