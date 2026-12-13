"use client"

import clsx from "clsx"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useState, useTransition } from "react"
import { PRICE_BANDS, SORTS, type Filters } from "@/lib/filters"
import { Button } from "../ui/button"
import { Icon } from "../ui/icon"
import { Sheet } from "../ui/sheet"

type Facets = {
  sizes: string[]
  colours: { name: string; hex: string }[]
  fits: string[]
  categories: { handle: string; name: string }[]
}

type Key = "size" | "colour" | "fit" | "price" | "category"

export function FilterBar({ filters, facets, count, activeCount }: { filters: Filters; facets: Facets; count: number; activeCount: number }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [open, setOpen] = useState(false)
  const [sortOpen, setSortOpen] = useState(false)
  const [pending, startTransition] = useTransition()

  function push(next: URLSearchParams) {
    next.delete("page")
    startTransition(() => router.push(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }))
  }

  function toggle(key: Key, value: string) {
    const next = new URLSearchParams(params)
    const current = (next.get(key) ?? "").split(",").filter(Boolean)
    const updated = current.includes(value) ? current.filter((v) => v !== value) : [...current, value]
    if (updated.length) {
      next.set(key, updated.join(","))
    } else {
      next.delete(key)
    }
    push(next)
  }

  function setParam(key: string, value: string | null) {
    const next = new URLSearchParams(params)
    if (value) {
      next.set(key, value)
    } else {
      next.delete(key)
    }
    push(next)
  }

  const chips: { key: Key | "instock"; value: string; label: string }[] = [
    ...filters.size.map((v) => ({ key: "size" as const, value: v, label: `Size ${v}` })),
    ...filters.colour.map((v) => ({ key: "colour" as const, value: v, label: v })),
    ...filters.fit.map((v) => ({ key: "fit" as const, value: v, label: v })),
    ...filters.price.map((v) => ({ key: "price" as const, value: v, label: PRICE_BANDS.find((b) => b.key === v)?.label ?? v })),
    ...filters.category.map((v) => ({ key: "category" as const, value: v, label: facets.categories.find((c) => c.handle === v)?.name ?? v })),
    ...(filters.inStock ? [{ key: "instock" as const, value: "1", label: "In stock" }] : []),
  ]

  const pill = (active: boolean) =>
    clsx(
      "inline-flex h-touch shrink-0 items-center gap-2 rounded-pill px-4 text-[14px] font-semibold",
      active ? "bg-ink text-ground" : "border border-line bg-surface"
    )

  return (
    <div className="sticky top-[52px] z-20 border-b border-line bg-ground" aria-busy={pending}>
      <div className="gutter flex items-center justify-between gap-2 py-2">
        <p className="text-[13px] text-muted" aria-live="polite">
          {count} {count === 1 ? "style" : "styles"}
        </p>
        <div className="flex gap-2">
          <button type="button" className={pill(activeCount > 0)} onClick={() => setOpen(true)}>
            <Icon name="filter" size={18} /> Filter{activeCount ? ` (${activeCount})` : ""}
          </button>
          <button type="button" className={pill(false)} onClick={() => setSortOpen(true)}>
            Sort
          </button>
        </div>
      </div>
      {chips.length > 0 && (
        <ul className="gutter no-scrollbar flex gap-2 overflow-x-auto pb-2" aria-label="Active filters">
          {chips.map((c) => (
            <li key={`${c.key}-${c.value}`}>
              <button
                type="button"
                onClick={() => (c.key === "instock" ? setParam("instock", null) : toggle(c.key, c.value))}
                className="inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-pill bg-tile px-3 text-[12px] font-bold"
                aria-label={`Remove filter ${c.label}`}
              >
                {c.label} <Icon name="close" size={14} />
              </button>
            </li>
          ))}
          <li>
            <button type="button" onClick={() => push(new URLSearchParams(filters.sort !== "featured" ? { sort: filters.sort } : {}))} className="h-9 whitespace-nowrap px-2 text-[12px] font-bold underline">
              Clear all
            </button>
          </li>
        </ul>
      )}

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Filter"
        footer={
          <Button className="w-full" onClick={() => setOpen(false)}>
            Show {count} {count === 1 ? "style" : "styles"}
          </Button>
        }
      >
        <div className="space-y-7">
          <Group title="Size">
            <div className="grid grid-cols-4 gap-2">
              {facets.sizes.map((s) => (
                <button key={s} type="button" aria-pressed={filters.size.includes(s)} onClick={() => toggle("size", s)} className={clsx("h-input rounded-sm text-[13px] font-semibold", filters.size.includes(s) ? "border-2 border-ink bg-ink text-ground" : "border border-line bg-surface")}>
                  {s}
                </button>
              ))}
            </div>
          </Group>
          <Group title="Colour">
            <div className="flex flex-wrap gap-2">
              {facets.colours.map((c) => (
                <button key={c.name} type="button" aria-pressed={filters.colour.includes(c.name)} onClick={() => toggle("colour", c.name)} className={pill(filters.colour.includes(c.name))}>
                  <span className="h-4 w-4 rounded-full border border-subtle" style={{ background: c.hex }} aria-hidden="true" /> {c.name}
                </button>
              ))}
            </div>
          </Group>
          <Group title="Fit">
            <div className="flex flex-wrap gap-2">
              {facets.fits.map((fit) => (
                <button key={fit} type="button" aria-pressed={filters.fit.includes(fit)} onClick={() => toggle("fit", fit)} className={pill(filters.fit.includes(fit))}>
                  {fit}
                </button>
              ))}
            </div>
          </Group>
          <Group title="Price">
            <div className="flex flex-wrap gap-2">
              {PRICE_BANDS.map((b) => (
                <button key={b.key} type="button" aria-pressed={filters.price.includes(b.key)} onClick={() => toggle("price", b.key)} className={pill(filters.price.includes(b.key))}>
                  {b.label}
                </button>
              ))}
            </div>
          </Group>
          {facets.categories.length > 1 && (
            <Group title="Category">
              <div className="flex flex-wrap gap-2">
                {facets.categories.map((c) => (
                  <button key={c.handle} type="button" aria-pressed={filters.category.includes(c.handle)} onClick={() => toggle("category", c.handle)} className={pill(filters.category.includes(c.handle))}>
                    {c.name}
                  </button>
                ))}
              </div>
            </Group>
          )}
          <label className="flex h-touch items-center justify-between">
            <span className="label">In stock only</span>
            <button
              type="button"
              role="switch"
              aria-checked={filters.inStock}
              onClick={() => setParam("instock", filters.inStock ? null : "1")}
              className={clsx("relative h-[28px] w-[46px] rounded-pill transition-colors duration-150", filters.inStock ? "bg-success" : "bg-subtle")}
            >
              <span className={clsx("absolute top-[3px] h-[22px] w-[22px] rounded-full bg-white transition-[left] duration-150", filters.inStock ? "left-[21px]" : "left-[3px]")} />
              <span className="sr-only">In stock only</span>
            </button>
          </label>
        </div>
      </Sheet>

      <Sheet open={sortOpen} onClose={() => setSortOpen(false)} title="Sort by">
        <div role="radiogroup" aria-label="Sort by" className="space-y-2">
          {SORTS.map((s) => (
            <button
              key={s.key}
              type="button"
              role="radio"
              aria-checked={filters.sort === s.key}
              onClick={() => {
                setParam("sort", s.key === "featured" ? null : s.key)
                setSortOpen(false)
              }}
              className={clsx("flex min-h-[58px] w-full items-center justify-between rounded-md px-4 text-left text-[15px] font-semibold", filters.sort === s.key ? "border-2 border-ink bg-ground" : "border border-line bg-surface")}
            >
              {s.label}
              {filters.sort === s.key && <Icon name="check" size={18} />}
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  )
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-3">
      <legend className="label mb-3">{title}</legend>
      {children}
    </fieldset>
  )
}
