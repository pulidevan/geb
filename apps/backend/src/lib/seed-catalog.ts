import type { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys, ProductStatus } from "@medusajs/framework/utils"
import {
  createCollectionsWorkflow,
  createInventoryLevelsWorkflow,
  createProductCategoriesWorkflow,
  createProductTagsWorkflow,
  createProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  CATALOG,
  CATEGORIES,
  COLLECTIONS,
  COLOURS,
  ONE_SIZE,
  SIZES,
  WASH_CARE,
  barcodeFor,
  skuFor,
  stockFor,
} from "./geb-catalog"

/**
 * Creates GEB categories, collections and the 20 launch products, then stocks
 * every SKU at the main warehouse. Safe to re-run: anything whose handle
 * already exists is skipped.
 */
export async function seedCatalog(container: MedusaContainer) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: salesChannels } = await query.graph({
    entity: "sales_channel",
    fields: ["id", "name"],
  })
  const { data: shippingProfiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
  })
  const { data: stockLocations } = await query.graph({
    entity: "stock_location",
    fields: ["id", "name"],
  })
  const salesChannel = salesChannels[0]
  const shippingProfile = shippingProfiles[0]
  const warehouse = stockLocations[0]
  if (!salesChannel || !shippingProfile || !warehouse) {
    throw new Error("Run db:migrate first: the store, shipping profile and warehouse must exist.")
  }

  // Categories ---------------------------------------------------------------
  const { data: existingCategories } = await query.graph({
    entity: "product_category",
    fields: ["id", "handle"],
  })
  const missingCategories = CATEGORIES.filter(
    (c) => !existingCategories.some((e) => e.handle === c.handle)
  )
  if (missingCategories.length) {
    await createProductCategoriesWorkflow(container).run({
      input: {
        product_categories: missingCategories.map((c) => ({ ...c, is_active: true })),
      },
    })
  }
  const { data: categories } = await query.graph({
    entity: "product_category",
    fields: ["id", "handle"],
  })

  // Collections --------------------------------------------------------------
  const { data: existingCollections } = await query.graph({
    entity: "product_collection",
    fields: ["id", "handle"],
  })
  const missingCollections = COLLECTIONS.filter(
    (c) => !existingCollections.some((e) => e.handle === c.handle)
  )
  if (missingCollections.length) {
    await createCollectionsWorkflow(container).run({
      input: { collections: missingCollections.map((c) => ({ ...c })) },
    })
  }
  const { data: collections } = await query.graph({
    entity: "product_collection",
    fields: ["id", "handle"],
  })

  // Tags ---------------------------------------------------------------------
  const { data: existingTags } = await query.graph({ entity: "product_tag", fields: ["id", "value"] })
  const tagValues = [...new Set(CATALOG.flatMap((p) => p.tags))]
  const missingTags = tagValues.filter((value) => !existingTags.some((t) => t.value === value))
  if (missingTags.length) {
    await createProductTagsWorkflow(container).run({
      input: { product_tags: missingTags.map((value) => ({ value })) },
    })
  }
  const { data: tags } = await query.graph({ entity: "product_tag", fields: ["id", "value"] })

  // Products -----------------------------------------------------------------
  const { data: existingProducts } = await query.graph({
    entity: "product",
    fields: ["handle"],
  })
  const existingHandles = new Set(existingProducts.map((p) => p.handle))
  const toCreate = CATALOG.filter((p) => !existingHandles.has(p.handle))

  for (const product of toCreate) {
    const sizes = product.oneSize ? [ONE_SIZE] : [...SIZES]
    // Medusa links a product to one collection; extra collections are kept in metadata for merchandising.
    const primaryCollection = collections.find((c) => c.handle === product.collections[0])

    await createProductsWorkflow(container).run({
      input: {
        products: [
          {
            title: product.title,
            handle: product.handle,
            subtitle: `${product.fit} fit`,
            description: product.description,
            status: ProductStatus.PUBLISHED,
            discountable: true,
            weight: product.oneSize ? 150 : 300,
            origin_country: "in",
            hs_code: product.hsn,
            material: product.fabric,
            shipping_profile_id: shippingProfile.id,
            category_ids: [categories.find((c) => c.handle === product.category)!.id],
            collection_id: primaryCollection?.id,
            tag_ids: tags.filter((t) => product.tags.includes(t.value)).map((t) => t.id),
            sales_channels: [{ id: salesChannel.id }],
            metadata: {
              fit: product.fit,
              fabric: product.fabric,
              gsm: product.gsm || null,
              hsn_code: product.hsn,
              tax_class: "apparel",
              design_story: product.story,
              wash_care: WASH_CARE[product.type] ?? WASH_CARE.tee,
              badge: product.badge ?? null,
              rating: product.rating,
              review_count: product.reviews,
              collections: product.collections.join(","),
              colours: product.colours.map((name) => `${name}:${COLOURS[name]}`).join(","),
              mrp: product.mrp,
              model_info: product.oneSize
                ? null
                : "Model is 6'0\" (183 cm) and wears size M",
            },
            options: [
              { title: "Size", values: sizes },
              { title: "Colour", values: product.colours },
            ],
            variants: product.colours.flatMap((colour) =>
              sizes.map((size) => {
                const sku = skuFor(product, colour, size)
                return {
                  title: `${size} / ${colour}`,
                  sku,
                  barcode: barcodeFor(sku),
                  manage_inventory: true,
                  allow_backorder: false,
                  options: { Size: size, Colour: colour },
                  prices: [{ currency_code: "inr", amount: product.price }],
                  metadata: { mrp: product.mrp, cost: product.cost, colour_hex: COLOURS[colour] },
                }
              })
            ),
          },
        ],
      },
    })
  }
  logger.info(`Catalog: created ${toCreate.length} products, ${CATALOG.length - toCreate.length} already existed.`)

  // Inventory: stock every inventory item that has no level at the warehouse yet.
  const { data: variants } = await query.graph({
    entity: "product_variant",
    fields: ["sku", "product.handle", "inventory_items.inventory_item_id", "inventory_items.inventory.location_levels.location_id"],
  })
  const levels = variants.flatMap((variant) => {
    const sku = variant.sku ?? ""
    const product = CATALOG.find((p) => p.handle === variant.product?.handle)
    return (variant.inventory_items ?? []).flatMap((link: any) => {
      const alreadyStocked = link?.inventory?.location_levels?.some((l: any) => l?.location_id === warehouse.id)
      if (!link || alreadyStocked || !product) {
        return []
      }
      const [, , colourCode, sizeCode] = sku.split("-")
      const colourIndex = product.colours.findIndex((c) => c.slice(0, 3).toUpperCase() === colourCode)
      const size = sizeCode === "ONESIZE" ? ONE_SIZE : sizeCode
      return [
        {
          location_id: warehouse.id,
          inventory_item_id: link.inventory_item_id,
          stocked_quantity: stockFor(product, colourIndex, size),
        },
      ]
    })
  })
  if (levels.length) {
    await createInventoryLevelsWorkflow(container).run({ input: { inventory_levels: levels } })
  }
  logger.info(`Inventory: stocked ${levels.length} SKUs at ${warehouse.name}.`)
}
