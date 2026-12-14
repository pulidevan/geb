import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import {
  StepResponse,
  WorkflowResponse,
  createStep,
  createWorkflow,
} from "@medusajs/framework/workflows-sdk"
import { sendGebNotification } from "../lib/messaging"
import { normalizeIndianPhone } from "../lib/phone"
import { bookForwardShipment, bookReversePickup } from "../lib/shiprocket"
import { GEB_OPS_MODULE } from "../modules/geb-ops"
import type GebOpsModuleService from "../modules/geb-ops/service"

// 1. Back-in-stock subscription ------------------------------------------------
export type SubscribeBackInStockInput = {
  product_handle: string
  product_title: string
  colour: string
  size: string
  phone: string
}

const subscribeBackInStockStep = createStep(
  "subscribe-back-in-stock",
  async (input: SubscribeBackInStockInput, { container }) => {
    const { e164 } = normalizeIndianPhone(input.phone)
    const ops = container.resolve<GebOpsModuleService>(GEB_OPS_MODULE)

    const existing = await ops.listBackInStockSubscriptions({
      product_handle: input.product_handle,
      colour: input.colour,
      size: input.size,
      phone: e164,
    })

    if (existing.length > 0) {
      return new StepResponse({ subscribed: true, id: existing[0].id }, null)
    }

    const created = await ops.createBackInStockSubscriptions({
      product_handle: input.product_handle,
      product_title: input.product_title,
      colour: input.colour,
      size: input.size,
      phone: e164,
      notified_at: null,
    })

    return new StepResponse({ subscribed: true, id: created.id }, created.id)
  },
  async (createdId, { container }) => {
    if (!createdId) {
      return
    }
    const ops = container.resolve<GebOpsModuleService>(GEB_OPS_MODULE)
    await ops.deleteBackInStockSubscriptions([createdId])
  }
)

export const subscribeBackInStockWorkflowId = "subscribe-back-in-stock-workflow"
export const subscribeBackInStockWorkflow = createWorkflow(
  subscribeBackInStockWorkflowId,
  (input: SubscribeBackInStockInput) => {
    const res = subscribeBackInStockStep(input)
    return new WorkflowResponse(res)
  }
)

// 2. Product review ------------------------------------------------------------
export type CreateProductReviewInput = {
  product_handle: string
  customer_id?: string | null
  author_name: string
  rating: number
  fit_feedback: "small" | "true" | "large"
  title: string
  body: string
}

const createProductReviewStep = createStep(
  "create-product-review",
  async (input: CreateProductReviewInput, { container }) => {
    const ops = container.resolve<GebOpsModuleService>(GEB_OPS_MODULE)
    const query = container.resolve(ContainerRegistrationKeys.QUERY)

    let verifiedBuyer = false
    if (input.customer_id) {
      const { data: orders } = await query.graph({
        entity: "order",
        fields: ["id", "items.product_handle"],
        filters: { customer_id: input.customer_id },
      })
      verifiedBuyer = (orders ?? []).some((o: any) =>
        (o.items ?? []).some(
          (it: any) => it.product_handle === input.product_handle
        )
      )
    }

    const review = await ops.createProductReviews({
      product_handle: input.product_handle,
      customer_id: input.customer_id ?? null,
      author_name: input.author_name.trim() || "GEB Shopper",
      verified_buyer: verifiedBuyer,
      rating: Math.min(5, Math.max(1, Math.round(input.rating))),
      fit_feedback: input.fit_feedback,
      title: input.title.trim(),
      body: input.body.trim(),
      status: "approved",
    })

    return new StepResponse(review, review.id)
  },
  async (reviewId, { container }) => {
    if (!reviewId) {
      return
    }
    const ops = container.resolve<GebOpsModuleService>(GEB_OPS_MODULE)
    await ops.deleteProductReviews([reviewId])
  }
)

export const createProductReviewWorkflowId = "create-product-review-workflow"
export const createProductReviewWorkflow = createWorkflow(
  createProductReviewWorkflowId,
  (input: CreateProductReviewInput) => {
    const review = createProductReviewStep(input)
    return new WorkflowResponse(review)
  }
)

// 3. Self-serve return / size exchange -----------------------------------------
export type CreateReturnRequestInput = {
  customer_id: string
  order_id: string
  line_item_id: string
  type: "refund" | "exchange"
  refund_destination?: "source" | "wallet" | null
  exchange_size?: string | null
  reason: string
}

