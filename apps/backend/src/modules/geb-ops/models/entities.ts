import { model } from "@medusajs/framework/utils"

export const Shipment = model.define("geb_shipment", {
  id: model.id().primaryKey(),
  order_id: model.text(),
  order_number: model.text(),
  courier: model.text(),
  awb: model.text(),
  status: model.text().default("manifested"),
  tracking_url: model.text().nullable(),
  ndr_attempts: model.number().default(0),
  rto_flag: model.boolean().default(false),
  shipping_cost: model.number().default(65),
  events: model.json().nullable(),
})

export const ReturnRequest = model.define("geb_return_request", {
  id: model.id().primaryKey(),
  order_id: model.text(),
  order_number: model.text(),
  customer_id: model.text().nullable(),
  phone: model.text(),
  line_item_id: model.text(),
  item_title: model.text(),
  type: model.text(),
  refund_destination: model.text().nullable(),
  exchange_size: model.text().nullable(),
  reason: model.text(),
  amount: model.number(),
  status: model.text().default("pickup_scheduled"),
  pickup_awb: model.text().nullable(),
  pickup_courier: model.text().nullable(),
})

export const LoyaltyEntry = model.define("geb_loyalty_entry", {
  id: model.id().primaryKey(),
  customer_id: model.text(),
  kind: model.text(),
  delta: model.number(),
  reason: model.text(),
  order_id: model.text().nullable(),
})

export const ProductReview = model.define("geb_product_review", {
  id: model.id().primaryKey(),
  product_handle: model.text(),
  customer_id: model.text().nullable(),
  author_name: model.text(),
  verified_buyer: model.boolean().default(false),
  rating: model.number(),
  fit_feedback: model.text(),
  title: model.text(),
  body: model.text(),
  status: model.text().default("approved"),
})

export const SupportTicket = model.define("geb_support_ticket", {
  id: model.id().primaryKey(),
  customer_id: model.text().nullable(),
  phone: model.text(),
  order_number: model.text().nullable(),
  subject: model.text(),
  message: model.text(),
  status: model.text().default("open"),
  resolution_note: model.text().nullable(),
  sla_due_at: model.dateTime(),
})

export const BackInStockSubscription = model.define("geb_back_in_stock", {
  id: model.id().primaryKey(),
  product_handle: model.text(),
  product_title: model.text(),
  colour: model.text(),
  size: model.text(),
  phone: model.text(),
  notified_at: model.dateTime().nullable(),
})

export const MessageLog = model.define("geb_message_log", {
  id: model.id().primaryKey(),
  recipient: model.text(),
  channel: model.text(),
  template: model.text(),
  status: model.text(),
  order_id: model.text().nullable(),
  payload: model.json().nullable(),
})
