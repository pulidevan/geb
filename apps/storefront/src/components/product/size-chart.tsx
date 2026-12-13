"use client"

import clsx from "clsx"
import { useState } from "react"
import { Sheet } from "../ui/sheet"

/**
 * Garment measurements in inches by fit. Phase 3 moves these into reusable
 * size-chart templates linked to categories in the admin.
 */
const BASE: Record<string, { chest: number; length: number; sleeve: number; shoulder: number }> = {
  Regular: { chest: 38, length: 26.5, sleeve: 7.5, shoulder: 16.5 },
  Relaxed: { chest: 40, length: 27, sleeve: 8, shoulder: 17.5 },
  Oversized: { chest: 42, length: 27.5, sleeve: 9, shoulder: 21 },
}
const STEP = { chest: 2, length: 0.75, sleeve: 0.5, shoulder: 1 }

export function SizeChart({ fit, sizes, open, onClose, modelInfo }: { fit: string; sizes: string[]; open: boolean; onClose: () => void; modelInfo: string | null }) {
  const [unit, setUnit] = useState<"in" | "cm">("in")
  const base = BASE[fit] ?? BASE.Regular
  const fmt = (inches: number) => (unit === "in" ? inches.toFixed(1).replace(/\.0$/, "") : Math.round(inches * 2.54).toString())

  return (
    <Sheet open={open} onClose={onClose} title="Size chart">
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <p className="text-[13px] text-muted">{fit} fit · garment measurements</p>
          <div role="radiogroup" aria-label="Units" className="inline-flex rounded-pill border border-line bg-surface p-1">
            {(["in", "cm"] as const).map((u) => (
              <button
                key={u}
                type="button"
                role="radio"
                aria-checked={unit === u}
                onClick={() => setUnit(u)}
                className={clsx("h-9 min-w-[52px] rounded-pill px-3 text-[13px] font-bold", unit === u && "bg-ink text-ground")}
              >
                {u}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto rounded-md border border-line-panel bg-surface">
          <table className="w-full border-separate border-spacing-0 text-[14px]">
            <caption className="sr-only">Measurements in {unit === "in" ? "inches" : "centimetres"}</caption>
            <thead>
              <tr className="bg-table-head text-left text-[12px] font-semibold text-muted">
                {["Size", "Chest", "Length", "Sleeve", "Shoulder"].map((h) => (
                  <th key={h} scope="col" className={clsx("border-b border-line-panel px-3 py-[10px]", h !== "Size" && "text-right")}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sizes.map((size, i) => (
                <tr key={size}>
                  <th scope="row" className="border-b border-line-soft p-3 text-left font-semibold">
                    {size}
                  </th>
                  {(["chest", "length", "sleeve", "shoulder"] as const).map((k) => (
                    <td key={k} className="border-b border-line-soft p-3 text-right tabular-nums">
                      {fmt(base[k] + STEP[k] * i)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {modelInfo && <p className="text-[13px]">{modelInfo}.</p>}
        <div className="space-y-2 rounded-lg bg-surface p-4">
          <p className="label">How to measure</p>
          <ul className="list-disc space-y-1 pl-5 text-[13px] text-ink-soft">
            <li>Chest: lay a tee you love flat and measure armpit to armpit, then double it.</li>
            <li>Length: from the highest point of the shoulder down to the hem.</li>
            <li>Between sizes? Size down for {fit === "Oversized" ? "a less dramatic oversized look" : "a closer fit"}, up for room.</li>
          </ul>
        </div>
      </div>
    </Sheet>
  )
}
