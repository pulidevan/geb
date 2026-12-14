import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  StepResponse,
  WorkflowResponse,
  createStep,
  createWorkflow,
} from "@medusajs/framework/workflows-sdk"
import {
  AskConciergeOutput,
  ConciergeCustomerContext,
  ConciergeMessage,
  runGebConcierge,
} from "../lib/openrouter-concierge"
import {
  DEFAULT_REGION_STORE_POLICIES,
  RegionStorePolicies,
} from "../lib/region-store-policies"
import { GEB_OPS_MODULE } from "../modules/geb-ops"
import GebOpsModuleService from "../modules/geb-ops/service"

export type AskGebConciergeWorkflowInput = {
  messages: ConciergeMessage[]
  productHandle?: string | null
  selectedColour?: string | null
  selectedSize?: string | null
  customerId?: string | null
}

const runConciergeChatStep = createStep(
  "run-concierge-chat",
  async (input: AskGebConciergeWorkflowInput, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)

    let policies: RegionStorePolicies = DEFAULT_REGION_STORE_POLICIES
    try {
      const { data: regions } = await query.graph({
        entity: "region",
        fields: ["id", "currency_code", "metadata"],
      })
      const india =
        regions.find((r) => r.currency_code === "inr") ?? regions[0]
      if (india?.metadata && typeof india.metadata === "object") {
        policies = {
          ...DEFAULT_REGION_STORE_POLICIES,
          ...(india.metadata as Partial<RegionStorePolicies>),
        }
      }
    } catch {
      // Keep default store policies
    }

    let customer: ConciergeCustomerContext | null = null
    if (input.customerId) {
      try {
        const gebOps = container.resolve<GebOpsModuleService>(GEB_OPS_MODULE)
        const { data: customers } = await query.graph({
          entity: "customer",
          fields: ["id", "phone"],
          filters: { id: input.customerId },
        })
        const cust = customers[0]

        const { data: orders } = await query.graph({
          entity: "order",
          fields: [
            "id",
            "display_id",
            "status",
            "total",
            "created_at",
            "items.title",
          ],
          filters: { customer_id: input.customerId },
        })

        const sortedOrders = [...orders]
          .sort(
            (a, b) =>
              new Date(String(b.created_at ?? 0)).getTime() -
              new Date(String(a.created_at ?? 0)).getTime()
          )
          .slice(0, 3)

        const orderIds = sortedOrders.map((o) => String(o.id))
        const shipments =
          orderIds.length > 0
            ? await gebOps.listShipments({ order_id: orderIds })
            : []
        const shipmentByOrder = new Map(
          shipments.map((s) => [String(s.order_id), s])
        )

        const ledger = await gebOps.listLoyaltyEntries({
          customer_id: input.customerId,
        })
        const loyaltyBalance = ledger.reduce(
          (sum, entry) => sum + Number(entry.delta ?? 0),
          0
        )

        customer = {
          phone: cust?.phone ? String(cust.phone) : null,
          loyaltyBalance,
          recentOrders: sortedOrders.map((o) => {
            const ship = shipmentByOrder.get(String(o.id))
            const rawItems = Array.isArray(o.items) ? o.items : []
            return {
              displayId: `GEB-${o.display_id ?? ""}`,
              status: String(ship?.status || o.status || "processing"),
              total: Number(o.total ?? 0),
              createdAt: String(o.created_at ?? ""),
              awb: ship?.awb ? String(ship.awb) : null,
              courier: ship?.courier ? String(ship.courier) : null,
              items: rawItems
                .map((it: unknown) =>
                  typeof it === "object" && it && "title" in it
                    ? String((it as { title?: unknown }).title ?? "")
                    : ""
                )
                .filter(Boolean),
            }
          }),
        }
      } catch {
        customer = null
      }
    }

    const output: AskConciergeOutput = await runGebConcierge({
      messages: input.messages,
      productHandle: input.productHandle,
      selectedColour: input.selectedColour,
      selectedSize: input.selectedSize,
      policies,
      customer,
    })

    return new StepResponse(output)
  }
)

export const askGebConciergeWorkflow = createWorkflow(
  "ask-geb-concierge",
  (input: AskGebConciergeWorkflowInput) => {
    const output = runConciergeChatStep(input)
    return new WorkflowResponse(output)
  }
)
