"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useTransition, type ReactNode } from "react"
import {
  addToCart,
  applyPromoCode,
  changeLineSize,
  getCart,
  updateLine,
  type CartResult,
  type CartView,
} from "@/lib/data/cart"

type CartContextValue = {
  cart: CartView | null
  open: boolean
  pending: boolean
  error: string | null
  freeShippingThreshold: number
  setOpen: (open: boolean) => void
  add: (variantId: string, quantity?: number, openDrawer?: boolean) => Promise<boolean>
  update: (lineId: string, quantity: number) => Promise<void>
  changeSize: (lineId: string, variantId: string, quantity: number) => Promise<void>
  applyCode: (code: string) => Promise<boolean>
  refresh: () => Promise<void>
  clearError: () => void
}

const CartContext = createContext<CartContextValue | null>(null)

export function CartProvider({ freeShippingThreshold, children }: { freeShippingThreshold: number; children: ReactNode }) {
  // Loaded after hydration so pages stay statically cacheable (the cart lives in an httpOnly cookie).
  const [cart, setCart] = useState<CartView | null>(null)
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  useEffect(() => {
    getCart().then(setCart).catch(() => setCart(null))
  }, [])

  const run = useCallback(
    (action: () => Promise<CartResult>) =>
      new Promise<boolean>((resolve) => {
        startTransition(async () => {
          const result = await action()
          if (result.cart) {
            setCart(result.cart)
          }
          setError(result.ok ? null : result.error)
          resolve(result.ok)
        })
      }),
    []
  )

  const value = useMemo<CartContextValue>(
    () => ({
      cart,
      open,
      pending,
      error,
      freeShippingThreshold,
      setOpen,
      add: async (variantId, quantity = 1, openDrawer = true) => {
        const ok = await run(() => addToCart(variantId, quantity))
        if (ok && openDrawer) {
          setOpen(true)
        }
        return ok
      },
      update: async (lineId, quantity) => {
        await run(() => updateLine(lineId, quantity))
      },
      changeSize: async (lineId, variantId, quantity) => {
        await run(() => changeLineSize(lineId, variantId, quantity))
      },
      applyCode: (code) => run(() => applyPromoCode(code)),
      refresh: async () => {
        const next = await getCart().catch(() => null)
        setCart(next)
      },
      clearError: () => setError(null),
    }),
    [cart, open, pending, error, freeShippingThreshold, run]
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) {
    throw new Error("useCart must be used inside <CartProvider>")
  }
  return ctx
}
