import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  createInventoryLevelsWorkflow,
  createProductVariantsWorkflow,
  updateProductOptionsWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  CATALOG,
  COLOURS,
  SIZES,
  barcodeFor,
  skuFor,
  stockFor,
} from "../lib/geb-catalog"

/**
 * Adds the AI-styled Brown colourway (`Brown:#5C4033`) to `monsoon-acid-wash-tee`
 * on existing databases, creates its XS..3XL variants with INR pricing, and
 * stocks them at the main warehouse. Safe and idempotent on fresh or migrated DBs.
 */
export default async function phase5MonsoonBrownVariant({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const catalogDef = CATALOG.find((p) => p.handle === "monsoon-acid-wash-tee")
  if (!catalogDef) {
    return
  }

  const { data: products } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "handle",
      "metadata",
      "options.id",
      "options.title",
      "options.values.value",
      "variants.id",
      "variants.sku",
      "variants.options.value",
      "variants.options.option.title",
    ],
    filters: { handle: "monsoon-acid-wash-tee" },
  })

  const product = products[0]
  if (!product) {
    return
  }

  const desiredColours = catalogDef.colours
  const rawOptions = (product.options as
    | Array<{
        id: string
        title: string
        values?: Array<{ value: string }>
      }>
    | undefined) ?? []
  const colourOption = rawOptions.find((o) => o.title === "Colour")
  if (!colourOption) {
    return
  }

  const existingColourValues = new Set<string>(
    (colourOption.values ?? []).map((v) => String(v.value))
  )
  const mergedColours = Array.from(
    new Set<string>([...desiredColours, ...existingColourValues])
  )

  if (!existingColourValues.has("Brown")) {
    await updateProductOptionsWorkflow(container).run({
      input: {
        selector: { id: String(colourOption.id) },
        update: { values: mergedColours },
      },
    })
    logger.info(
      `Phase 5: added Brown option value to Monsoon Acid Wash Tee (${mergedColours.join(", ")})`
    )
  }

  const rawVariants = (product.variants as
    | Array<{
        id: string
        sku?: string | null
        options?: Array<{
          value?: string
          option?: { title?: string } | null
        }>
      }>
    | undefined) ?? []

  const existingSkus = new Set<string>(
    rawVariants.map((v) => String(v.sku ?? "")).filter(Boolean)
  )
  const existingBrownSizes = new Set<string>(
    rawVariants
      .filter((v) =>
        (v.options ?? []).some(
          (o) => o.option?.title === "Colour" && o.value === "Brown"
        )
      )
      .map(
        (v) =>
          (v.options ?? []).find((o) => o.option?.title === "Size")?.value ?? ""
      )
      .filter(Boolean)
  )

  const variantsToCreate = SIZES.filter((size) => {
    const sku = skuFor(catalogDef, "Brown", size)
    return !existingSkus.has(sku) && !existingBrownSizes.has(size)
  }).map((size) => {
    const sku = skuFor(catalogDef, "Brown", size)
    return {
      product_id: String(product.id),
      title: `${size} / Brown`,
      sku,
      barcode: barcodeFor(sku),
      manage_inventory: true,
      allow_backorder: false,
      options: { Size: size, Colour: "Brown" },
      prices: [{ currency_code: "inr", amount: catalogDef.price }],
      metadata: {
        mrp: catalogDef.mrp,
        cost: catalogDef.cost,
        colour_hex: COLOURS.Brown,
      },
    }
  })

  if (variantsToCreate.length > 0) {
    await createProductVariantsWorkflow(container).run({
      input: { product_variants: variantsToCreate },
    })
    logger.info(
      `Phase 5: created ${variantsToCreate.length} Brown variants for Monsoon Acid Wash Tee`
    )
  }

  // Stock any unstocked Brown inventory items at the primary warehouse
  const { data: stockLocations } = await query.graph({
    entity: "stock_location",
    fields: ["id", "name"],
  })
  const warehouse = stockLocations[0]
  if (warehouse) {
    const { data: refreshedVariants } = await query.graph({
      entity: "product_variant",
      fields: [
        "sku",
        "inventory_items.inventory_item_id",
        "inventory_items.inventory.location_levels.location_id",
      ],
      filters: { product_id: String(product.id) },
    })

    const levels = refreshedVariants.flatMap((variant) => {
      const sku = String(variant.sku ?? "")
      if (!sku.includes("-BRO-")) {
        return []
      }
      const parts = sku.split("-")
      const size = parts[3] ?? "M"
      const links = (variant.inventory_items as
        | Array<{
            inventory_item_id?: string
            inventory?: {
              location_levels?: Array<{ location_id?: string }>
            } | null
          }>
        | undefined) ?? []
      return links.flatMap((link) => {
        const invId = link?.inventory_item_id
        const alreadyStocked = link?.inventory?.location_levels?.some(
          (l) => l?.location_id === warehouse.id
        )
        if (!invId || alreadyStocked) {
          return []
        }
        return [
          {
            location_id: String(warehouse.id),
            inventory_item_id: String(invId),
            stocked_quantity: stockFor(catalogDef, 0, size),
          },
        ]
      })
    })

    if (levels.length > 0) {
      await createInventoryLevelsWorkflow(container).run({
        input: { inventory_levels: levels },
      })
      logger.info(
        `Phase 5: stocked ${levels.length} Brown Monsoon Acid Wash Tee SKUs`
      )
    }
  }

  // Ensure product metadata puts Brown:#5C4033 first in colours swatch order
  const desiredColoursMeta = desiredColours
    .map((name) => `${name}:${COLOURS[name] ?? "#8A8780"}`)
    .join(",")
  const currentMeta =
    (product.metadata as Record<string, unknown> | null) ?? {}
  if (currentMeta.colours !== desiredColoursMeta) {
    await updateProductsWorkflow(container).run({
      input: {
        selector: { id: String(product.id) },
        update: {
          metadata: {
            ...currentMeta,
            colours: desiredColoursMeta,
          },
        },
      },
    })
    logger.info(
      `Phase 5: updated Monsoon Acid Wash Tee swatch metadata to ${desiredColoursMeta}`
    )
  }
}
