import type { MedusaContainer } from "@medusajs/framework"
import {
  ContainerRegistrationKeys,
  MedusaError,
  ProductStatus,
} from "@medusajs/framework/utils"
import {
  createInventoryLevelsWorkflow,
  createProductsWorkflow,
  createProductVariantsWorkflow,
  setProductProductOptionsWorkflow,
  updateInventoryLevelsWorkflow,
  updateProductsWorkflow,
  updateProductVariantsWorkflow,
} from "@medusajs/medusa/core-flows"
import { COLOURS, ONE_SIZE, SIZES, WASH_CARE, barcodeFor, skuCode } from "./geb-catalog"

/**
 * Catalog CMS: every product with every SKU (product x colour x size), plus
 * the writes the admin "Catalog CMS" page makes. SKUs follow skuCode().
 */

export const SIZE_ORDER = [...SIZES, ONE_SIZE] as string[]

export type CmsSku = {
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

export type CmsProduct = {
  id: string
  title: string
  handle: string
  status: string
  category: string | null
  thumbnail: string | null
  colours: { name: string; hex: string }[]
  sizes: string[]
  skus: CmsSku[]
}

type Query = { graph: (args: any) => Promise<{ data: any[] }> }

const num = (v: unknown, fallback = 0) => {
  const n = typeof v === "number" ? v : Number(v)
  return Number.isFinite(n) ? n : fallback
}

const optionValue = (variant: any, title: string): string =>
  (variant.options ?? []).find((o: any) => o?.option?.title === title)?.value ?? ""

const bySize = (a: string, b: string) => {
  const ia = SIZE_ORDER.indexOf(a)
  const ib = SIZE_ORDER.indexOf(b)
  return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b)
}

function parseColours(raw: unknown): { name: string; hex: string }[] {
  return String(raw ?? "")
    .split(",")
    .filter(Boolean)
    .map((pair) => {
      const [name, hex] = pair.split(":")
      return { name, hex: hex || COLOURS[name] || "#8A8780" }
    })
}

const serialiseColours = (colours: { name: string; hex: string }[]) =>
  colours.map((c) => `${c.name}:${c.hex}`).join(",")

async function warehouseId(query: Query): Promise<string> {
  const { data } = await query.graph({ entity: "stock_location", fields: ["id"] })
  if (!data[0]) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "No stock location exists.")
  }
  return String(data[0].id)
}

const PRODUCT_FIELDS = [
  "id",
  "title",
  "handle",
  "status",
  "thumbnail",
  "metadata",
  "categories.name",
  "options.id",
  "options.title",
  "options.values.value",
  "variants.id",
  "variants.sku",
  "variants.barcode",
  "variants.metadata",
  "variants.options.value",
  "variants.options.option.title",
  "variants.prices.amount",
  "variants.prices.currency_code",
  "variants.inventory_items.inventory_item_id",
  "variants.inventory_items.inventory.location_levels.location_id",
  "variants.inventory_items.inventory.location_levels.stocked_quantity",
  "variants.inventory_items.inventory.location_levels.reserved_quantity",
]

function toCmsProduct(p: any, locationId: string): CmsProduct {
  const meta = (p.metadata ?? {}) as Record<string, unknown>
  const skus: CmsSku[] = (p.variants ?? []).map((v: any) => {
    const vm = (v.metadata ?? {}) as Record<string, unknown>
    const inr = (v.prices ?? []).find((pr: any) => pr?.currency_code === "inr")
    const level = (v.inventory_items ?? [])
      .flatMap((link: any) => link?.inventory?.location_levels ?? [])
      .find((l: any) => l?.location_id === locationId)
    const price = num(inr?.amount)
    return {
      variant_id: String(v.id),
      sku: String(v.sku ?? ""),
      barcode: v.barcode ?? null,
      colour: optionValue(v, "Colour"),
      size: optionValue(v, "Size"),
      price,
      mrp: num(vm.mrp, num(meta.mrp, price)),
      cost: num(vm.cost),
      stock: num(level?.stocked_quantity),
      reserved: num(level?.reserved_quantity),
    }
  })

  const colourMeta = parseColours(meta.colours)
  const colourNames = [...new Set(skus.map((s) => s.colour).filter(Boolean))]
  const colours = [
    ...colourMeta.filter((c) => colourNames.includes(c.name)),
    ...colourNames
      .filter((name) => !colourMeta.some((c) => c.name === name))
      .map((name) => ({ name, hex: COLOURS[name] ?? "#8A8780" })),
  ]
  const order = colours.map((c) => c.name)
  skus.sort(
    (a, b) => order.indexOf(a.colour) - order.indexOf(b.colour) || bySize(a.size, b.size)
  )

  return {
    id: String(p.id),
    title: String(p.title ?? ""),
    handle: String(p.handle ?? ""),
    status: String(p.status ?? ""),
    category: p.categories?.[0]?.name ?? null,
    thumbnail: p.thumbnail ?? null,
    colours,
    sizes: [...new Set(skus.map((s) => s.size).filter(Boolean))].sort(bySize),
    skus,
  }
}

