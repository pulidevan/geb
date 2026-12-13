import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ProductListing } from "@/components/plp/product-listing"
import { CollectionHeader } from "@/components/plp/collection-header"
import { inCollection, listCollections, listProducts } from "@/lib/data/catalog"

export const revalidate = 300

const COPY: Record<string, string> = {
  "new-drops": "Fresh off the cutting table. Small runs, so when a size is gone, it's gone.",
  "fastest-selling": "What everyone else is adding to their bag right now.",
  "winter-layers": "Heavyweight hoodies, corduroy and beanies for when the fog rolls in.",
}

type Props = { params: Promise<{ handle: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

export async function generateStaticParams() {
  return (await listCollections()).map((c) => ({ handle: c.handle }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params
  const collection = (await listCollections()).find((c) => c.handle === handle)
  if (!collection) {
    return {}
  }
  return {
    title: collection.title,
    description: COPY[handle] ?? `Shop ${collection.title} at GEB.`,
    alternates: { canonical: `/collections/${handle}` },
  }
}

export default async function CollectionPage({ params, searchParams }: Props) {
  const { handle } = await params
  const [collections, products] = await Promise.all([listCollections(), listProducts()])
  const collection = collections.find((c) => c.handle === handle)
  if (!collection) {
    notFound()
  }
  return (
    <>
      <CollectionHeader title={collection.title} blurb={COPY[handle]} crumbs={[{ name: "Collections", href: "/shop" }, { name: collection.title, href: `/collections/${handle}` }]} />
      <ProductListing products={inCollection(products, handle)} searchParams={await searchParams} basePath={`/collections/${handle}`} />
    </>
  )
}
