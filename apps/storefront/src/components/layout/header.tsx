"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useCart } from "../cart/cart-provider"
import { useAiConcierge } from "../concierge/ai-concierge"
import { IconButton } from "../ui/button"
import { Icon } from "../ui/icon"
import { Sheet } from "../ui/sheet"

export type NavItem = { label: string; href: string }

const POPULAR = ["oversized tee", "cargo", "hoodie", "linen shirt"]

export function Header({ nav, compact = false }: { nav: NavItem[]; compact?: boolean }) {
  const { cart, setOpen } = useCart()
  const { openStylist } = useAiConcierge()
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const router = useRouter()
  const count = cart?.itemCount ?? 0

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ground">
      <div className="mx-auto flex h-[52px] max-w-[1280px] items-center justify-between px-1 md:px-4">
        <div className="flex items-center">
          <IconButton aria-label="Open menu" onClick={() => setMenuOpen(true)} className="lg:hidden">
            <Icon name="menu" />
          </IconButton>
          <IconButton aria-label="Search" onClick={() => setSearchOpen(true)}>
            <Icon name="search" />
          </IconButton>
          <nav aria-label="Primary" className="ml-2 hidden gap-5 lg:flex">
            {nav.slice(0, 5).map((item) => (
              <Link key={item.href} href={item.href} className="text-[14px] font-semibold hover:underline">
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <Link
          href="/"
          className={`display absolute left-1/2 -translate-x-1/2 leading-none tracking-normal ${compact ? "text-[26px]" : "text-[30px]"}`}
          aria-label="GEB home"
        >
          GEB
        </Link>

        <div className="flex items-center">
          <button
            type="button"
            data-testid="open-ai-stylist"
            aria-label="Open GEB AI Stylist"
            onClick={() => openStylist()}
            className="mr-1 hidden lg:inline-flex h-9 items-center gap-1.5 rounded-pill border border-line bg-surface px-3 text-[12px] font-bold hover:border-ink"
          >
            <Icon name="sparkle" size={15} />
            <span className="hidden sm:inline">AI Stylist</span>

          </button>
          <IconButton aria-label="Account" onClick={() => router.push("/account")}>
            <Icon name="account" />
          </IconButton>
          <IconButton aria-label={`Bag, ${count} ${count === 1 ? "item" : "items"}`} onClick={() => setOpen(true)}>
            <Icon name="cart" />
            {count > 0 && (
              <span className="absolute right-[5px] top-[5px] inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-pill bg-signal px-1 text-[11px] font-bold text-ink">
                {count}
              </span>
            )}
          </IconButton>
        </div>
      </div>

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Menu" side="left">
        <nav aria-label="Mobile">
          <ul className="divide-y divide-line">
            {nav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="display flex h-[56px] items-center justify-between text-[22px]"
                >
                  {item.label}
                  <Icon name="arrow-right" size={18} />
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-8 space-y-1 text-[14px]">
            <button
              type="button"
              className="flex h-touch items-center gap-3"
              onClick={() => {
                setMenuOpen(false)
                openStylist()
              }}
            >
              <Icon name="sparkle" /> AI Stylist
            </button>
            <Link href="/track" onClick={() => setMenuOpen(false)} className="flex h-touch items-center gap-3">
              <Icon name="truck" size={18} /> Track order
            </Link>
            <Link href="/pages/returns" onClick={() => setMenuOpen(false)} className="flex h-touch items-center gap-3">
              <Icon name="exchange" size={18} /> Returns and exchanges
            </Link>
            <Link href="/pages/contact" onClick={() => setMenuOpen(false)} className="flex h-touch items-center gap-3">
              <Icon name="chat" size={18} /> Help
            </Link>
          </div>
        </nav>
      </Sheet>

      <Sheet open={searchOpen} onClose={() => setSearchOpen(false)} title="Search" side="bottom">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            const q = new FormData(e.currentTarget).get("q")?.toString().trim()
            if (q) {
              setSearchOpen(false)
              router.push(`/search?q=${encodeURIComponent(q)}`)
            }
          }}
        >
          <label htmlFor="site-search" className="sr-only">
            Search GEB
          </label>
          <div className="flex gap-2">
            <input
              id="site-search"
              name="q"
              type="search"
              data-autofocus
              placeholder="Search tees, shirts, cargos…"
              className="h-input min-w-0 flex-1 rounded-sm border border-line bg-surface px-3 text-[15px]"
            />
            <button type="submit" className="h-input rounded-sm bg-ink px-4 font-bold text-ground">
              Go
            </button>
          </div>
        </form>
        <p className="label mt-6 text-muted">Popular right now</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {POPULAR.map((term) => (
            <li key={term}>
              <Link
                href={`/search?q=${encodeURIComponent(term)}`}
                onClick={() => setSearchOpen(false)}
                className="inline-flex h-touch items-center rounded-pill border border-line bg-surface px-4 text-[14px] font-semibold"
              >
                {term}
              </Link>
            </li>
          ))}
        </ul>
      </Sheet>
    </header>
  )
}
