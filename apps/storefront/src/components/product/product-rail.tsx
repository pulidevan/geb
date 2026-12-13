import Link from "next/link"
import type { GebProduct } from "@/lib/product"
import { Icon } from "../ui/icon"
import { ProductCard } from "./product-card"

/** Horizontal carousel on mobile (scroll-snap), grid on desktop. */
export function ProductRail({ title, eyebrow, href, products }: { title: string; eyebrow?: string; href?: string; products: GebProduct[] }) {
  if (!products.length) {
    return null
  }
  return (
    <section className="mx-auto max-w-[1280px] pt-section" aria-labelledby={`rail-${title}`}>
      <div className="gutter mb-4 flex items-end justify-between gap-4">
        <div>
          {eyebrow && <p className="eyebrow text-muted">{eyebrow}</p>}
          <h2 id={`rail-${title}`} className="display text-[24px] leading-[1.1]">
            {title}
          </h2>
        </div>
        {href && (
          <Link href={href} className="inline-flex h-touch shrink-0 items-center gap-1 text-[13px] font-bold underline underline-offset-2">
            View all <Icon name="arrow-right" size={16} />
          </Link>
        )}
      </div>
      <ul className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 md:grid md:grid-cols-4 md:overflow-visible">
        {products.slice(0, 8).map((p) => (
          <li key={p.id} className="w-[44%] shrink-0 snap-start md:w-auto">
            <ProductCard product={p} />
          </li>
        ))}
      </ul>
    </section>
  )
}
