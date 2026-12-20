import type { Logger } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"

/**
 * Tells the storefront to rebuild its cached pages now (POST /api/revalidate),
 * so admin edits show up immediately instead of after the 5-minute window.
 */
export async function publishToStorefront(handles: string[] = []) {
  const base = process.env.STOREFRONT_URL?.trim().replace(/\/+$/, "")
  const secret = process.env.REVALIDATE_SECRET?.trim()
  if (!base || !secret) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Publishing needs STOREFRONT_URL and REVALIDATE_SECRET on the backend."
    )
  }
  const res = await fetch(`${base}/api/revalidate`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-revalidate-secret": secret },
    body: JSON.stringify({ handles }),
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Storefront refresh failed (${res.status}).`
    )
  }
  return (await res.json()) as { revalidated: boolean; handles: string[]; at: string }
}

let timer: NodeJS.Timeout | undefined

/** Batches bursts of product events (a bulk SKU save emits one per variant) into one refresh. */
export function schedulePublish(logger: Logger) {
  if (!process.env.REVALIDATE_SECRET) {
    return
  }
  clearTimeout(timer)
  timer = setTimeout(() => {
    publishToStorefront().catch((e) =>
      logger.warn(`Storefront auto-refresh failed: ${(e as Error).message}`)
    )
  }, 1500)
}
