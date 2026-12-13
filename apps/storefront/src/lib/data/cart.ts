"use server"

import type { HttpTypes } from "@medusajs/types"
import { cookies } from "next/headers"
import { sdk } from "../medusa"
import { getRegion } from "./catalog"

const CART_COOKIE = "geb_cart_id"

export type CartLine = {
  id: string
  variantId: string
  handle: string
  title: string
  size: string
  colour: string
  colourHex: string
  quantity: number
  unitPrice: number
  mrp: number
  total: number
  maxQuantity: number
}

export type CartView = {
  id: string
  lines: CartLine[]
  itemCount: number
  subtotal: number
  mrpTotal: number
  discountTotal: number
  total: number
  promoCodes: string[]
}

const CART_FIELDS = [
  "id",
  "items.id",
  "items.quantity",
  "items.unit_price",
  "items.total",
  "items.product_handle",
  "items.product_title",
  "items.variant_id",
  "*items.variant",
  "+items.variant.metadata",
  "+items.variant.inventory_quantity",
  "items.variant_title",
  "item_subtotal",
  "item_total",
  "discount_total",
  "total",
  "*promotions",
].join(",")

function toView(cart: HttpTypes.StoreCart): CartView {
  const lines: CartLine[] = (cart.items ?? []).map((item) => {
    const variant = item.variant
    // Line items snapshot the variant title as "<Size> / <Colour>".
    const [size = "", colour = ""] = (item.variant_title ?? "").split(" / ")
    const vm = (variant?.metadata ?? {}) as Record<string, unknown>
    return {
      id: item.id,
      variantId: item.variant_id ?? "",
      handle: item.product_handle ?? "",
      title: item.product_title ?? "",
      size,
      colour,
      colourHex: typeof vm.colour_hex === "string" ? vm.colour_hex : "#8A8780",
      quantity: item.quantity,
      unitPrice: Number(item.unit_price),
      mrp: Number(vm.mrp ?? item.unit_price),
      total: Number(item.total ?? item.unit_price * item.quantity),
      maxQuantity: Math.max(1, Math.min(10, Number(variant?.inventory_quantity ?? 10))),
    }
  })
  return {
    id: cart.id,
    lines,
    itemCount: lines.reduce((n, l) => n + l.quantity, 0),
    subtotal: Number(cart.item_subtotal ?? 0),
    mrpTotal: lines.reduce((n, l) => n + l.mrp * l.quantity, 0),
    discountTotal: Number(cart.discount_total ?? 0),
    total: Number(cart.item_total ?? cart.total ?? 0),
    promoCodes: (cart.promotions ?? []).map((p) => p.code ?? "").filter(Boolean),
  }
}

async function retrieve(id: string): Promise<HttpTypes.StoreCart | null> {
  try {
    const { cart } = await sdk.store.cart.retrieve(id, { fields: CART_FIELDS })
    return cart.completed_at ? null : cart
  } catch {
    return null
  }
}

async function setCartCookie(id: string) {
  const jar = await cookies()
  jar.set(CART_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 30,
    path: "/",
  })
}

async function getOrCreateCartId(): Promise<string> {
  const jar = await cookies()
  const existing = jar.get(CART_COOKIE)?.value
  if (existing && (await retrieve(existing))) {
    return existing
  }
  const region = await getRegion()
  const { cart } = await sdk.store.cart.create({ region_id: region.id })
  await setCartCookie(cart.id)
  return cart.id
}

export async function getCart(): Promise<CartView | null> {
  const jar = await cookies()
  const id = jar.get(CART_COOKIE)?.value
  if (!id) {
    return null
  }
  const cart = await retrieve(id)
  return cart ? toView(cart) : null
}

export type CartResult = { ok: true; cart: CartView } | { ok: false; error: string; cart: CartView | null }

async function refreshed(id: string): Promise<CartView> {
  const cart = await retrieve(id)
  if (!cart) {
    throw new Error("Cart not found")
  }
  return toView(cart)
}

function errorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  if (/inventory|stock|quantity/i.test(message)) {
    return "That size just sold out. Try another one?"
  }
  return "Something went sideways. Please try again."
}

export async function addToCart(variantId: string, quantity = 1): Promise<CartResult> {
  try {
    const id = await getOrCreateCartId()
    await sdk.store.cart.createLineItem(id, { variant_id: variantId, quantity })
    return { ok: true, cart: await refreshed(id) }
  } catch (error) {
    return { ok: false, error: errorMessage(error), cart: await getCart() }
  }
}

export async function updateLine(lineId: string, quantity: number): Promise<CartResult> {
  const id = (await cookies()).get(CART_COOKIE)?.value
  if (!id) {
    return { ok: false, error: "Your bag is empty.", cart: null }
  }
  try {
    if (quantity <= 0) {
      await sdk.store.cart.deleteLineItem(id, lineId)
    } else {
      await sdk.store.cart.updateLineItem(id, lineId, { quantity })
    }
    return { ok: true, cart: await refreshed(id) }
  } catch (error) {
    return { ok: false, error: errorMessage(error), cart: await getCart() }
  }
}

/** Swap the size of a line: remove it and add the new variant with the same quantity. */
export async function changeLineSize(lineId: string, variantId: string, quantity: number): Promise<CartResult> {
  const id = (await cookies()).get(CART_COOKIE)?.value
  if (!id) {
    return { ok: false, error: "Your bag is empty.", cart: null }
  }
  try {
    await sdk.store.cart.createLineItem(id, { variant_id: variantId, quantity })
    await sdk.store.cart.deleteLineItem(id, lineId)
    return { ok: true, cart: await refreshed(id) }
  } catch (error) {
    return { ok: false, error: errorMessage(error), cart: await getCart() }
  }
}

export async function applyPromoCode(code: string): Promise<CartResult> {
  const id = (await cookies()).get(CART_COOKIE)?.value
  const cleaned = code.trim().toUpperCase()
  if (!id || !cleaned) {
    return { ok: false, error: "Add something to your bag first.", cart: null }
  }
  try {
    await sdk.store.cart.update(id, { promo_codes: [cleaned] })
    const cart = await refreshed(id)
    if (!cart.promoCodes.includes(cleaned)) {
      return { ok: false, error: `"${cleaned}" isn't a valid code for this bag.`, cart }
    }
    return { ok: true, cart }
  } catch {
    return { ok: false, error: `"${cleaned}" isn't a valid code for this bag.`, cart: await getCart() }
  }
}
