/**
 * Store policy values kept in each region's `metadata`. The storefront renders
 * the shipping/returns pages, the free-shipping bar and structured data from
 * these keys; merchants change them in Settings -> Regions -> Metadata.
 * Amounts are in INR (major units).
 */
export type RegionStorePolicies = {
  return_window_days: number
  free_returns: boolean
  shipping_rate: number
  free_shipping_threshold: number
  cod_enabled: boolean
  cod_fee: number
  cod_max_order_value: number
  handling_days_min: number
  handling_days_max: number
  transit_days_min: number
  transit_days_max: number
}

export const DEFAULT_REGION_STORE_POLICIES: RegionStorePolicies = {
  return_window_days: 7,
  free_returns: false,
  shipping_rate: 79,
  free_shipping_threshold: 999,
  cod_enabled: true,
  cod_fee: 49,
  cod_max_order_value: 10000,
  handling_days_min: 0,
  handling_days_max: 1,
  transit_days_min: 2,
  transit_days_max: 6,
}
