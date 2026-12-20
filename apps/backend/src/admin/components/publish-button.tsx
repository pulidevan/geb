import { Button, toast } from "@medusajs/ui"
import { useState } from "react"

/** Rebuilds the storefront's cached pages now, so admin edits go live immediately. */
export function PublishButton({ productId }: { productId?: string }) {
  const [busy, setBusy] = useState(false)

  const publish = async () => {
    setBusy(true)
    try {
      const res = await fetch("/admin/geb-cms/publish", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(productId ? { product_ids: [productId] } : {}),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(json.message ?? `Publish failed (${res.status})`)
      }
      toast.success("Published: the store now shows your latest changes.")
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button size="small" variant="secondary" isLoading={busy} onClick={publish}>
      Publish to store
    </Button>
  )
}
