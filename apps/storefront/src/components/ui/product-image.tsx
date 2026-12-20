"use client"

import { useEffect, useState } from "react"
import type { GebProduct } from "@/lib/product"

const previews = new Set([
  "signal-boxy-oversized-tee",
  "loud-silence-graphic-tee",
  "chai-break-oversized-tee",
  "monsoon-acid-wash-tee",
  "rust-belt-heavyweight-tee",
  "night-shift-cuban-shirt",
  "oxford-everyday-shirt",
  "linen-blend-overshirt",
  "corduroy-utility-shirt",
  "striped-poplin-shirt",
  "everyday-crew-tee",
  "relaxed-henley",
  "heavy-loopback-hoodie",
  "crewneck-sweatshirt",
  "parachute-cargo-pants",
  "straight-fit-denim",
  "pleated-relaxed-trousers",
  "geb-dad-cap",
  "heavy-canvas-tote",
  "ribbed-beanie",
])
const views = ["Front", "Back", "Detail", "On model"]

/**
 * Colour-specific AI lookbook sets (`handle -> colour -> ordered gallery URLs & labels`).
 * Monsoon Acid Wash Tee leads with the street-editorial model shot in Brown and Ash.
 */
const COLOUR_LOOKS: Record<
  string,
  Record<string, { urls: string[]; labels: string[] }>
> = {
  "monsoon-acid-wash-tee": {
    Brown: {
      urls: [
        "/looks/monsoon-acid-wash-tee-brown-0.webp",
        "/looks/monsoon-acid-wash-tee-brown-1.webp",
        "/looks/monsoon-acid-wash-tee-brown-2.webp",
        "/looks/monsoon-acid-wash-tee-brown-3.webp",
      ],
      labels: ["On model", "Front", "Back", "Detail"],
    },
    Ash: {
      urls: [
        "/looks/monsoon-acid-wash-tee-ash-0.webp",
        "/looks/monsoon-acid-wash-tee-0.webp",
        "/looks/monsoon-acid-wash-tee-1.webp",
        "/looks/monsoon-acid-wash-tee-2.webp",
      ],
      labels: ["On model", "Front", "Back", "Detail"],
    },
  },
  "night-shift-cuban-shirt": {
    Black: {
      urls: [
        "/looks/night-shift-cuban-shirt-black-0.webp",
        "/looks/night-shift-cuban-shirt-0.webp",
        "/looks/night-shift-cuban-shirt-1.webp",
        "/looks/night-shift-cuban-shirt-2.webp",
      ],
      labels: ["On model", "Front", "Back", "Detail"],
    },
    Navy: {
      urls: [
        "/looks/night-shift-cuban-shirt-0.webp",
        "/looks/night-shift-cuban-shirt-1.webp",
        "/looks/night-shift-cuban-shirt-2.webp",
        "/looks/night-shift-cuban-shirt-3.webp",
      ],
      labels: ["Front", "Back", "Detail", "On model"],
    },
  },
}

function resolveColourLook(slug: string, colour?: string | null) {
  const byColour = COLOUR_LOOKS[slug]
  if (!byColour) {
    return null
  }
  if (colour && byColour[colour]) {
    return byColour[colour]
  }
  return byColour.Brown ?? Object.values(byColour)[0] ?? null
}

function photos(product?: GebProduct) {
  return [
    ...new Set(
      [product?.thumbnail, ...(product?.images ?? [])].filter(
        (url): url is string => !!url
      )
    ),
  ]
}

type ImageProps = {
  product?: GebProduct
  handle?: string | null
  colour?: string | null
  index?: number
  priority?: boolean
  className: string
  caption?: boolean
}

export function ProductImage({
  product,
  handle,
  colour,
  index = 0,
  priority,
  className,
  caption = true,
}: ImageProps) {
  const [failed, setFailed] = useState("")
  const urls = photos(product)
  const slug = product?.handle ?? handle ?? ""
  const activeColour = colour ?? product?.colours[0]?.name ?? null
  const colourLook = !urls.length ? resolveColourLook(slug, activeColour) : null
  const preview = !urls.length && (Boolean(colourLook) || previews.has(slug))
  const src = colourLook
    ? (colourLook.urls[index] ?? colourLook.urls[0])
    : preview
      ? `/looks/${slug}-${index}.webp`
      : (urls[index] ?? urls[0])
  const viewLabel = colourLook
    ? (colourLook.labels[index] ?? "Look")
    : (views[index] ?? "Look")
  const title = product?.title ?? slug.replaceAll("-", " ")

  return (
    <span className={`relative block overflow-hidden bg-tile ${className}`}>
      {src && src !== failed ? (
        <img
          src={src}
          loading={priority ? "eager" : "lazy"}
          alt={
            preview
              ? `${title}${activeColour ? ` (${activeColour})` : ""}, ${viewLabel}, AI preview`
              : `${title}, image ${index + 1}`
          }
          className="h-full w-full object-cover"
          onError={() => setFailed(src)}
        />
      ) : (
        <span className="grid h-full place-items-center text-center text-xs">
          No photo
        </span>
      )}
      {preview && caption && (
        <span className="absolute bottom-1 left-1 rounded-sm bg-black/70 px-1.5 py-0.5 text-[10px] text-white">
          AI preview
        </span>
      )}
    </span>
  )
}

export function ProductGallery({
  product,
  colour,
}: {
  product: GebProduct
  colour?: string | null
}) {
  const [index, setIndex] = useState(0)
  const [start, setStart] = useState<number>()
  const urls = photos(product)
  const activeColour = colour ?? product.colours[0]?.name ?? null
  const colourLook = !urls.length
    ? resolveColourLook(product.handle, activeColour)
    : null
  const labels = urls.length
    ? urls.map((_, i) => `Photo ${i + 1}`)
    : colourLook
      ? colourLook.labels
      : previews.has(product.handle)
        ? views
        : []

  useEffect(() => {
    setIndex(0)
  }, [activeColour])

  return (
    <section aria-label="Product images" className="min-w-0 self-start">
      <div
        onTouchStart={(event) => setStart(event.touches[0].clientX)}
        onTouchEnd={(event) => {
          if (start === undefined || labels.length < 2) return
          const dx = start - event.changedTouches[0].clientX
          if (Math.abs(dx) > 50)
            setIndex((index + Math.sign(dx) + labels.length) % labels.length)
        }}
      >
        <ProductImage
          product={product}
          colour={activeColour}
          index={index}
          priority
          className="aspect-square md:rounded-sm"
        />
      </div>
      {labels.length > 1 && (
        <div className="flex gap-2 overflow-auto px-4 pt-3 md:px-0">
          {labels.map((label, i) => (
            <button
              key={`${activeColour ?? "default"}-${label}`}
              type="button"
              aria-pressed={index === i}
              onClick={() => setIndex(i)}
              className="shrink-0 rounded-sm border border-line p-1 text-xs font-semibold aria-pressed:border-ink"
            >
              <ProductImage
                product={product}
                colour={activeColour}
                index={i}
                caption={false}
                className="mb-1 size-14 md:size-20"
              />
              {label}
            </button>
          ))}
        </div>
      )}
      {!urls.length && labels.length > 0 && (
        <p className="px-4 pt-2 text-xs text-muted md:px-0">
          {colourLook
            ? `Showing ${activeColour} colourway AI lookbook. Actual hand-wash pattern varies slightly per garment.`
            : "AI previews show one colour. Actual details and fit may vary."}
        </p>
      )}
    </section>
  )
}
