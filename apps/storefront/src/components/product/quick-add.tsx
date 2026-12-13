"use client"

import { useState } from "react"
import { stockForColour, variantFor, type GebProduct } from "@/lib/product"
import { useCart } from "../cart/cart-provider"
import { Button } from "../ui/button"
import { Notice } from "../ui/chip"
import { CardPrice } from "../ui/price"
import { Sheet } from "../ui/sheet"
import { ColourSwatches, SizeSelector } from "./size-selector"

/** Quick add from a product card: colour + size in a bottom sheet. */
export function QuickAdd({ product, open, onClose }: { product: GebProduct; open: boolean; onClose: () => void }) {
  const { add, pending, error } = useCart()
  const [colour, setColour] = useState(product.colours[0]?.name ?? "")
  const [size, setSize] = useState<string | null>(product.sizes.length === 1 ? product.sizes[0] : null)
  const stock = stockForColour(product, colour)
  const variant = size ? variantFor(product, colour, size) : undefined
  const soldOut = size ? (stock[size] ?? 0) <= 0 : false

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Pick your size"
      footer={
        <Button
          className="w-full"
          disabled={!variant || soldOut || pending}
          onClick={async () => {
            if (variant && (await add(variant.id))) {
              onClose()
            }
          }}
        >
          {pending ? "Adding…" : !size ? "Select a size" : soldOut ? "Sold out" : "Add to bag"}
        </Button>
      }
    >
      <div className="space-y-5">
        <div>
          <p className="text-[14px] font-semibold">{product.title}</p>
          <CardPrice price={product.price} mrp={product.mrp} />
        </div>
        <div className="space-y-2">
          <p className="label">
            Colour: <span className="font-semibold normal-case tracking-normal">{colour}</span>
          </p>
          <ColourSwatches colours={product.colours} selected={colour} onSelect={setColour} />
        </div>
        <div className="space-y-2">
          <p className="label">Size</p>
          <SizeSelector sizes={product.sizes} stock={stock} selected={size} onSelect={setSize} name={`qa-${product.handle}`} />
        </div>
        {error && <Notice variant="warning">{error}</Notice>}
      </div>
    </Sheet>
  )
}