export async function listCatalog(container: MedusaContainer): Promise<CmsProduct[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as Query
  const locationId = await warehouseId(query)
  const { data } = await query.graph({ entity: "product", fields: PRODUCT_FIELDS })
  return data
    .map((p) => toCmsProduct(p, locationId))
    .sort((a, b) => a.title.localeCompare(b.title))
}

async function loadProduct(query: Query, productId: string) {
  const { data } = await query.graph({
    entity: "product",
    fields: PRODUCT_FIELDS,
    filters: { id: productId },
  })
  if (!data[0]) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, `Product ${productId} not found.`)
  }
  return data[0]
}

async function assertSkusFree(query: Query, skus: string[]) {
  if (!skus.length) return
  const { data } = await query.graph({
    entity: "product_variant",
    fields: ["sku", "product.title"],
    filters: { sku: skus },
  })
  if (data.length) {
    const taken = data.map((v) => `${v.sku} (${v.product?.title ?? "another product"})`)
    throw new MedusaError(
      MedusaError.Types.DUPLICATE_ERROR,
      `These SKUs already exist: ${taken.join(", ")}. Change the product handle or colour name so the SKU code is unique.`
    )
  }
}

async function stockVariants(
  container: MedusaContainer,
  query: Query,
  variantIds: string[],
  stock: number
) {
  if (!variantIds.length) return
  const locationId = await warehouseId(query)
  const { data } = await query.graph({
    entity: "product_variant",
    fields: [
      "id",
      "inventory_items.inventory_item_id",
      "inventory_items.inventory.location_levels.location_id",
    ],
    filters: { id: variantIds },
  })
  const levels = data.flatMap((v) =>
    (v.inventory_items ?? [])
      .filter(
        (link: any) =>
          link?.inventory_item_id &&
          !link.inventory?.location_levels?.some((l: any) => l?.location_id === locationId)
      )
      .map((link: any) => ({
        location_id: locationId,
        inventory_item_id: String(link.inventory_item_id),
        stocked_quantity: stock,
      }))
  )
  if (levels.length) {
    await createInventoryLevelsWorkflow(container).run({ input: { inventory_levels: levels } })
  }
}

// --- Edit SKUs ---------------------------------------------------------------

export type SkuUpdate = {
  variant_id: string
  price?: number
  mrp?: number
  cost?: number
  stock?: number
}

