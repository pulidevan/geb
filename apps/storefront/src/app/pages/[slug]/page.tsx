import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Breadcrumbs } from "@/components/plp/collection-header"
import { STATIC_PAGES } from "@/lib/pages"

type Props = { params: Promise<{ slug: string }> }

export function generateStaticParams() {
  return Object.keys(STATIC_PAGES).map((slug) => ({ slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = STATIC_PAGES[(await params).slug]
  return page ? { title: page.title, description: page.intro, alternates: { canonical: `/pages/${(await params).slug}` } } : {}
}

export default async function StaticPageRoute({ params }: Props) {
  const { slug } = await params
  const page = STATIC_PAGES[slug]
  if (!page) {
    notFound()
  }
  const faq =
    slug === "faq"
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: page.sections.map((s) => ({ "@type": "Question", name: s.heading, acceptedAnswer: { "@type": "Answer", text: s.body } })),
        }
      : null
  return (
    <article className="gutter mx-auto max-w-[720px] pb-8 pt-4">
      {faq && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faq) }} />}
      <Breadcrumbs crumbs={[{ name: page.title, href: `/pages/${slug}` }]} />
      <h1 className="display mt-3 text-[34px] leading-none">{page.title}</h1>
      <p className="mt-4 text-[15px] leading-[1.5] text-ink-soft">{page.intro}</p>
      <div className="mt-8 space-y-6">
        {page.sections.map((s) => (
          <section key={s.heading}>
            <h2 className="text-[16px] font-bold">{s.heading}</h2>
            <p className="mt-2 text-[15px] leading-[1.5] text-ink-soft">{s.body}</p>
          </section>
        ))}
      </div>
    </article>
  )
}
