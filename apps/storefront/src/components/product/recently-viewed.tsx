"use client"

import { useEffect, useState } from "react"
import type { GebProduct } from "@/lib/product"
import { ProductCard } from "./product-card"

const KEY = "geb_recent"

/** Recently viewed, from localStorage. Also the seed for browse-abandonment once accounts land. */
export function RecentlyViewed({ current, all }: { current: string; all: GebProduct[] }) {
  const [handles, setHandles] = useState<string[]>([])

  useEffect(() => {
    let previous: string[] = []
    try {
      previous = JSON.parse(localStorage.getItem(KEY) ?? "[]")
    } catch {
      previous = []
    }
    setHandles(previous.filter((h) => h !== current))
    localStorage.setItem(KEY, JSON.stringify([current, ...previous.filter((h) => h !== current)].slice(0, 12)))
  }, [current])

  const items = handles.map((h) => all.find((p) => p.handle === h)).filter((p): p is GebProduct => !!p)
  if (!items.length) {
    return null
  }
  return (
    <section className="mx-auto max-w-[1280px] pt-section" aria-labelledby="recent-heading">
      <h2 id="recent-heading" className="display gutter mb-4 text-[24px]">
        Recently viewed
      </h2>
      <ul className="no-scrollbar flex gap-3 overflow-x-auto px-4">
        {items.slice(0, 8).map((p) => (
          <li key={p.id} className="w-[44%] shrink-0 md:w-[23%]">
            <ProductCard product={p} />
          </li>
        ))}
      </ul>
    </section>
  )
}
