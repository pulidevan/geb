import type { Metadata } from "next"
import { Placeholder } from "@/components/layout/placeholder"

export const metadata: Metadata = { title: "Journal" }

export default function JournalPage() {
  return <Placeholder eyebrow="Journal" title="Stories, soon" body="Drop notes, styling guides and the people behind the prints. First post lands with Drop 13." cta={{ label: "Shop the drop", href: "/collections/new-drops" }} />
}