const createReturnRequestStep = createStep(
  "create-return-request",
  async (input: CreateReturnRequestInput, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const ops = container.resolve<GebOpsModuleService>(GEB_OPS_MODULE)

    const { data: orders } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "display_id",
        "customer_id",
        "created_at",
        "region_id",
        "shipping_address.phone",
        "shipping_address.postal_code",
        "items.id",
        "items.title",
        "items.product_title",
        "items.unit_price",
        "items.quantity",
        "items.total",
        "items.variant.metadata",
      ],
      filters: { id: input.order_id },
    })

    const order = orders?.[0]
    if (!order || order.customer_id !== input.customer_id) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        "Order not found in your account."
      )
    }

    const ageDays =
      (Date.now() - new Date(order.created_at).getTime()) / (1000 * 60 * 60 * 24)
    if (ageDays > 7.5) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "The 7-day return and exchange window for this order has closed."
      )
    }

    const line = (order.items ?? []).find(
      (it: any) => it.id === input.line_item_id
    )
    if (!line) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Selected item was not found on this order."
      )
    }

    const duplicate = await ops.listReturnRequests({
      order_id: order.id,
      line_item_id: line.id,
    })
    if (duplicate.length > 0) {
      throw new MedusaError(
        MedusaError.Types.CONFLICT,
        "A return or exchange request already exists for this item."
      )
    }

    const unitPrice = Number(line.unit_price ?? 0)
    const vm = (line.variant?.metadata ?? {}) as Record<string, unknown>
    const mrp = Number(vm.mrp ?? unitPrice)
    const discountPct = mrp > unitPrice ? ((mrp - unitPrice) / mrp) * 100 : 0

    if (input.type === "refund" && discountPct >= 30) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Items bought at 30% off or more are eligible for size exchange only, not a refund."
      )
    }

    if (input.type === "exchange" && !input.exchange_size?.trim()) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Select the new size you want for your exchange."
      )
    }

    const displayId = Number(order.display_id ?? 1)
    const orderNumber = `GEB-${String(displayId).padStart(4, "0")}`
    const pincode = String(order.shipping_address?.postal_code ?? "560038")
    const phone = String(order.shipping_address?.phone ?? "")

    const pickup = await bookReversePickup({ orderNumber, pincode })
    const amount = Number(line.total ?? unitPrice * Number(line.quantity ?? 1))

    const created = await ops.createReturnRequests({
      order_id: order.id,
      order_number: orderNumber,
      customer_id: input.customer_id,
      phone,
      line_item_id: line.id,
      item_title: String(line.product_title ?? line.title ?? "GEB Apparel"),
      type: input.type,
      refund_destination:
        input.type === "refund" ? (input.refund_destination ?? "wallet") : null,
      exchange_size:
        input.type === "exchange" ? input.exchange_size!.trim() : null,
      reason: input.reason.trim(),
      amount,
      status: "pickup_scheduled",
      pickup_awb: pickup.pickupAwb,
      pickup_courier: pickup.pickupCourier,
    })

    if (phone) {
      await sendGebNotification(container, {
        recipient: phone,
        channel: "whatsapp",
        template: "return_pickup_scheduled",
        orderId: order.id,
        textBody: `GEB ${input.type === "exchange" ? `size exchange (${input.exchange_size})` : "return"} booked for #${orderNumber}. Reverse pickup AWB: ${pickup.pickupAwb} (${pickup.pickupCourier}).`,
      })
    }

    return new StepResponse(created, created.id)
  },
  async (id, { container }) => {
    if (!id) {
      return
    }
    const ops = container.resolve<GebOpsModuleService>(GEB_OPS_MODULE)
    await ops.deleteReturnRequests([id])
  }
)

export const createReturnRequestWorkflowId = "create-return-request-workflow"
export const createReturnRequestWorkflow = createWorkflow(
  createReturnRequestWorkflowId,
  (input: CreateReturnRequestInput) => {
    const created = createReturnRequestStep(input)
    return new WorkflowResponse(created)
  }
)

// 4. Support ticket ------------------------------------------------------------
export type CreateSupportTicketInput = {
  customer_id: string
  phone: string
  order_number?: string | null
  subject: string
  message: string
}

const createSupportTicketStep = createStep(
  "create-support-ticket",
  async (input: CreateSupportTicketInput, { container }) => {
    const ops = container.resolve<GebOpsModuleService>(GEB_OPS_MODULE)
    const slaDue = new Date(Date.now() + 24 * 60 * 60 * 1000)

    const ticket = await ops.createSupportTickets({
      customer_id: input.customer_id,
      phone: input.phone,
      order_number: input.order_number?.trim() || null,
      subject: input.subject.trim(),
      message: input.message.trim(),
      status: "open",
      resolution_note: null,
      sla_due_at: slaDue,
    })

    return new StepResponse(ticket, ticket.id)
  },
  async (ticketId, { container }) => {
    if (!ticketId) {
      return
    }
    const ops = container.resolve<GebOpsModuleService>(GEB_OPS_MODULE)
    await ops.deleteSupportTickets([ticketId])
  }
)

export const createSupportTicketWorkflowId = "create-support-ticket-workflow"
export const createSupportTicketWorkflow = createWorkflow(
  createSupportTicketWorkflowId,
  (input: CreateSupportTicketInput) => {
    const ticket = createSupportTicketStep(input)
    return new WorkflowResponse(ticket)
  }
)

// 5. Admin Ops actions (AWB dispatch, Return approval + Wallet refund, Ticket resolve)
export type AdminOpsActionInput =
  | { action: "dispatch_order"; order_id: string }
  | { action: "approve_return"; return_id: string }
  | { action: "resolve_ticket"; ticket_id: string; resolution_note: string }

