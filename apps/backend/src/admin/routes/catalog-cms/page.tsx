import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  Badge,
  Button,
  Container,
  Drawer,
  Heading,
  Input,
  Label,
  Select,
  Switch,
  Table,
  Text,
  Textarea,
  Toaster,
  toast,
} from "@medusajs/ui"
import { PublishButton } from "../../components/publish-button"
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react"

type Sku = {
  variant_id: string
  sku: string
  barcode: string | null
  colour: string
  size: string
  price: number
  mrp: number
  cost: number
  stock: number
  reserved: number
}

type CmsProduct = {
  id: string
  title: string
  handle: string
  status: string
  category: string | null
  thumbnail: string | null
  colours: { name: string; hex: string }[]
  sizes: string[]
  skus: Sku[]
}

type CmsData = {
  products: CmsProduct[]
  categories: { name: string; handle: string }[]
  colours: Record<string, string>
  sizes: string[]
}

type Edit = Partial<Pick<Sku, "price" | "mrp" | "cost" | "stock">>
type Field = keyof Edit

const LOW_STOCK = 5
const FIELDS: Field[] = ["price", "mrp", "cost", "stock"]

/** Mirrors skuCode() in src/lib/geb-catalog.ts, for live previews only; the server builds the real SKU. */
const skuCode = (handle: string, colour: string, size: string) =>
  `GEB-${handle
    .split("-")
    .filter(Boolean)
    .map((p) => p[0])
    .join("")
    .toUpperCase()}-${colour.replace(/\s+/g, "").slice(0, 3).toUpperCase()}-${size
    .replace(/\s+/g, "")
    .toUpperCase()}`

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")

async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method: body ? "POST" : "GET",
    credentials: "include",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(json.message ?? `Request failed (${res.status})`)
  }
  return json as T
}

