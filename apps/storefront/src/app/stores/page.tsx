import type { Metadata } from "next"
import { Placeholder } from "@/components/layout/placeholder"

export const metadata: Metadata = { title: "Stores" }

export default function StoresPage() {
  return <Placeholder eyebrow="Stores" title="Find us IRL" body="Our first store is opening in Indiranagar, Bengaluru. Mumbai and Delhi are next." cta={{ label: "Shop online", href: "/shop" }} />
}
