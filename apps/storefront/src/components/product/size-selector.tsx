"use client"

import clsx from "clsx"

/** 7-column size grid. Sold-out sizes are struck through and still focusable so "Notify me" can be offered. */
export function SizeSelector({
  sizes,
  stock,
  selected,
  onSelect,
  name = "size",
}: {
  sizes: string[]
  stock: Record<string, number>
  selected: string | null
  onSelect: (size: string) => void
  name?: string
}) {
  return (
    <div role="radiogroup" aria-label="Size" className={clsx("grid gap-2", sizes.length > 1 ? "grid-cols-7" : "grid-cols-3")}>
      {sizes.map((size) => {
        const left = stock[size] ?? 0
        const soldOut = left <= 0
        const isSelected = selected === size
        return (
          <button
            key={size}
            type="button"
            role="radio"
            name={name}
            aria-checked={isSelected}
            aria-label={`${size}${soldOut ? ", sold out" : left <= 3 ? `, only ${left} left` : ""}`}
            onClick={() => onSelect(size)}
            className={clsx(
              "relative h-input rounded-sm text-[13px] font-semibold transition-colors duration-150",
              isSelected && !soldOut && "border-2 border-ink bg-ink text-ground",
              // Spec says subtle (#8A8780) on tile, which is 2.87:1; muted keeps sold-out sizes legible (WCAG AA).
              isSelected && soldOut && "border-2 border-ink bg-tile text-muted line-through",
              !isSelected && soldOut && "border border-line bg-tile text-muted line-through",
              !isSelected && !soldOut && "border border-line bg-surface hover:border-ink"
            )}
          >
            {size === "One Size" ? "One size" : size}
            {!soldOut && left <= 3 && (
              <span aria-hidden="true" className="absolute -top-[6px] right-1 h-[6px] w-[6px] rounded-pill bg-discount-text" />
            )}
          </button>
        )
      })}
    </div>
  )
}

export function ColourSwatches({
  colours,
  selected,
  onSelect,
}: {
  colours: { name: string; hex: string }[]
  selected: string
  onSelect: (name: string) => void
}) {
  return (
    <div role="radiogroup" aria-label="Colour" className="flex flex-wrap gap-2">
      {colours.map((c) => {
        const isSelected = selected === c.name
        return (
          <button
            key={c.name}
            type="button"
            role="radio"
            aria-checked={isSelected}
            aria-label={c.name}
            title={c.name}
            onClick={() => onSelect(c.name)}
            className={clsx(
              "inline-flex h-[44px] w-[44px] items-center justify-center rounded-full p-[3px]",
              isSelected ? "border-2 border-ink" : "border-2 border-transparent"
            )}
          >
            <span className="h-full w-full rounded-full border border-subtle" style={{ background: c.hex }} />
          </button>
        )
      })}
    </div>
  )
}
