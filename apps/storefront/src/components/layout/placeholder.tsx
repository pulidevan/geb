import Link from "next/link"
import { buttonClass } from "../ui/button"

/** Holding page for flows that ship in a later phase. */
export function Placeholder({ eyebrow, title, body, cta }: { eyebrow: string; title: string; body: string; cta: { label: string; href: string } }) {
  return (
    <section className="gutter mx-auto max-w-[560px] py-16 text-center">
      <p className="eyebrow text-muted">{eyebrow}</p>
      <h1 className="display mt-2 text-[40px] leading-[0.95]">{title}</h1>
      <p className="mt-4 text-[15px] leading-[1.5] text-ink-soft">{body}</p>
      <Link href={cta.href} className={buttonClass("primary", "mt-8")}>
        {cta.label}
      </Link>
    </section>
  )
}
