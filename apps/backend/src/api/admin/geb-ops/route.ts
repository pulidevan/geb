import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { GEB_OPS_MODULE } from "../../../modules/geb-ops"
import type GebOpsModuleService from "../../../modules/geb-ops/service"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const ops = req.scope.resolve<GebOpsModuleService>(GEB_OPS_MODULE)

  const [
    { data: orders },
    { data: customers },
    shipments,
    returns,
    tickets,
    backInStock,
    messages,
  ] = await Promise.all([
    query.graph({
      entity: "order",
      fields: [
        "id",
        "display_id",
        "created_at",
        "total",
        "shipping_address.first_name",
        "shipping_address.last_name",
        "shipping_address.city",
        "shipping_address.postal_code",
        "shipping_address.phone",
        "payment_collections.payment_sessions.provider_id",
      ],
    }),
    query.graph({
      entity: "customer",
      fields: ["id", "has_account"],
    }),
    ops.listShipments({}, { order: { created_at: "DESC" }, take: 50 }),
    ops.listReturnRequests({}, { order: { created_at: "DESC" }, take: 50 }),
    ops.listSupportTickets({}, { order: { created_at: "DESC" }, take: 50 }),
    ops.listBackInStockSubscriptions({}, { order: { created_at: "DESC" }, take: 50 }),
    ops.listMessageLogs({}, { order: { created_at: "DESC" }, take: 30 }),
  ])

  const allOrders = orders ?? []
  const grossSales = allOrders.reduce((s, o: any) => s + Number(o.total ?? 0), 0)
  const codOrders = allOrders.filter((o: any) =>
    (o.payment_collections ?? [])
      .flatMap((pc: any) => pc?.payment_sessions ?? [])
      .some((ps: any) => String(ps?.provider_id ?? "").includes("cod"))
  )

  const shippedOrderIds = new Set(shipments.map((s) => s.order_id))
  const recentOrders = [...allOrders]
    .sort(
      (a: any, b: any) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )
    .slice(0, 25)
    .map((o: any) => {
      const displayId = Number(o.display_id ?? 1)
      const isCod = (o.payment_collections ?? [])
        .flatMap((pc: any) => pc?.payment_sessions ?? [])
        .some((ps: any) => String(ps?.provider_id ?? "").includes("cod"))
      const shipment = shipments.find((s) => s.order_id === o.id) ?? null
      return {
        id: o.id,
        order_number: `GEB-${String(displayId).padStart(4, "0")}`,
        created_at: o.created_at,
        total: Number(o.total ?? 0),
        payment_method: isCod ? "COD" : "Prepaid",
        customer_name: [
          o.shipping_address?.first_name,
          o.shipping_address?.last_name,
        ]
          .filter(Boolean)
          .join(" "),
        city: o.shipping_address?.city ?? "",
        pincode: o.shipping_address?.postal_code ?? "",
        shipped: shippedOrderIds.has(o.id),
        awb: shipment?.awb ?? null,
        courier: shipment?.courier ?? null,
      }
    })

  res.status(200).json({
    kpis: {
      gross_order_value: grossSales,
      order_count: allOrders.length,
      aov: allOrders.length ? Math.round(grossSales / allOrders.length) : 0,
      cod_share_percent: allOrders.length
        ? Math.round((codOrders.length / allOrders.length) * 100)
        : 0,
      registered_customers: (customers ?? []).filter((c: any) => c.has_account)
        .length,
      pending_shipments: allOrders.length - shippedOrderIds.size,
      open_returns: returns.filter((r) => r.status !== "completed").length,
      open_tickets: tickets.filter((t) => t.status !== "resolved").length,
      back_in_stock_waitlist: backInStock.length,
    },
    recent_orders: recentOrders,
    shipments,
    returns,
    tickets,
    back_in_stock: backInStock,
    messages,
  })
}
