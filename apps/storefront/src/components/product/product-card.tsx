"use client"

import Link from "next/link"
import { useState } from "react"
import type { GebProduct } from "@/lib/product"
import { CardPrice, Rating } from "../ui/price"
import { TileBadge } from "../ui/chip"
import { Icon } from "../ui/icon"
import { TeeArt } from "../ui/tee-art"
import { QuickAdd } from "./quick-add"
import { useWishlist } from "./wishlist"

export function ProductCard({ product, priority = false }: { product: GebProduct; priority?: boolean }) {
  const [hover, setHover] = useState(false)
  const [quickAdd, setQuickAdd] = useState(false)
  const { has, toggle } = useWishlist()
  const saved = has(product.handle)
  const lead = product.colours[0]

  return (
    <article className="relative flex flex-col gap-[6px]" data-testid="product-card">
      <div
        className="relative h-[214px] overflow-hidden rounded-sm md:h-[300px]"
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
      >
        <Link href={`/products/${product.handle}`} aria-hidden="true" tabIndex={-1} className="block h-full">
          <TeeArt hex={lead?.hex ?? "#8A8780"} view={hover ? "back" : "front"} className="h-full w-full" />
          {priority && <span className="sr-only">Featured</span>}
        </Link>
        <span className="pointer-events-none absolute left-2 top-2">
          <TileBadge variant="fit">{product.fit}</TileBadge>
        </span>
        <button
          type="button"
          aria-label={saved ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
          aria-pressed={saved}
          onClick={() => toggle(product.handle)}
          className="absolute right-0 top-0 inline-flex h-touch w-touch items-center justify-center"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-pill bg-ground/90">
            <Icon name="heart" size={18} filled={saved} />
          </span>
        </button>
        {product.badge && (
          <span className="pointer-events-none absolute bottom-2 left-2">
            <TileBadge variant="promo">{product.badge}</TileBadge>
          </span>
        )}
        {product.inStock && (
          <button
            type="button"
            onClick={() => setQuickAdd(true)}
            aria-label={`Quick add ${product.title}`}
            className="absolute bottom-0 right-0 inline-flex h-touch w-touch items-center justify-center"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-pill bg-ink text-ground">
              <Icon name="plus" size={16} />
            </span>
          </button>
        )}
      </div>

      <ul className="flex gap-1" aria-label={`${product.colours.length} colours`}>
        {product.colours.map((c) => (
          <li key={c.name} title={c.name} className="h-3 w-3 rounded-pill border border-subtle" style={{ background: c.hex }} />
        ))}
      </ul>
      <p className="text-[12px] text-muted">{product.category?.name}</p>
      <h3 className="text-[14px] font-semibold leading-[1.3]">
        <Link href={`/products/${product.handle}`}>{product.title}</Link>
      </h3>
      <CardPrice price={product.price} mrp={product.mrp} />
      <Rating rating={product.rating} count={product.reviewCount} />
      {!product.inStock && <p className="text-[12px] font-bold text-discount-text">Sold out</p>}

      <QuickAdd product={product} open={quickAdd} onClose={() => setQuickAdd(false)} />
    </article>
  )
}
