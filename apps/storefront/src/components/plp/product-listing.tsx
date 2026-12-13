import Link from "next/link"
import { activeFilterCount, applyFilters, facetOptions, PAGE_SIZE, parseFilters } from "@/lib/filters"
import type { GebProduct } from "@/lib/product"
import { buttonClass } from "../ui/button"
import { ProductCard } from "../product/product-card"
import { FilterBar } from "./filter-bar"

/**
 * Server-rendered listing: filters and sort come from the URL, so every state
 * is shareable and crawlable. "Load more" is a plain link (works without JS);
 * infinite scroll can layer on top later.
 */
export function ProductListing({
  products,
  searchParams,
  basePath,
}: {
  products: GebProduct[]
  searchParams: Record<string, string | string[] | undefined>
  basePath: string
}) {
  const filters = parseFilters(searchParams)
  const results = applyFilters(products, filters)
  const visible = results.slice(0, filters.page * PAGE_SIZE)
  const more = results.length > visible.length

  const nextParams = new URLSearchParams()
  Object.entries(searchParams).forEach(([k, v]) => {
    if (typeof v === "string" && k !== "page") {
      nextParams.set(k, v)
    }
  })
  nextParams.set("page", String(filters.page + 1))

  return (
    <>
      <FilterBar filters={filters} facets={facetOptions(products)} count={results.length} activeCount={activeFilterCount(filters)} />
      <h2 className="sr-only">Products</h2>
      {visible.length ? (
        <ul className="gutter mx-auto grid max-w-[1280px] grid-cols-2 gap-x-3 gap-y-5 pt-4 md:grid-cols-3 lg:grid-cols-4">
          {visible.map((p, i) => (
            <li key={p.id}>
              <ProductCard product={p} priority={i < 2} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="gutter py-16 text-center">
          <p className="display text-[22px]">Nothing matches. Yet.</p>
          <p className="mt-2 text-muted">Try fewer filters, or check back after the next drop.</p>
          <Link href={basePath} className={buttonClass("secondary", "mt-6")}>
            Clear filters
          </Link>
        </div>
      )}
      {more && (
        <div className="gutter flex justify-center pt-8">
          <Link href={`${basePath}?${nextParams}`} scroll={false} className={buttonClass("secondary", "w-full max-w-[320px]")}>
            Load more
          </Link>
        </div>
      )}
    </>
  )
}
