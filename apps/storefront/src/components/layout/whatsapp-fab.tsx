"use client"

import { usePathname } from "next/navigation"
import { WHATSAPP_NUMBER } from "@/lib/medusa"
import { WhatsAppGlyph } from "../ui/icon"

/** Floating WhatsApp button (the only element with a shadow). Hidden on product pages, which have an inline link and a sticky buy bar. */
export function WhatsAppFab() {
  const pathname = usePathname()
  if (pathname.startsWith("/products/") || pathname.startsWith("/checkout")) {
    return null
  }
  return (
    <a
      href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Hi GEB, I have a question about a bulk or international order.")}`}
      aria-label="Chat with GEB on WhatsApp"
      className="fixed bottom-5 right-4 z-30 inline-flex h-[56px] w-[56px] items-center justify-center rounded-pill bg-success text-white shadow-fab"
      target="_blank"
      rel="noopener"
    >
      <WhatsAppGlyph />
    </a>
  )
}
