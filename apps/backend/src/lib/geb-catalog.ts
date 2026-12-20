/**
 * GEB launch catalog: 20 styles, 5 categories, 3 collections.
 *
 * Product-level apparel attributes (fit, fabric, GSM, HSN, design story, wash
 * care) live in product.metadata for Phase 1, and MRP / cost in
 * variant.metadata. They move to a linked `product-details` module once the
 * admin needs to filter and report on them (Phase 3).
 */

export const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "3XL"] as const
export const ONE_SIZE = "One Size"

/** Colour name -> swatch hex, taken from the design system's product-swatch tokens. */
export const COLOURS: Record<string, string> = {
  Black: "#111111",
  Bone: "#D9D1C2",
  Signal: "#FF5A1F",
  Navy: "#22314F",
  Olive: "#5B6340",
  Rust: "#9A3F1E",
  Ash: "#8A8780",
  Brown: "#5C4033",
}

export const CATEGORIES = [
  { name: "Shirts", handle: "shirts" },
  { name: "Oversized Tees", handle: "oversized-tees" },
  { name: "Essentials", handle: "essentials" },
  { name: "Bottomwear", handle: "bottomwear" },
  { name: "Accessories", handle: "accessories" },
] as const

export const COLLECTIONS = [
  { title: "New Drops", handle: "new-drops" },
  { title: "Fastest Selling", handle: "fastest-selling" },
  { title: "Winter Layers", handle: "winter-layers" },
] as const

export type Fit = "Regular" | "Relaxed" | "Oversized"

export type CatalogProduct = {
  handle: string
  title: string
  category: (typeof CATEGORIES)[number]["handle"]
  collections: (typeof COLLECTIONS)[number]["handle"][]
  type: string
  fit: Fit
  fabric: string
  gsm: number
  hsn: string
  price: number
  mrp: number
  cost: number
  colours: string[]
  oneSize?: boolean
  badge?: string
  rating: number
  reviews: number
  tags: string[]
  description: string
  story: string
  /** Sizes with no stock, per colour index 0 (exercise the sold-out + Notify me state). */
  soldOut?: string[]
  /** Sizes with 1–3 units left (exercise the low-stock state). */
  lowStock?: string[]
}

const WASH_TEE =
  "Machine wash cold, inside out. Do not bleach. Tumble dry low. Warm iron on reverse; never on the print."
const WASH_SHIRT =
  "Machine wash cold with like colours. Hang to dry. Warm iron. Do not dry clean."
const WASH_HEAVY =
  "Machine wash cold, inside out. Dry flat in shade. Do not tumble dry. Cool iron."

export const WASH_CARE: Record<string, string> = {
  tee: WASH_TEE,
  shirt: WASH_SHIRT,
  heavy: WASH_HEAVY,
}

