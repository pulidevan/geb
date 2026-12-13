import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { CollectionHeader } from "@/components/plp/collection-header"
import { ProductListing } from "@/components/plp/product-listing"
import { listCategories, listProducts } from "@/lib/data/catalog"

export const revalidate = 300

type Props = { params: Promise<{ handle: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

export async function generateStaticParams() {
  return (await listCategories()).map((c) => ({ handle: c.handle }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params
  const category = (await listCategories()).find((c) => c.handle === handle)
  return category ? { title: category.title, alternates: { canonical: `/categories/${handle}` } } : {}
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { handle } = await params
  const [categories, products] = await Promise.all([listCategories(), listProducts()])
  const category = categories.find((c) => c.handle === handle)
  if (!category) {
    notFound()
  }
  return (
    <>
      <CollectionHeader title={category.title} crumbs={[{ name: "Shop", href: "/shop" }, { name: category.title, href: `/categories/${handle}` }]} />
      <ProductListing products={products.filter((p) => p.category?.handle === handle)} searchParams={await searchParams} basePath={`/categories/${handle}`} />
    </>
  )
}