export async function updateSkus(container: MedusaContainer, updates: SkuUpdate[]) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as Query
  const locationId = await warehouseId(query)
  const { data } = await query.graph({
    entity: "product_variant",
    fields: [
      "id",
      "sku",
      "metadata",
      "inventory_items.inventory_item_id",
      "inventory_items.inventory.location_levels.location_id",
    ],
    filters: { id: updates.map((u) => u.variant_id) },
  })
  const byId = new Map(data.map((v) => [String(v.id), v]))
  const missing = updates.filter((u) => !byId.has(u.variant_id))
  if (missing.length) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Unknown variants: ${missing.map((m) => m.variant_id).join(", ")}`
    )
  }

  const variantUpdates = updates
    .filter((u) => u.price !== undefined || u.mrp !== undefined || u.cost !== undefined)
    .map((u) => {
      const current = (byId.get(u.variant_id)!.metadata ?? {}) as Record<string, unknown>
      return {
        id: u.variant_id,
        ...(u.price !== undefined && { prices: [{ currency_code: "inr", amount: u.price }] }),
        ...((u.mrp !== undefined || u.cost !== undefined) && {
          metadata: {
            ...current,
            ...(u.mrp !== undefined && { mrp: u.mrp }),
            ...(u.cost !== undefined && { cost: u.cost }),
          },
        }),
      }
    })
  if (variantUpdates.length) {
    await updateProductVariantsWorkflow(container).run({
      input: { product_variants: variantUpdates },
    })
  }

  const levelUpdates: { inventory_item_id: string; location_id: string; stocked_quantity: number }[] = []
  const levelCreates: typeof levelUpdates = []
  for (const u of updates) {
    if (u.stock === undefined) continue
    const link = (byId.get(u.variant_id)!.inventory_items ?? [])[0]
    if (!link?.inventory_item_id) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `${byId.get(u.variant_id)!.sku} does not track inventory.`
      )
    }
    const level = {
      inventory_item_id: String(link.inventory_item_id),
      location_id: locationId,
      stocked_quantity: u.stock,
    }
    const exists = link.inventory?.location_levels?.some((l: any) => l?.location_id === locationId)
    ;(exists ? levelUpdates : levelCreates).push(level)
  }
  if (levelUpdates.length) {
    await updateInventoryLevelsWorkflow(container).run({ input: { updates: levelUpdates } })
  }
  if (levelCreates.length) {
    await createInventoryLevelsWorkflow(container).run({ input: { inventory_levels: levelCreates } })
  }
  return { updated: updates.length }
}

// --- Add colours / sizes to a product ------------------------------------------

export type AddVariantsInput = {
  product_id: string
  colours?: { name: string; hex?: string }[]
  sizes?: string[]
  price?: number
  mrp?: number
  cost?: number
  stock?: number
}

export async function addVariants(container: MedusaContainer, input: AddVariantsInput) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as Query
  const raw = await loadProduct(query, input.product_id)
  const product = toCmsProduct(raw, await warehouseId(query))

  const newColours = (input.colours ?? [])
    .map((c) => ({ name: c.name.trim(), hex: c.hex || COLOURS[c.name.trim()] || "#8A8780" }))
    .filter((c) => c.name && !product.colours.some((e) => e.name === c.name))
  const newSizes = (input.sizes ?? [])
    .map((s) => s.trim())
    .filter((s) => s && !product.sizes.includes(s))
  if (!newColours.length && !newSizes.length) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Nothing new to add: every colour and size given already exists."
    )
  }

  const colours = [...product.colours, ...newColours]
  const sizes = [...product.sizes, ...newSizes].sort(bySize)
  const existing = new Set(product.skus.map((s) => `${s.colour}|${s.size}`))
  const reference = product.skus[0]
  const price = input.price ?? reference?.price ?? 0
  const mrp = input.mrp ?? reference?.mrp ?? price
  const cost = input.cost ?? reference?.cost ?? 0
  if (!price) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Give a price for the new SKUs.")
  }

  const toCreate = colours.flatMap((colour) =>
    sizes
      .filter((size) => !existing.has(`${colour.name}|${size}`))
      .map((size) => {
        const sku = skuCode(product.handle, colour.name, size)
        return {
          product_id: product.id,
          title: `${size} / ${colour.name}`,
          sku,
          barcode: barcodeFor(sku),
          manage_inventory: true,
          allow_backorder: false,
          options: { Size: size, Colour: colour.name },
          prices: [{ currency_code: "inr", amount: price }],
          metadata: { mrp, cost, colour_hex: colour.hex },
        }
      })
  )
  await assertSkusFree(query, toCreate.map((v) => v.sku))

  const options = (raw.options ?? []) as { id: string; title: string; values?: { value: string }[] }[]
  const optionUpdates = (
    [
      ["Colour", newColours.map((c) => c.name)],
      ["Size", newSizes],
    ] as const
  ).flatMap(([title, values]) => {
    const option = options.find((o) => o.title === title)
    if (!option) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, `Product has no ${title} option.`)
    }
    const have = new Set((option.values ?? []).map((v) => String(v.value)))
    const add = values.filter((v) => !have.has(v)).map((value) => ({ value }))
    return add.length ? [{ product_option_id: String(option.id), add }] : []
  })
  if (optionUpdates.length) {
    await setProductProductOptionsWorkflow(container).run({
      input: { product_id: product.id, update: optionUpdates },
    })
  }

  const { result } = await createProductVariantsWorkflow(container).run({
    input: { product_variants: toCreate },
  })
  await stockVariants(
    container,
    query,
    result.map((v: any) => String(v.id)),
    input.stock ?? 0
  )

  if (newColours.length) {
    await updateProductsWorkflow(container).run({
      input: {
        selector: { id: product.id },
        update: { metadata: { ...(raw.metadata ?? {}), colours: serialiseColours(colours) } },
      },
    })
  }
  return { created: toCreate.map((v) => v.sku) }
}

// --- Create a product ----------------------------------------------------------

export type CreateCmsProductInput = {
  title: string
  handle: string
  category_handle: string
  description: string
  fit: string
  fabric: string
  gsm?: number
  hsn: string
  type?: string
  price: number
  mrp: number
  cost?: number
  colours: { name: string; hex?: string }[]
  sizes: string[]
  stock: number
  badge?: string
  story?: string
  publish: boolean
}

export async function createCmsProduct(container: MedusaContainer, input: CreateCmsProductInput) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as Query

  const { data: clash } = await query.graph({
    entity: "product",
    fields: ["id"],
    filters: { handle: input.handle },
  })
  if (clash.length) {
    throw new MedusaError(
      MedusaError.Types.DUPLICATE_ERROR,
      `A product with handle "${input.handle}" already exists.`
    )
  }
  const [{ data: categories }, { data: salesChannels }, { data: profiles }] = await Promise.all([
    query.graph({ entity: "product_category", fields: ["id", "handle"], filters: { handle: input.category_handle } }),
    query.graph({ entity: "sales_channel", fields: ["id"] }),
    query.graph({ entity: "shipping_profile", fields: ["id"] }),
  ])
  if (!categories[0]) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, `Unknown category "${input.category_handle}".`)
  }

  const colours = input.colours.map((c) => ({
    name: c.name.trim(),
    hex: c.hex || COLOURS[c.name.trim()] || "#8A8780",
  }))
  const sizes = [...new Set(input.sizes.map((s) => s.trim()))].sort(bySize)
  const oneSize = sizes.length === 1 && sizes[0] === ONE_SIZE
  const variants = colours.flatMap((colour) =>
    sizes.map((size) => {
      const sku = skuCode(input.handle, colour.name, size)
      return {
        title: `${size} / ${colour.name}`,
        sku,
        barcode: barcodeFor(sku),
        manage_inventory: true,
        allow_backorder: false,
        options: { Size: size, Colour: colour.name },
        prices: [{ currency_code: "inr", amount: input.price }],
        metadata: { mrp: input.mrp, cost: input.cost ?? 0, colour_hex: colour.hex },
      }
    })
  )
  const codes = variants.map((v) => v.sku)
  if (new Set(codes).size !== codes.length) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Two colours start with the same three letters, so their SKUs would clash. Rename one."
    )
  }
  await assertSkusFree(query, codes)

  const { result } = await createProductsWorkflow(container).run({
    input: {
      products: [
        {
          title: input.title,
          handle: input.handle,
          subtitle: `${input.fit} fit`,
          description: input.description,
          status: input.publish ? ProductStatus.PUBLISHED : ProductStatus.DRAFT,
          discountable: true,
          weight: oneSize ? 150 : 300,
          origin_country: "in",
          hs_code: input.hsn,
          material: input.fabric,
          shipping_profile_id: profiles[0]?.id,
          category_ids: [categories[0].id],
          sales_channels: salesChannels.map((s) => ({ id: s.id })),
          metadata: {
            fit: input.fit,
            fabric: input.fabric,
            gsm: input.gsm || null,
            hsn_code: input.hsn,
            tax_class: "apparel",
            design_story: input.story ?? "",
            wash_care: WASH_CARE[input.type ?? "tee"] ?? WASH_CARE.tee,
            badge: input.badge || null,
            rating: 0,
            review_count: 0,
            collections: "",
            colours: serialiseColours(colours),
            mrp: input.mrp,
            model_info: oneSize ? null : "Model is 6'0\" (183 cm) and wears size M",
          },
          options: [
            { title: "Size", values: sizes },
            { title: "Colour", values: colours.map((c) => c.name) },
          ],
          variants,
        },
      ],
    },
  })

  const created = result[0]
  const { data: createdVariants } = await query.graph({
    entity: "product_variant",
    fields: ["id"],
    filters: { product_id: created.id },
  })
  await stockVariants(
    container,
    query,
    createdVariants.map((v) => String(v.id)),
    input.stock
  )
  return { id: created.id, handle: input.handle, skus: codes }
}