export const CATALOG: CatalogProduct[] = [
  // Oversized tees ----------------------------------------------------------
  {
    handle: "signal-boxy-oversized-tee",
    title: "Signal Boxy Oversized Tee",
    category: "oversized-tees",
    collections: ["new-drops", "fastest-selling"],
    type: "tee",
    fit: "Oversized",
    fabric: "100% combed cotton, bio-washed",
    gsm: 240,
    hsn: "6109",
    price: 899,
    mrp: 1499,
    cost: 310,
    colours: ["Black", "Signal", "Bone"],
    badge: "Bestseller",
    rating: 4.6,
    reviews: 1284,
    tags: ["drop-12", "bestseller"],
    description:
      "Dropped shoulders, a boxy body and a neck rib that won't give up after ten washes. The tee you'll reach for first.",
    story:
      "Cut wide on purpose. We shaved the length so it sits right over cargos and doesn't swallow you whole.",
    soldOut: ["XS"],
    lowStock: ["3XL"],
  },
  {
    handle: "loud-silence-graphic-tee",
    title: "Loud Silence Graphic Tee",
    category: "oversized-tees",
    collections: ["new-drops"],
    type: "tee",
    fit: "Oversized",
    fabric: "100% cotton, puff print",
    gsm: 240,
    hsn: "6109",
    price: 999,
    mrp: 1599,
    cost: 340,
    colours: ["Black", "Ash"],
    badge: "New",
    rating: 4.5,
    reviews: 212,
    tags: ["drop-12", "graphic"],
    description:
      "Puff-printed back graphic that you can actually feel. Front stays quiet; the back does the talking.",
    story: "Drawn in a Bandra notebook at 2am, printed in Tiruppur by people who care about registration.",
    lowStock: ["S", "M"],
  },
  {
    handle: "chai-break-oversized-tee",
    title: "Chai Break Oversized Tee",
    category: "oversized-tees",
    collections: ["fastest-selling"],
    type: "tee",
    fit: "Oversized",
    fabric: "100% cotton",
    gsm: 220,
    hsn: "6109",
    price: 799,
    mrp: 1299,
    cost: 280,
    colours: ["Bone", "Olive"],
    rating: 4.4,
    reviews: 864,
    tags: ["graphic"],
    description: "A small chest print and a big back one, for people who take their 4pm chai seriously.",
    story: "Our office kettle has seen things. This tee is our tribute.",
    soldOut: ["3XL"],
  },
  {
    handle: "monsoon-acid-wash-tee",
    title: "Monsoon Acid Wash Tee",
    category: "oversized-tees",
    collections: ["new-drops"],
    type: "tee",
    fit: "Oversized",
    fabric: "100% cotton, acid washed",
    gsm: 260,
    hsn: "6109",
    price: 1199,
    mrp: 1799,
    cost: 420,
    colours: ["Brown", "Ash", "Navy"],
    badge: "Drop 12",
    rating: 4.7,
    reviews: 96,
    tags: ["drop-12"],
    description: "Every piece is washed by hand, so no two come out the same. Yours is a one-off.",
    story: "Inspired by Mumbai walls after the first rain: faded, patchy and better for it.",
  },
  {
    handle: "rust-belt-heavyweight-tee",
    title: "Rust Belt Heavyweight Tee",
    category: "oversized-tees",
    collections: ["winter-layers"],
    type: "tee",
    fit: "Oversized",
    fabric: "100% cotton, heavyweight jersey",
    gsm: 280,
    hsn: "6109",
    price: 1099,
    mrp: 1699,
    cost: 390,
    colours: ["Rust", "Black"],
    rating: 4.6,
    reviews: 341,
    tags: ["heavyweight"],
    description: "280 GSM that holds its shape, with a structured drape and a thick neck rib.",
    story: "Built like a sweatshirt that forgot its sleeves were meant to be long.",
  },
  // Shirts ------------------------------------------------------------------
  {
    handle: "night-shift-cuban-shirt",
    title: "Night Shift Cuban Shirt",
    category: "shirts",
    collections: ["new-drops", "fastest-selling"],
    type: "shirt",
    fit: "Relaxed",
    fabric: "Viscose rayon, fluid drape",
    gsm: 120,
    hsn: "6205",
    price: 1499,
    mrp: 2299,
    cost: 560,
    colours: ["Black", "Navy"],
    badge: "Bestseller",
    rating: 4.5,
    reviews: 712,
    tags: ["resort"],
    description: "Camp collar, boxy cut and a fabric that moves when you do. Wear it open over a tee.",
    story: "Made for long dinners that turn into long drives.",
    lowStock: ["XL"],
  },
  {
    handle: "oxford-everyday-shirt",
    title: "Oxford Everyday Shirt",
    category: "shirts",
    collections: ["fastest-selling"],
    type: "shirt",
    fit: "Regular",
    fabric: "100% cotton oxford",
    gsm: 140,
    hsn: "6205",
    price: 1299,
    mrp: 1999,
    cost: 480,
    colours: ["Bone", "Navy", "Ash"],
    rating: 4.3,
    reviews: 503,
    tags: ["workwear"],
    description: "Button-down collar, a back box pleat and a fit that works in a meeting and after it.",
    story: "The shirt your dad wore, minus the shoulder pads.",
  },
  {
    handle: "linen-blend-overshirt",
    title: "Linen Blend Overshirt",
    category: "shirts",
    collections: ["new-drops"],
    type: "shirt",
    fit: "Relaxed",
    fabric: "55% linen, 45% cotton",
    gsm: 160,
    hsn: "6205",
    price: 1799,
    mrp: 2499,
    cost: 690,
    colours: ["Olive", "Bone"],
    badge: "New",
    rating: 4.6,
    reviews: 58,
    tags: ["linen"],
    description: "Two chest pockets, horn-effect buttons and slubby linen that gets softer every wash.",
    story: "Sourced from a mill in Bhagalpur that has been weaving linen since 1962.",
    soldOut: ["XS", "S"],
  },
  {
    handle: "corduroy-utility-shirt",
    title: "Corduroy Utility Shirt",
    category: "shirts",
    collections: ["winter-layers"],
    type: "shirt",
    fit: "Relaxed",
    fabric: "100% cotton corduroy, 14 wale",
    gsm: 280,
    hsn: "6205",
    price: 1999,
    mrp: 2799,
    cost: 780,
    colours: ["Rust", "Olive"],
    rating: 4.7,
    reviews: 187,
    tags: ["corduroy", "winter"],
    description: "Fine-wale cord, snap flap pockets and enough weight to double as a light jacket.",
    story: "For Delhi in December, and for Bengaluru any evening at all.",
  },
  {
    handle: "striped-poplin-shirt",
    title: "Striped Poplin Shirt",
    category: "shirts",
    collections: [],
    type: "shirt",
    fit: "Regular",
    fabric: "100% cotton poplin",
    gsm: 110,
    hsn: "6205",
    price: 1199,
    mrp: 1899,
    cost: 450,
    colours: ["Navy", "Black"],
    rating: 4.2,
    reviews: 144,
    tags: ["stripes"],
    description: "Crisp poplin in a bold candy stripe, with a curved hem that looks right tucked in or left out.",
    story: "Stripes are the original pattern, and still the best one.",
  },
  // Essentials --------------------------------------------------------------
  {
    handle: "everyday-crew-tee",
    title: "Everyday Crew Tee",
    category: "essentials",
    collections: ["fastest-selling"],
    type: "tee",
    fit: "Regular",
    fabric: "100% Supima cotton",
    gsm: 180,
    hsn: "6109",
    price: 599,
    mrp: 899,
    cost: 190,
    colours: ["Black", "Bone", "Navy", "Ash"],
    badge: "Buy 2 Get 1",
    rating: 4.5,
    reviews: 2210,
    tags: ["basics", "bxgy"],
    description: "The tee that fills your drawer: a clean crew neck in Supima cotton.",
    story: "We tested 14 fabrics to find one that doesn't pill. This is it.",
    lowStock: ["XXL"],
  },
  {
    handle: "relaxed-henley",
    title: "Relaxed Henley",
    category: "essentials",
    collections: [],
    type: "tee",
    fit: "Relaxed",
    fabric: "Cotton waffle knit",
    gsm: 210,
    hsn: "6109",
    price: 899,
    mrp: 1399,
    cost: 320,
    colours: ["Olive", "Bone"],
    rating: 4.4,
    reviews: 318,
    tags: ["basics"],
    description: "A three-button placket on a waffle knit that's warm without being heavy.",
    story: "Henleys are tees with ambition.",
  },
  {
    handle: "heavy-loopback-hoodie",
    title: "Heavy Loopback Hoodie",
    category: "essentials",
    collections: ["winter-layers", "fastest-selling"],
    type: "heavy",
    fit: "Oversized",
    fabric: "100% cotton French terry",
    gsm: 400,
    hsn: "6110",
    price: 2299,
    mrp: 3299,
    cost: 890,
    colours: ["Black", "Ash", "Navy"],
    badge: "Bestseller",
    rating: 4.8,
    reviews: 941,
    tags: ["winter", "heavyweight"],
    description: "400 GSM loopback terry, a double-layer hood and a kangaroo pocket that fits a phone and keys.",
    story: "We built this hoodie for winters that actually feel like winter.",
    soldOut: ["M"],
    lowStock: ["L"],
  },
  {
    handle: "crewneck-sweatshirt",
    title: "Crewneck Sweatshirt",
    category: "essentials",
    collections: ["winter-layers"],
    type: "heavy",
    fit: "Relaxed",
    fabric: "80% cotton, 20% polyester fleece",
    gsm: 320,
    hsn: "6110",
    price: 1699,
    mrp: 2499,
    cost: 640,
    colours: ["Bone", "Rust"],
    rating: 4.5,
    reviews: 267,
    tags: ["winter"],
    description: "Brushed fleece inside, ribbed cuffs and hem, and a raglan sleeve that doesn't pull.",
    story: "Your weekend uniform, sorted.",
  },
  // Bottomwear --------------------------------------------------------------
  {
    handle: "parachute-cargo-pants",
    title: "Parachute Cargo Pants",
    category: "bottomwear",
    collections: ["new-drops", "fastest-selling"],
    type: "shirt",
    fit: "Relaxed",
    fabric: "Nylon-cotton ripstop",
    gsm: 180,
    hsn: "6203",
    price: 1899,
    mrp: 2799,
    cost: 720,
    colours: ["Black", "Olive"],
    badge: "Drop 12",
    rating: 4.6,
    reviews: 488,
    tags: ["drop-12", "cargo"],
    description: "Six pockets, a toggle hem and an elastic waist with a drawcord. Goes with every tee here.",
    story: "Made for the commute, the gig and the walk home after.",
    lowStock: ["M"],
  },
  {
    handle: "straight-fit-denim",
    title: "Straight Fit Denim",
    category: "bottomwear",
    collections: [],
    type: "heavy",
    fit: "Regular",
    fabric: "100% cotton denim, 12 oz",
    gsm: 400,
    hsn: "6203",
    price: 2199,
    mrp: 2999,
    cost: 860,
    colours: ["Navy", "Black"],
    rating: 4.4,
    reviews: 356,
    tags: ["denim"],
    description: "Rigid 12 oz denim with a straight leg and a mid rise. Breaks in to fit you, not the other way round.",
    story: "Woven in Ahmedabad and washed once, so the fading is all yours.",
  },
  {
    handle: "pleated-relaxed-trousers",
    title: "Pleated Relaxed Trousers",
    category: "bottomwear",
    collections: ["new-drops"],
    type: "shirt",
    fit: "Relaxed",
    fabric: "Poly-viscose suiting",
    gsm: 220,
    hsn: "6203",
    price: 1799,
    mrp: 2599,
    cost: 680,
    colours: ["Ash", "Bone"],
    badge: "New",
    rating: 4.5,
    reviews: 74,
    tags: ["tailoring"],
    description: "Double pleats, a wide leg and an extended waistband. Tailoring that doesn't take itself too seriously.",
    story: "Built like suit trousers, cut wide like skate pants.",
  },
  // Accessories ------------------------------------------------------------
  {
    handle: "geb-dad-cap",
    title: "GEB Dad Cap",
    category: "accessories",
    collections: ["fastest-selling"],
    type: "tee",
    fit: "Regular",
    fabric: "Washed cotton twill",
    gsm: 0,
    hsn: "6505",
    price: 699,
    mrp: 999,
    cost: 180,
    colours: ["Black", "Bone", "Signal"],
    oneSize: true,
    rating: 4.6,
    reviews: 621,
    tags: ["cap"],
    description: "Six-panel, unstructured and adjustable with a brass clasp. Embroidered wordmark on the front.",
    story: "For bad hair days, and good ones too.",
  },
  {
    handle: "heavy-canvas-tote",
    title: "Heavy Canvas Tote",
    category: "accessories",
    collections: [],
    type: "heavy",
    fit: "Regular",
    fabric: "16 oz cotton canvas",
    gsm: 0,
    hsn: "4202",
    price: 599,
    mrp: 899,
    cost: 150,
    colours: ["Bone", "Black"],
    oneSize: true,
    rating: 4.7,
    reviews: 233,
    tags: ["bag"],
    description: "Takes a 15-inch laptop, your groceries and the shopping you said you wouldn't do.",
    story: "Say no to plastic bags. Say yes to this one.",
  },
  {
    handle: "ribbed-beanie",
    title: "Ribbed Beanie",
    category: "accessories",
    collections: ["winter-layers"],
    type: "heavy",
    fit: "Regular",
    fabric: "Acrylic-wool blend",
    gsm: 0,
    hsn: "6505",
    price: 499,
    mrp: 799,
    cost: 130,
    colours: ["Rust", "Black", "Olive"],
    oneSize: true,
    rating: 4.5,
    reviews: 128,
    tags: ["winter"],
    description: "A fold-over cuff, a fisherman fit and a woven label.",
    story: "The easiest way to look like you tried.",
  },
]