const csvCell = (v: unknown) => {
  const s = String(v ?? "")
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function downloadCsv(products: CmsProduct[]) {
  const header = ["SKU", "Product", "Handle", "Category", "Colour", "Size", "Price", "MRP", "Cost", "Stock", "Reserved", "Barcode", "Status"]
  const rows = products.flatMap((p) =>
    p.skus.map((s) => [s.sku, p.title, p.handle, p.category, s.colour, s.size, s.price, s.mrp, s.cost, s.stock, s.reserved, s.barcode, p.status])
  )
  const csv = [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\n")
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }))
  const a = document.createElement("a")
  a.href = url
  a.download = `geb-skus-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

// --- Page ----------------------------------------------------------------------

const CatalogCmsPage = () => {
  const [data, setData] = useState<CmsData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState("all")
  const [lowOnly, setLowOnly] = useState(false)
  const [open, setOpen] = useState<Set<string>>(new Set())
  const [edits, setEdits] = useState<Record<string, Edit>>({})
  const [saving, setSaving] = useState(false)
  const [creating, setCreating] = useState(false)

  const load = useCallback(async () => {
    try {
      setData(await api<CmsData>("/admin/geb-cms"))
      setError(null)
    } catch (e) {
      setError((e as Error).message)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const products = useMemo(() => {
    if (!data) return []
    const q = search.trim().toLowerCase()
    return data.products
      .filter((p) => category === "all" || p.category === category)
      .map((p) => {
        const titleHit = !q || p.title.toLowerCase().includes(q) || p.handle.includes(q)
        const skus = p.skus.filter(
          (s) =>
            (titleHit || s.sku.toLowerCase().includes(q) || s.colour.toLowerCase().includes(q)) &&
            (!lowOnly || s.stock - s.reserved <= LOW_STOCK)
        )
        return { ...p, skus }
      })
      .filter((p) => p.skus.length > 0)
  }, [data, search, category, lowOnly])

  const totals = useMemo(() => {
    const all = data?.products ?? []
    const skus = all.flatMap((p) => p.skus)
    return {
      products: all.length,
      skus: skus.length,
      units: skus.reduce((n, s) => n + s.stock, 0),
      low: skus.filter((s) => s.stock - s.reserved <= LOW_STOCK).length,
    }
  }, [data])

  const dirty = Object.keys(edits).length
  const filtering = search.trim() !== "" || lowOnly

  const setField = (sku: Sku, field: Field, raw: string) => {
    const value = raw === "" ? NaN : Math.round(Number(raw))
    setEdits((prev) => {
      const next = { ...prev, [sku.variant_id]: { ...prev[sku.variant_id], [field]: value } }
      const edit = next[sku.variant_id]
      if (FIELDS.every((f) => edit[f] === undefined || edit[f] === sku[f])) {
        delete next[sku.variant_id]
      }
      return next
    })
  }

  const save = async () => {
    const updates = Object.entries(edits).map(([variant_id, e]) => ({ variant_id, ...e }))
    const bad = updates.find((u) =>
      FIELDS.some((f) => u[f] !== undefined && (!Number.isFinite(u[f]) || (u[f] as number) < 0))
    )
    if (bad) {
      toast.error("Fix the empty or negative values before saving.")
      return
    }
    if (updates.some((u) => u.price === 0)) {
      toast.error("Price can't be ₹0.")
      return
    }
    setSaving(true)
    try {
      await api("/admin/geb-cms/skus", { updates })
      setEdits({})
      await load()
      toast.success(`Saved ${updates.length} SKU${updates.length === 1 ? "" : "s"}`)
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })

  return (
    <div className="flex flex-col gap-y-3">
      <Toaster />
      <Container className="flex flex-col gap-y-4 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Heading level="h1">Catalog CMS</Heading>
            <Text size="small" className="text-ui-fg-subtle">
              Every product, colour and size as its own SKU:{" "}
              <code className="font-mono">GEB-STYLE-COLOUR-SIZE</code>
            </Text>
          </div>
          <div className="flex gap-2">
            <PublishButton />
            <Button size="small" variant="secondary" disabled={!data} onClick={() => data && downloadCsv(data.products)}>
              Export CSV
            </Button>
            <Button size="small" onClick={() => setCreating(true)} disabled={!data}>
              + Add product
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ["Products", totals.products],
            ["SKUs", totals.skus],
            ["Units in stock", totals.units.toLocaleString("en-IN")],
            [`SKUs at ≤${LOW_STOCK} available`, totals.low],
          ].map(([label, value]) => (
            <div key={label} className="rounded-lg border border-ui-border-base p-3">
              <Text size="xsmall" className="text-ui-fg-subtle">{label}</Text>
              <Text size="xlarge" weight="plus">{value}</Text>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="w-72">
            <Input
              type="search"
              size="small"
              placeholder="Search product, SKU or colour"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="w-48">
            <Select size="small" value={category} onValueChange={setCategory}>
              <Select.Trigger>
                <Select.Value placeholder="Category" />
              </Select.Trigger>
              <Select.Content>
                <Select.Item value="all">All categories</Select.Item>
                {data?.categories.map((c) => (
                  <Select.Item key={c.handle} value={c.name}>{c.name}</Select.Item>
                ))}
              </Select.Content>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <Switch id="low" checked={lowOnly} onCheckedChange={setLowOnly} />
            <Label htmlFor="low" size="small">Low stock only</Label>
          </div>
        </div>
        {error && <Text className="text-ui-fg-error">{error}</Text>}
      </Container>

      {!data && !error && (
        <Container className="p-6"><Text>Loading catalog…</Text></Container>
      )}

      {data && products.length === 0 && (
        <Container className="p-6"><Text className="text-ui-fg-subtle">No SKUs match these filters.</Text></Container>
      )}

      {products.map((p) => {
        const expanded = open.has(p.id) || filtering
        const full = data!.products.find((x) => x.id === p.id)!
        return (
          <Container key={p.id} className="p-0">
            <button
              type="button"
              onClick={() => toggle(p.id)}
              className="flex w-full items-center gap-3 px-6 py-4 text-left"
            >
              <span className="w-3 text-ui-fg-muted">{expanded ? "▾" : "▸"}</span>
              {p.thumbnail ? (
                <img src={p.thumbnail} alt="" className="size-10 rounded object-cover" />
              ) : (
                <div className="size-10 rounded bg-ui-bg-component" />
              )}
              <div className="min-w-0 flex-1">
                <Text weight="plus" className="truncate">{p.title}</Text>
                <Text size="xsmall" className="text-ui-fg-subtle">
                  {p.handle} · {p.category ?? "No category"} · {full.colours.length} colour
                  {full.colours.length === 1 ? "" : "s"} × {full.sizes.length} size
                  {full.sizes.length === 1 ? "" : "s"} = {full.skus.length} SKUs
                </Text>
              </div>
              <div className="hidden gap-1 md:flex">
                {full.colours.map((c) => (
                  <span key={c.name} title={c.name} className="size-4 rounded-full border border-ui-border-base" style={{ background: c.hex }} />
                ))}
              </div>
              <Badge size="2xsmall" color={p.status === "published" ? "green" : "grey"}>{p.status}</Badge>
            </button>

            {expanded && (
              <div className="border-t border-ui-border-base">
                <Table>
                  <Table.Header>
                    <Table.Row>
                      <Table.HeaderCell>SKU</Table.HeaderCell>
                      <Table.HeaderCell>Colour</Table.HeaderCell>
                      <Table.HeaderCell>Size</Table.HeaderCell>
                      <Table.HeaderCell>Price ₹</Table.HeaderCell>
                      <Table.HeaderCell>MRP ₹</Table.HeaderCell>
                      <Table.HeaderCell>Cost ₹</Table.HeaderCell>
                      <Table.HeaderCell>Stock</Table.HeaderCell>
                      <Table.HeaderCell>Available</Table.HeaderCell>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    {p.skus.map((s) => {
                      const edit = edits[s.variant_id] ?? {}
                      const value = (f: Field) => (edit[f] !== undefined ? edit[f] : s[f])
                      const available = (value("stock") as number) - s.reserved
                      const hex = full.colours.find((c) => c.name === s.colour)?.hex
                      return (
                        <Table.Row key={s.variant_id} className={edits[s.variant_id] ? "bg-ui-bg-highlight" : undefined}>
                          <Table.Cell>
                            <code className="font-mono text-xs">{s.sku}</code>
                          </Table.Cell>
                          <Table.Cell>
                            <span className="flex items-center gap-2">
                              <span className="size-3 rounded-full border border-ui-border-base" style={{ background: hex }} />
                              {s.colour}
                            </span>
                          </Table.Cell>
                          <Table.Cell>{s.size}</Table.Cell>
                          {FIELDS.map((f) => (
                            <Table.Cell key={f}>
                              <Input
                                size="small"
                                type="number"
                                min={0}
                                aria-label={`${s.sku} ${f}`}
                                className="w-24"
                                value={Number.isFinite(value(f)) ? String(value(f)) : ""}
                                onChange={(e) => setField(s, f, e.target.value)}
                              />
                            </Table.Cell>
                          ))}
                          <Table.Cell>
                            <Badge size="2xsmall" color={available <= 0 ? "red" : available <= LOW_STOCK ? "orange" : "green"}>
                              {available}
                            </Badge>
                          </Table.Cell>
                        </Table.Row>
                      )
                    })}
                  </Table.Body>
                </Table>
                <AddVariantsForm product={full} data={data!} onDone={load} />
              </div>
            )}
          </Container>
        )
      })}

      {dirty > 0 && (
        <div className="sticky bottom-4 z-10 flex justify-center">
          <div className="flex items-center gap-3 rounded-lg border border-ui-border-base bg-ui-bg-base px-4 py-3 shadow-elevation-flyout">
            <Text size="small">{dirty} SKU{dirty === 1 ? "" : "s"} changed</Text>
            <Button size="small" variant="secondary" onClick={() => setEdits({})} disabled={saving}>Discard</Button>
            <Button size="small" onClick={save} isLoading={saving}>Save changes</Button>
          </div>
        </div>
      )}

      {data && (
        <CreateProductDrawer
          open={creating}
          onOpenChange={setCreating}
          data={data}
          onCreated={async (title, count) => {
            setCreating(false)
            await load()
            toast.success(`Created ${title} with ${count} SKUs`)
          }}
        />
      )}
    </div>
  )
}

// --- Add colours / sizes -----------------------------------------------------------

function parseColourList(raw: string, palette: Record<string, string>) {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((entry) => {
      const [name, hex] = entry.split(/\s*:\s*/)
      const cleanName = name.replace(/\b\w/g, (c) => c.toUpperCase())
      return { name: cleanName, hex: hex || palette[cleanName] }
    })
}

const parseList = (raw: string) =>
  raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)

function AddVariantsForm({
  product,
  data,
  onDone,
}: {
  product: CmsProduct
  data: CmsData
  onDone: () => Promise<void>
}) {
  const [colours, setColours] = useState("")
  const [sizes, setSizes] = useState("")
  const [stock, setStock] = useState("0")
  const [busy, setBusy] = useState(false)

  const newColours = parseColourList(colours, data.colours).filter(
    (c) => !product.colours.some((e) => e.name.toLowerCase() === c.name.toLowerCase())
  )
  const newSizes = parseList(sizes)
    .map((s) => s.toUpperCase().replace("ONE SIZE", "One Size"))
    .filter((s) => !product.sizes.includes(s))
  const allColours = [...product.colours.map((c) => c.name), ...newColours.map((c) => c.name)]
  const allSizes = [...product.sizes, ...newSizes]
  const have = new Set(product.skus.map((s) => `${s.colour}|${s.size}`))
  const preview = allColours.flatMap((c) =>
    allSizes.filter((s) => !have.has(`${c}|${s}`)).map((s) => skuCode(product.handle, c, s))
  )

  const submit = async () => {
    setBusy(true)
    try {
      const res = await api<{ created: string[] }>(`/admin/geb-cms/products/${product.id}/variants`, {
        colours: newColours,
        sizes: newSizes,
        stock: Number(stock) || 0,
      })
      toast.success(`Added ${res.created.length} SKUs to ${product.title}`)
      setColours("")
      setSizes("")
      await onDone()
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-3 border-t border-ui-border-base px-6 py-4">
      <Text size="small" weight="plus">Add colour or size</Text>
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-64">
          <Label size="xsmall">New colours (comma separated, optional :#hex)</Label>
          <Input size="small" placeholder="Olive, Sand:#C2B280" value={colours} onChange={(e) => setColours(e.target.value)} />
        </div>
        <div className="w-48">
          <Label size="xsmall">New sizes</Label>
          <Input size="small" placeholder="XXL, 3XL" value={sizes} onChange={(e) => setSizes(e.target.value)} />
        </div>
        <div className="w-28">
          <Label size="xsmall">Opening stock</Label>
          <Input size="small" type="number" min={0} value={stock} onChange={(e) => setStock(e.target.value)} />
        </div>
        <Button size="small" variant="secondary" disabled={!preview.length} isLoading={busy} onClick={submit}>
          Create {preview.length || ""} SKU{preview.length === 1 ? "" : "s"}
        </Button>
      </div>
      {preview.length > 0 && (
        <Text size="xsmall" className="font-mono text-ui-fg-subtle">
          {preview.join("  ")}
        </Text>
      )}
      <Text size="xsmall" className="text-ui-fg-muted">
        New SKUs copy this product's current price, MRP and cost. Edit them in the table after creating.
      </Text>
    </div>
  )
}

// --- Create product --------------------------------------------------------------

const EMPTY = {
  title: "",
  handle: "",
  category_handle: "",
  description: "",
  fit: "Regular",
  fabric: "",
  gsm: "",
  hsn: "6109",
  type: "tee",
  price: "",
  mrp: "",
  cost: "",
  colours: "Black",
  sizes: [] as string[],
  stock: "20",
  badge: "",
  story: "",
  publish: false,
}

function CreateProductDrawer({
  open,
  onOpenChange,
  data,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  data: CmsData
  onCreated: (title: string, skus: number) => Promise<void>
}) {
  const [form, setForm] = useState({ ...EMPTY, sizes: ["S", "M", "L", "XL"] })
  const [handleTouched, setHandleTouched] = useState(false)
  const [busy, setBusy] = useState(false)

  const set = <K extends keyof typeof EMPTY>(key: K, value: (typeof EMPTY)[K]) =>
    setForm((f) => ({
      ...f,
      [key]: value,
      ...(key === "title" && !handleTouched ? { handle: slugify(String(value)) } : {}),
    }))

  const colours = parseColourList(form.colours, data.colours)
  const sizes = data.sizes.filter((s) => form.sizes.includes(s))
  const preview = form.handle
    ? colours.flatMap((c) => sizes.map((s) => skuCode(form.handle, c.name, s)))
    : []

  const submit = async () => {
    setBusy(true)
    try {
      const res = await api<{ skus: string[] }>("/admin/geb-cms/products", {
        title: form.title,
        handle: form.handle,
        category_handle: form.category_handle,
        description: form.description,
        fit: form.fit,
        fabric: form.fabric,
        gsm: form.gsm ? Number(form.gsm) : undefined,
        hsn: form.hsn,
        type: form.type,
        price: Number(form.price),
        mrp: Number(form.mrp),
        cost: form.cost ? Number(form.cost) : undefined,
        colours,
        sizes,
        stock: Number(form.stock) || 0,
        badge: form.badge || undefined,
        story: form.story || undefined,
        publish: form.publish,
      })
      setForm({ ...EMPTY, sizes: ["S", "M", "L", "XL"] })
      setHandleTouched(false)
      await onCreated(form.title, res.skus.length)
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const field = (label: string, node: ReactNode, hint?: string) => (
    <div className="flex flex-col gap-1">
      <Label size="small" weight="plus">{label}</Label>
      {node}
      {hint && <Text size="xsmall" className="text-ui-fg-muted">{hint}</Text>}
    </div>
  )

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <Drawer.Content>
        <Drawer.Header>
          <Drawer.Title>Add product</Drawer.Title>
        </Drawer.Header>
        <Drawer.Body className="flex flex-col gap-4 overflow-y-auto">
          {field("Title", <Input value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Smoke Acid Wash Tee" />)}
          {field(
            "Handle",
            <Input
              value={form.handle}
              onChange={(e) => {
                setHandleTouched(true)
                set("handle", slugify(e.target.value))
              }}
            />,
            "URL /products/<handle>. Its initials become the SKU style code."
          )}
          <div className="grid grid-cols-2 gap-3">
            {field(
              "Category",
              <Select value={form.category_handle} onValueChange={(v) => set("category_handle", v)}>
                <Select.Trigger><Select.Value placeholder="Choose" /></Select.Trigger>
                <Select.Content>
                  {data.categories.map((c) => (
                    <Select.Item key={c.handle} value={c.handle}>{c.name}</Select.Item>
                  ))}
                </Select.Content>
              </Select>
            )}
            {field(
              "Fit",
              <Select value={form.fit} onValueChange={(v) => set("fit", v)}>
                <Select.Trigger><Select.Value /></Select.Trigger>
                <Select.Content>
                  {["Regular", "Relaxed", "Oversized"].map((f) => (
                    <Select.Item key={f} value={f}>{f}</Select.Item>
                  ))}
                </Select.Content>
              </Select>
            )}
          </div>
          {field("Description", <Textarea value={form.description} onChange={(e) => set("description", e.target.value)} />)}
          <div className="grid grid-cols-3 gap-3">
            {field("Fabric", <Input value={form.fabric} onChange={(e) => set("fabric", e.target.value)} placeholder="100% cotton" />)}
            {field("GSM", <Input type="number" value={form.gsm} onChange={(e) => set("gsm", e.target.value)} />)}
            {field("HSN", <Input value={form.hsn} onChange={(e) => set("hsn", e.target.value)} />)}
          </div>
          {field(
            "Wash care",
            <Select value={form.type} onValueChange={(v) => set("type", v)}>
              <Select.Trigger><Select.Value /></Select.Trigger>
              <Select.Content>
                <Select.Item value="tee">Tee</Select.Item>
                <Select.Item value="shirt">Shirt</Select.Item>
                <Select.Item value="heavy">Heavy (hoodie, denim, canvas)</Select.Item>
              </Select.Content>
            </Select>
          )}
          <div className="grid grid-cols-3 gap-3">
            {field("Price ₹", <Input type="number" value={form.price} onChange={(e) => set("price", e.target.value)} />)}
            {field("MRP ₹", <Input type="number" value={form.mrp} onChange={(e) => set("mrp", e.target.value)} />)}
            {field("Cost ₹", <Input type="number" value={form.cost} onChange={(e) => set("cost", e.target.value)} />)}
          </div>
          {field(
            "Colours",
            <Input value={form.colours} onChange={(e) => set("colours", e.target.value)} placeholder="Black, Ash, Sand:#C2B280" />,
            `Known swatches: ${Object.keys(data.colours).join(", ")}. Others need :#hex.`
          )}
          {field(
            "Sizes",
            <div className="flex flex-wrap gap-2">
              {data.sizes.map((s) => {
                const on = form.sizes.includes(s)
                return (
                  <Button
                    key={s}
                    size="small"
                    type="button"
                    variant={on ? "primary" : "secondary"}
                    onClick={() => set("sizes", on ? form.sizes.filter((x) => x !== s) : [...form.sizes, s])}
                  >
                    {s}
                  </Button>
                )
              })}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            {field("Opening stock per SKU", <Input type="number" value={form.stock} onChange={(e) => set("stock", e.target.value)} />)}
            {field("Badge", <Input value={form.badge} onChange={(e) => set("badge", e.target.value)} placeholder="New" />)}
          </div>
          {field("Design story", <Input value={form.story} onChange={(e) => set("story", e.target.value)} />)}
          <div className="flex items-center gap-2">
            <Switch id="publish" checked={form.publish} onCheckedChange={(v) => set("publish", v)} />
            <Label htmlFor="publish" size="small">Publish to the store now (otherwise saved as draft)</Label>
          </div>
          <div className="rounded-lg border border-ui-border-base p-3">
            <Text size="small" weight="plus">{preview.length} SKUs will be created</Text>
            <Text size="xsmall" className="mt-1 font-mono text-ui-fg-subtle">
              {preview.join("  ") || "Fill in the handle, colours and sizes to preview SKUs."}
            </Text>
          </div>
        </Drawer.Body>
        <Drawer.Footer>
          <Drawer.Close asChild>
            <Button variant="secondary">Cancel</Button>
          </Drawer.Close>
          <Button
            isLoading={busy}
            disabled={!form.title || !form.handle || !form.category_handle || !form.price || !form.mrp || !preview.length}
            onClick={submit}
          >
            Create product
          </Button>
        </Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  )
}

export const config = defineRouteConfig({
  label: "Catalog CMS",
})

export default CatalogCmsPage
