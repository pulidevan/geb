import { MedusaContainer } from "@medusajs/framework"
import {
  ContainerRegistrationKeys,
  ModuleRegistrationName,
  Modules,
} from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  createShippingOptionsWorkflow,
  createStockLocationsWorkflow,
  createStoresWorkflow,
  createTaxRegionsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows"
import { DEFAULT_REGION_STORE_POLICIES } from "../lib/region-store-policies"
import { seedCatalog } from "../lib/seed-catalog"

/**
 * GEB first-run setup: one India region in INR with tax-inclusive prices,
 * GST via the system tax provider, the Bengaluru warehouse, Standard and
 * Express shipping, then the launch catalog.
 *
 * GST rates: apparel at or under Rs 2,500 per piece is 5%, above it 18%
 * (from 22 Sep 2025). The default 5% rate covers the launch catalog; the
 * price-band rule is applied per line in Phase 3 (tax provider). Confirm
 * current slabs with your CA.
 */
export default async function initial_data_seed({ container }: { container: MedusaContainer }) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const fulfillmentModuleService = container.resolve(ModuleRegistrationName.FULFILLMENT)

  logger.info("GEB: seeding store...")
  const {
    result: [webChannel],
  } = await createSalesChannelsWorkflow(container).run({
    input: {
      salesChannelsData: [{ name: "GEB Web", description: "geb.in storefront" }],
    },
  })

  const {
    result: [publishableApiKey],
  } = await createApiKeysWorkflow(container).run({
    input: {
      api_keys: [{ title: "GEB Storefront", type: "publishable", created_by: "" }],
    },
  })

  await linkSalesChannelsToApiKeyWorkflow(container).run({
    input: { id: publishableApiKey.id, add: [webChannel.id] },
  })

  await createStoresWorkflow(container).run({
    input: {
      stores: [
        {
          name: "GEB",
          supported_currencies: [{ currency_code: "inr", is_default: true, is_tax_inclusive: true }],
          default_sales_channel_id: webChannel.id,
        },
      ],
    },
  })

  const {
    result: [region],
  } = await createRegionsWorkflow(container).run({
    input: {
      regions: [
        {
          name: "India",
          currency_code: "inr",
          countries: ["in"],
          automatic_taxes: true,
          is_tax_inclusive: true,
          payment_providers: ["pp_system_default", "pp_razorpay_razorpay", "pp_cod_cod"],
          metadata: DEFAULT_REGION_STORE_POLICIES,
        },
      ],
    },
  })

  await createTaxRegionsWorkflow(container).run({
    input: [
      {
        country_code: "in",
        provider_id: "tp_system",
        default_tax_rate: { name: "GST 5%", code: "GST5", rate: 5 },
      },
    ],
  })

  const {
    result: [warehouse],
  } = await createStockLocationsWorkflow(container).run({
    input: {
      locations: [
        {
          name: "GEB Warehouse, Bengaluru",
          address: {
            address_1: "Plot 14, KIADB Industrial Area",
            city: "Bengaluru",
            province: "Karnataka",
            postal_code: "560099",
            country_code: "IN",
          },
        },
      ],
    },
  })

  await link.create({
    [Modules.STOCK_LOCATION]: { stock_location_id: warehouse.id },
    [Modules.FULFILLMENT]: { fulfillment_provider_id: "manual_manual" },
  })

  // Created by a core migration script.
  const { data: shippingProfiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
  })
  const shippingProfile = shippingProfiles[0]

  const fulfillmentSet = await fulfillmentModuleService.createFulfillmentSets({
    name: "Bengaluru warehouse delivery",
    type: "shipping",
    service_zones: [{ name: "India", geo_zones: [{ country_code: "in", type: "country" }] }],
  })

  await link.create({
    [Modules.STOCK_LOCATION]: { stock_location_id: warehouse.id },
    [Modules.FULFILLMENT]: { fulfillment_set_id: fulfillmentSet.id },
  })

  const storeRules = [
    { attribute: "enabled_in_store", value: "true", operator: "eq" as const },
    { attribute: "is_return", value: "false", operator: "eq" as const },
  ]

  await createShippingOptionsWorkflow(container).run({
    input: [
      {
        name: "Standard Delivery",
        price_type: "flat",
        provider_id: "manual_manual",
        service_zone_id: fulfillmentSet.service_zones[0].id,
        shipping_profile_id: shippingProfile.id,
        type: { label: "Standard", description: "Delivered in 3 to 6 days.", code: "standard" },
        prices: [
          { currency_code: "inr", amount: DEFAULT_REGION_STORE_POLICIES.shipping_rate },
          { region_id: region.id, amount: DEFAULT_REGION_STORE_POLICIES.shipping_rate },
          // Free above the threshold.
          {
            region_id: region.id,
            amount: 0,
            rules: [
              {
                attribute: "item_total",
                operator: "gte",
                value: DEFAULT_REGION_STORE_POLICIES.free_shipping_threshold,
              },
            ],
          },
        ],
        rules: storeRules,
      },
      {
        name: "Express Delivery",
        price_type: "flat",
        provider_id: "manual_manual",
        service_zone_id: fulfillmentSet.service_zones[0].id,
        shipping_profile_id: shippingProfile.id,
        type: { label: "Express", description: "Delivered in 1 to 2 days in metros.", code: "express" },
        prices: [
          { currency_code: "inr", amount: 149 },
          { region_id: region.id, amount: 149 },
        ],
        rules: storeRules,
      },
      {
        name: "Cash on Delivery Fee",
        price_type: "flat",
        provider_id: "manual_manual",
        service_zone_id: fulfillmentSet.service_zones[0].id,
        shipping_profile_id: shippingProfile.id,
        type: { label: "COD Handling", description: "Cash on Delivery handling fee.", code: "cod_fee" },
        prices: [
          { currency_code: "inr", amount: DEFAULT_REGION_STORE_POLICIES.cod_fee },
          { region_id: region.id, amount: DEFAULT_REGION_STORE_POLICIES.cod_fee },
        ],
        rules: storeRules,
      },
    ],
  })

  await linkSalesChannelsToStockLocationWorkflow(container).run({
    input: { id: warehouse.id, add: [webChannel.id] },
  })
  logger.info("GEB: store, region, tax and shipping ready.")

  await seedCatalog(container)
}