/** Deterministic stock per SKU so the PDP has sold-out and low-stock states to render. */
export function stockFor(product: CatalogProduct, colourIndex: number, size: string): number {
  if (colourIndex === 0 && product.soldOut?.includes(size)) {
    return 0
  }
  if (product.lowStock?.includes(size)) {
    return 2
  }
  return 40 + ((size.length * 7 + colourIndex * 13 + product.handle.length) % 60)
}

export function skuFor(product: CatalogProduct, colour: string, size: string): string {
  return skuCode(product.handle, colour, size)
}

/**
 * SKU = GEB-<style>-<colour>-<size>, e.g. night-shift-cuban-shirt / Black / M -> GEB-NSCS-BLA-M.
 * Style is the first letter of each handle word, colour its first three letters.
 */
export function skuCode(handle: string, colour: string, size: string): string {
  const style = handle
    .split("-")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .toUpperCase()
  return `GEB-${style}-${colour.replace(/\s+/g, "").slice(0, 3).toUpperCase()}-${size.replace(/\s+/g, "").toUpperCase()}`
}

/** Internal EAN-13 style barcode: 890 (India GS1 prefix) + 9 digits + check digit. */
export function barcodeFor(seed: string): string {
  let hash = 0
  for (const char of seed) {
    hash = (hash * 31 + char.charCodeAt(0)) % 1_000_000_000
  }
  const body = `890${hash.toString().padStart(9, "0")}`
  const sum = body
    .split("")
    .reduce((acc, digit, index) => acc + Number(digit) * (index % 2 === 0 ? 1 : 3), 0)
  return `${body}${(10 - (sum % 10)) % 10}`
}
