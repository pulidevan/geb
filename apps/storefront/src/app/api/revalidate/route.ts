import { timingSafeEqual } from "node:crypto"
import { revalidatePath } from "next/cache"
import { NextResponse } from "next/server"

/**
 * Publish hook: the backend calls this after a product changes (or when an
 * admin presses "Publish to store") so cached pages are rebuilt now instead
 * of after the 5-minute revalidate window. Guarded by REVALIDATE_SECRET.
 */
export async function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET ?? ""
  const given = request.headers.get("x-revalidate-secret") ?? ""
  const ok =
    secret.length > 0 &&
    given.length === secret.length &&
    timingSafeEqual(Buffer.from(given), Buffer.from(secret))
  if (!ok) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }

  const body = (await request.json().catch(() => ({}))) as { handles?: unknown }
  const handles = Array.isArray(body.handles)
    ? body.handles.filter((h): h is string => typeof h === "string" && /^[a-z0-9-]+$/.test(h))
    : []

  for (const handle of handles) {
    revalidatePath(`/products/${handle}`)
  }
  // Listings (home, shop, categories, collections, search) show the same products.
  revalidatePath("/", "layout")

  return NextResponse.json({ revalidated: true, handles, at: new Date().toISOString() })
}
