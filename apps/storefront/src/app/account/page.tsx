import type { Metadata } from "next"
import { Placeholder } from "@/components/layout/placeholder"

export const metadata: Metadata = { title: "Account", robots: { index: false } }

/** Phase 2: phone OTP login (MSG91), email magic link, Google; orders, addresses, wishlist, sizes, wallet. */
export default function AccountPage() {
  return (
    <Placeholder
      eyebrow="Account"
      title="Log in with your phone"
      body="OTP login, order history, saved sizes and store credit arrive in the next release."
      cta={{ label: "Back to shopping", href: "/" }}
    />
  )
}
