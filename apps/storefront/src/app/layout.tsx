import type { Metadata, Viewport } from "next"
import { Archivo_Black, Inter } from "next/font/google"
import { CartDrawer } from "@/components/cart/cart-drawer"
import { CartProvider } from "@/components/cart/cart-provider"
import { AiConciergeProvider } from "@/components/concierge/ai-concierge"
import { Footer, WhatsAppFab } from "@/components/layout/footer"
import { Header, type NavItem } from "@/components/layout/header"
import { PromoTicker } from "@/components/layout/promo-ticker"
import { WishlistProvider } from "@/components/product/wishlist"
import { getPolicies, listCategories } from "@/lib/data/catalog"
import { SITE_URL } from "@/lib/medusa"
import "./globals.css"

// "optional" avoids a late swap repaint of the headline (the LCP element) on slow connections; cached on later visits.
const archivo = Archivo_Black({ weight: "400", subsets: ["latin"], variable: "--font-archivo", display: "optional" })
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" })

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "GEB | Streetwear made in India", template: "%s | GEB" },
  description: "Oversized tees, shirts, cargos and essentials. Free shipping on ₹999+, UPI and COD, 7-day exchanges.",
  openGraph: { type: "website", siteName: "GEB", locale: "en_IN" },
  alternates: { canonical: "/" },
}

export const viewport: Viewport = {
  themeColor: "#111111",
  width: "device-width",
  initialScale: 1,
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [policies, categories] = await Promise.all([getPolicies(), listCategories()])
  const nav: NavItem[] = [
    { label: "New Drops", href: "/collections/new-drops" },
    { label: "Shop All", href: "/shop" },
    ...categories.map((c) => ({ label: c.title, href: `/categories/${c.handle}` })),
  ]

  const organization = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "GEB",
    url: SITE_URL,
    logo: `${SITE_URL}/icon.svg`,
    sameAs: ["https://instagram.com/geb"],
  }

  return (
    <html lang="en-IN" className={`${archivo.variable} ${inter.variable}`}>
      <body className="min-h-dvh">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-pill focus:bg-ink focus:px-4 focus:py-3 focus:text-ground">
          Skip to content
        </a>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organization) }} />
        <CartProvider freeShippingThreshold={policies.free_shipping_threshold}>
          <WishlistProvider>
            <AiConciergeProvider>
              <PromoTicker />
              <Header nav={nav} />
              <main id="main">{children}</main>
              <Footer />
              <WhatsAppFab />
              <CartDrawer />
            </AiConciergeProvider>
          </WishlistProvider>
        </CartProvider>
      </body>
    </html>
  )
}
