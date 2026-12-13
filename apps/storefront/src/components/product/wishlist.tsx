"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"

/**
 * Wishlist kept in localStorage for guests. Phase 2 syncs it to the customer
 * record on login (and powers back-in-stock / price-drop alerts).
 */
const KEY = "geb_wishlist"

type WishlistValue = { handles: string[]; has: (h: string) => boolean; toggle: (h: string) => void }
const WishlistContext = createContext<WishlistValue | null>(null)

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [handles, setHandles] = useState<string[]>([])

  useEffect(() => {
    try {
      setHandles(JSON.parse(localStorage.getItem(KEY) ?? "[]"))
    } catch {
      setHandles([])
    }
  }, [])

  const toggle = useCallback((handle: string) => {
    setHandles((prev) => {
      const next = prev.includes(handle) ? prev.filter((h) => h !== handle) : [...prev, handle]
      localStorage.setItem(KEY, JSON.stringify(next))
      return next
    })
  }, [])

  const value = useMemo(() => ({ handles, has: (h: string) => handles.includes(h), toggle }), [handles, toggle])
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
}

export function useWishlist() {
  const ctx = useContext(WishlistContext)
  if (!ctx) {
    throw new Error("useWishlist must be used inside <WishlistProvider>")
  }
  return ctx
}
