"use client"

import { AnimatePresence, motion } from "framer-motion"
import { useEffect, useId, useRef, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { Icon } from "./icon"

const EASE = [0.2, 0, 0, 1] as const

/**
 * Modal panel: a bottom sheet on mobile (14px top corners) or a side drawer.
 * Traps focus, closes on Escape and scrim click, restores focus on close.
 */
export function Sheet({
  open,
  onClose,
  title,
  side = "bottom",
  children,
  footer,
}: {
  open: boolean
  onClose: () => void
  title: string
  side?: "bottom" | "right" | "left"
  children: ReactNode
  footer?: ReactNode
}) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const restoreRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) {
      return
    }
    restoreRef.current = document.activeElement as HTMLElement
    document.body.style.overflow = "hidden"
    const focusTimer = window.setTimeout(() => {
      panelRef.current?.querySelector<HTMLElement>("[data-autofocus], button, a, input")?.focus()
    }, 50)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose()
      }
      if (e.key === "Tab" && panelRef.current) {
        const focusable = panelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'
        )
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last?.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first?.focus()
        }
      }
    }
    document.addEventListener("keydown", onKey)
    return () => {
      window.clearTimeout(focusTimer)
      document.body.style.overflow = ""
      document.removeEventListener("keydown", onKey)
      restoreRef.current?.focus?.()
    }
  }, [open, onClose])

  if (typeof document === "undefined") {
    return null
  }

  const panelMotion =
    side === "bottom"
      ? { initial: { y: "100%" }, animate: { y: 0 }, exit: { y: "100%" } }
      : side === "right"
        ? { initial: { x: "100%" }, animate: { x: 0 }, exit: { x: "100%" } }
        : { initial: { x: "-100%" }, animate: { x: 0 }, exit: { x: "-100%" } }

  const panelClass =
    side === "bottom"
      ? "inset-x-0 bottom-0 max-h-[88dvh] rounded-t-sheet"
      : side === "right"
        ? "inset-y-0 right-0 w-full max-w-[420px]"
        : "inset-y-0 left-0 w-[88%] max-w-[360px]"

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50">
          <motion.div
            className="absolute inset-0 bg-overlay"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE }}
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className={`absolute flex flex-col bg-ground ${panelClass}`}
            {...panelMotion}
            transition={{ duration: 0.25, ease: EASE }}
          >
            <div className="flex items-center justify-between border-b border-line py-2 pl-4 pr-2">
              <h2 id={titleId} className="display text-[20px]">
                {title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="inline-flex h-touch w-touch items-center justify-center rounded-pill hover:bg-tile"
              >
                <Icon name="close" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-6 pt-5">{children}</div>
            {footer && <div className="border-t border-line bg-ground px-4 pb-5 pt-3">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  )
}