const runAdminOpsActionStep = createStep(
  "run-admin-ops-action",
  async (
    input: AdminOpsActionInput,
    { container }
  ): Promise<StepResponse<Record<string, unknown>>> => {
    const ops = container.resolve<GebOpsModuleService>(GEB_OPS_MODULE)
    const query = container.resolve(ContainerRegistrationKeys.QUERY)

    if (input.action === "dispatch_order") {
      const existing = await ops.listShipments({ order_id: input.order_id })
      if (existing.length > 0) {
        return new StepResponse<Record<string, unknown>>({
          ok: true,
          shipment: existing[0],
        })
      }

      const { data: orders } = await query.graph({
        entity: "order",
        fields: [
          "id",
          "display_id",
          "total",
          "shipping_address.*",
          "shipping_methods.name",
          "payment_collections.payment_sessions.provider_id",
        ],
        filters: { id: input.order_id },
      })
      const order = orders?.[0]
      if (!order) {
        throw new MedusaError(MedusaError.Types.NOT_FOUND, "Order not found.")
      }

      const displayId = Number(order.display_id ?? 1)
      const orderNumber = `GEB-${String(displayId).padStart(4, "0")}`
      const addr = (order.shipping_address ?? {}) as Record<string, unknown>
      const isCod = (order.payment_collections ?? [])
        .flatMap((pc: any) => pc?.payment_sessions ?? [])
        .some((s: any) => String(s?.provider_id ?? "").includes("cod"))

      const booked = await bookForwardShipment({
        orderNumber,
        pincode: String(addr.postal_code ?? "560038"),
        city: String(addr.city ?? "Bengaluru"),
        state: String(addr.province ?? "Karnataka"),
        customerName:
          [addr.first_name, addr.last_name].filter(Boolean).join(" ") ||
          "GEB Customer",
        phone: String(addr.phone ?? ""),
        address1: String(addr.address_1 ?? ""),
        totalInr: Number(order.total ?? 0),
        isCod,
      })

      const shipment = await ops.createShipments({
        order_id: order.id,
        order_number: orderNumber,
        courier: booked.courier,
        awb: booked.awb,
        status: "in_transit",
        tracking_url: booked.trackingUrl,
        ndr_attempts: 0,
        rto_flag: false,
        shipping_cost: booked.shippingCost,
        events: {
          log: [
            {
              status: "in_transit",
              at: new Date().toISOString(),
              note: `AWB ${booked.awb} assigned to ${booked.courier}`,
            },
          ],
        },
      })

      if (addr.phone) {
        await sendGebNotification(container, {
          recipient: String(addr.phone),
          channel: "whatsapp",
          template: "order_shipped",
          orderId: order.id,
          textBody: `Your GEB order #${orderNumber} has shipped via ${booked.courier} (AWB: ${booked.awb}).`,
        })
      }

      return new StepResponse<Record<string, unknown>>({ ok: true, shipment })
    }

    if (input.action === "approve_return") {
      const ret = await ops.retrieveReturnRequest(input.return_id)
      if (ret.status === "completed") {
        return new StepResponse<Record<string, unknown>>({
          ok: true,
          returnRequest: ret,
        })
      }

      const updated = await ops.updateReturnRequests({
        id: ret.id,
        status: "completed",
      })

      if (
        ret.type === "refund" &&
        ret.refund_destination === "wallet" &&
        ret.customer_id
      ) {
        await ops.createLoyaltyEntries({
          customer_id: ret.customer_id,
          kind: "wallet",
          delta: Number(ret.amount),
          reason: `Store credit refund for #${ret.order_number}`,
          order_id: ret.order_id,
        })
      }

      if (ret.phone) {
        await sendGebNotification(container, {
          recipient: ret.phone,
          channel: "whatsapp",
          template: "return_completed",
          orderId: ret.order_id,
          textBody:
            ret.type === "exchange"
              ? `Exchange approved for #${ret.order_number}! Size ${ret.exchange_size} is being dispatched.`
              : `Refund of Rs ${ret.amount} for #${ret.order_number} processed to your ${ret.refund_destination === "wallet" ? "GEB Store Credit Wallet" : "original payment method"}.`,
        })
      }

      return new StepResponse<Record<string, unknown>>({
        ok: true,
        returnRequest: updated,
      })
    }

    const updatedTicket = await ops.updateSupportTickets({
      id: input.ticket_id,
      status: "resolved",
      resolution_note: input.resolution_note.trim(),
    })
    return new StepResponse<Record<string, unknown>>({
      ok: true,
      ticket: updatedTicket,
    })
  }
)

export const adminOpsActionWorkflowId = "admin-ops-action-workflow"
export const adminOpsActionWorkflow = createWorkflow(
  adminOpsActionWorkflowId,
  (input: AdminOpsActionInput) => {
    const res = runAdminOpsActionStep(input)
    return new WorkflowResponse(res)
  }
)
