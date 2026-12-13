import { NextResponse } from "next/server"

/**
 * Membership sign-up from the footer. Phase 4 stores the subscriber (with
 * consent record, DPDP) in the CRM module; until then it only validates.
 */
export async function POST(request: Request) {
  const form = await request.formData()
  const email = String(form.get("email") ?? "")
  const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  return NextResponse.redirect(new URL(ok ? "/?joined=1" : "/?joined=0", request.url), 303)
}
