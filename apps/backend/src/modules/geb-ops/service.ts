import { MedusaService } from "@medusajs/framework/utils"
import {
  BackInStockSubscription,
  LoyaltyEntry,
  MessageLog,
  ProductReview,
  ReturnRequest,
  Shipment,
  SupportTicket,
} from "./models/entities"

class GebOpsModuleService extends MedusaService({
  Shipment,
  ReturnRequest,
  LoyaltyEntry,
  ProductReview,
  SupportTicket,
  BackInStockSubscription,
  MessageLog,
}) {
  async reviewSummaries() {
    const totals = new Map<string, { count: number, stars: number, fits: number[] }>()
    let skip = 0
    while (true) {
      const rows = await this.listProductReviews(
        { status: "approved" },
        { select: ["product_handle", "rating", "fit_feedback"], order: { id: "ASC" }, take: 500, skip }
      )
      for (const row of rows) {
        const total = totals.get(row.product_handle) ?? { count: 0, stars: 0, fits: [0, 0, 0] }
        total.count++
        total.stars += row.rating
        const index = ["small", "true", "large"].indexOf(row.fit_feedback)
        if (index >= 0) total.fits[index]++
        totals.set(row.product_handle, total)
      }
      if (rows.length < 500) break
      skip += rows.length
    }
    return Object.fromEntries(totals)
  }
}

export default GebOpsModuleService
