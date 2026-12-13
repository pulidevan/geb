import Link from "next/link"
import { WHATSAPP_NUMBER } from "@/lib/medusa"
import { WhatsAppGlyph } from "../ui/icon"

const HELP = [
  { label: "Contact us", href: "/pages/contact" },
  { label: "FAQ", href: "/pages/faq" },
  { label: "Track order", href: "/track" },
  { label: "Returns and exchanges", href: "/pages/returns" },
  { label: "Shipping", href: "/pages/shipping" },
]
const COMPANY = [
  { label: "About GEB", href: "/pages/about" },
  { label: "Stores", href: "/stores" },
  { label: "Journal", href: "/journal" },
  { label: "Privacy", href: "/pages/privacy" },
  { label: "Terms", href: "/pages/terms" },
]
const PAYMENTS = ["UPI", "Visa", "Mastercard", "RuPay", "Netbanking", "COD"]

export function Footer() {
  return (
    <footer className="on-dark mt-section bg-ink text-dark-text">
      <div className="mx-auto max-w-[1280px] px-4 py-10">
        <p className="display text-[30px] leading-none">GEB</p>
        <p className="mt-2 max-w-[32ch] text-dark-text-muted">Loud clothes for quiet people. Made in India.</p>

        <form className="mt-8 max-w-[420px]" action="/api/newsletter" method="post">
          <label htmlFor="footer-email" className="eyebrow text-dark-text-muted">
            Get early access to drops
          </label>
          <div className="mt-3 flex gap-2">
            <input
              id="footer-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              className="h-[48px] min-w-0 flex-1 rounded-sm border border-dark-line-strong bg-dark-surface px-3 text-[15px] text-dark-text placeholder:text-dark-text-muted"
            />
            <button type="submit" className="h-[48px] rounded-pill bg-signal px-5 font-bold text-ink">
              Join
            </button>
          </div>
        </form>

        <div className="mt-10 grid grid-cols-2 gap-8 md:grid-cols-4">
          <FooterList title="Help" items={HELP} />
          <FooterList title="Company" items={COMPANY} />
          <div>
            <p className="eyebrow text-dark-text-muted">Follow</p>
            <ul className="mt-3 space-y-1 text-[14px]">
              {["Instagram", "YouTube", "X"].map((s) => (
                <li key={s}>
                  <a href="#" className="inline-flex h-touch items-center hover:underline">
                    {s}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="eyebrow text-dark-text-muted">Bulk or international</p>
            <a
              href={`https://wa.me/${WHATSAPP_NUMBER}`}
              className="mt-3 inline-flex h-touch items-center gap-2 text-[14px] font-semibold hover:underline"
            >
              <WhatsAppGlyph size={18} /> Chat on WhatsApp
            </a>
          </div>
        </div>

        <ul className="mt-10 flex flex-wrap gap-2" aria-label="Payment methods accepted">
          {PAYMENTS.map((p) => (
            <li key={p} className="rounded-xs border border-dark-line-strong px-2 py-1 text-[11px] font-semibold text-dark-text-muted">
              {p}
            </li>
          ))}
        </ul>

        <div className="mt-8 border-t border-dark-line pt-6 text-[12px] leading-relaxed text-dark-text-muted">
          <p>© {new Date().getFullYear()} GEB Apparel Pvt. Ltd. All prices inclusive of GST.</p>
          <p>Grievance officer: grievance@geb.in · Seller and GSTIN details on every invoice.</p>
        </div>
      </div>
    </footer>
  )
}

function FooterList({ title, items }: { title: string; items: { label: string; href: string }[] }) {
  return (
    <div>
      <p className="eyebrow text-dark-text-muted">{title}</p>
      <ul className="mt-3 space-y-1 text-[14px]">
        {items.map((item) => (
          <li key={item.href}>
            <Link href={item.href} className="inline-flex h-touch items-center hover:underline">
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export { WhatsAppFab } from "./whatsapp-fab"
