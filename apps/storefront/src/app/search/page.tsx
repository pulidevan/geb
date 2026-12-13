import type { Metadata } from "next"
import { CollectionHeader } from "@/components/plp/collection-header"
import { ProductListing } from "@/components/plp/product-listing"
import { searchProducts } from "@/lib/data/catalog"

export const metadata: Metadata = { title: "Search", robots: { index: false } }

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  const q = typeof params.q === "string" ? params.q : ""
  const results = await searchProducts(q)
  return (
    <>
      <CollectionHeader title={q ? `“${q}”` : "Search"} blurb={q ? undefined : "Type something in the search bar up top."} crumbs={[{ name: "Search", href: "/search" }]} />
      {q && <ProductListing products={results} searchParams={params} basePath={`/search?q=${encodeURIComponent(q)}`} />}
    </>
  )
}
