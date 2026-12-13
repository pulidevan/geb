import Link from "next/link"
import { SITE_URL } from "@/lib/medusa"

export type Crumb = { name: string; href: string }

export function Breadcrumbs({ crumbs }: { crumbs: Crumb[] }) {
  const all = [{ name: "Home", href: "/" }, ...crumbs]
  const ld = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: all.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: `${SITE_URL}${c.href}` })),
  }
  return (
    <nav aria-label="Breadcrumb" className="text-[12px] text-muted">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <ol className="flex flex-wrap items-center gap-1">
        {all.map((c, i) => (
          <li key={c.href} className="flex items-center gap-1">
            {i < all.length - 1 ? (
              <>
                <Link href={c.href} className="hover:underline">
                  {c.name}
                </Link>
                <span aria-hidden="true">/</span>
              </>
            ) : (
              <span aria-current="page" className="font-semibold text-ink">
                {c.name}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}

export function CollectionHeader({ title, blurb, crumbs }: { title: string; blurb?: string; crumbs: Crumb[] }) {
  return (
    <header className="gutter mx-auto max-w-[1280px] space-y-2 pb-3 pt-4">
      <Breadcrumbs crumbs={crumbs} />
      <h1 className="display text-[34px] leading-none md:text-[48px]">{title}</h1>
      {blurb && <p className="max-w-[56ch] text-[14px] text-ink-soft">{blurb}</p>}
    </header>
  )
}
