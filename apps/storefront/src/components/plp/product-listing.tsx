"use client"

import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { Suspense, useMemo } from "react"
import { activeFilterCount, applyFilters, facetOptions, PAGE_SIZE, parseFilters } from "@/lib/filters"
import type { GebProduct } from "@/lib/product"
import { buttonClass } from "../ui/button"
import { ProductCard } from "../product/product-card"
import { FilterBar } from "./filter-bar"

/**
 * Listing with filters and sort read from the URL in the browser. The page
 * itself is static (all products in the scope are rendered unfiltered into the
 * HTML, so it stays crawlable); filtered states are still shareable links.
 */
export function ProductListing({ products, query }: { products: GebProduct[]; query?: (p: GebProduct) => boolean }) {
  return (
    <Suspense fallback={<Grid products={products.slice(0, PAGE_SIZE)} />}>
      <FilteredListing products={products} query={query} />
    </Suspense>
  )
}

function FilteredListing({ products, query }: { products: GebProduct[]; query?: (p: GebProduct) => boolean }) {
  const params = useSearchParams()
  const pathname = usePathname()
  const searchParams = useMemo(() => Object.fromEntries(params.entries()), [params])
  const scoped = useMemo(() => (query ? products.filter(query) : products), [products, query])
  const filters = parseFilters(searchParams)
  const results = applyFilters(scoped, filters)
  const visible = results.slice(0, filters.page * PAGE_SIZE)
  const more = results.length > visible.length

  const nextParams = new URLSearchParams(params)
  nextParams.set("page", String(filters.page + 1))
  const clearParams = new URLSearchParams(params.get("q") ? { q: params.get("q")! } : {})

  return (
    <>
      <FilterBar filters={filters} facets={facetOptions(scoped)} count={results.length} activeCount={activeFilterCount(filters)} />
      {visible.length ? (
        <Grid products={visible} />
      ) : (
        <div className="gutter py-16 text-center">
          <p className="display text-[22px]">Nothing matches. Yet.</p>
          <p className="mt-2 text-muted">Try fewer filters, or check back after the next drop.</p>
          <Link href={`${pathname}${clearParams.size ? `?${clearParams}` : ""}`} className={buttonClass("secondary", "mt-6")}>
            Clear filters
          </Link>
        </div>
      )}
      {more && (
        <div className="gutter flex justify-center pt-8">
          <Link href={`${pathname}?${nextParams}`} scroll={false} className={buttonClass("secondary", "w-full max-w-[320px]")}>
            Load more
          </Link>
        </div>
      )}
    </>
  )
}

function Grid({ products }: { products: GebProduct[] }) {
  return (
    <>
      <h2 className="sr-only">Products</h2>
      <ul className="gutter mx-auto grid max-w-[1280px] grid-cols-2 gap-x-3 gap-y-5 pt-4 md:grid-cols-3 lg:grid-cols-4">
        {products.map((p) => (
          <li key={p.id}>
            <ProductCard product={p} />
          </li>
        ))}
      </ul>
    </>
  )
}
