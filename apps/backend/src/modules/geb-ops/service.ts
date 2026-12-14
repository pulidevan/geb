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
}) {}

export default GebOpsModuleService
