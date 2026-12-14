import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { GEB_OPS_MODULE } from "../../../../../modules/geb-ops"
import type GebOpsModuleService from "../../../../../modules/geb-ops/service"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const customerId = req.auth_context?.actor_id
  if (!customerId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sign in required.")
  }

  const ops = req.scope.resolve<GebOpsModuleService>(GEB_OPS_MODULE)
  const [ledger, returns, tickets] = await Promise.all([
    ops.listLoyaltyEntries(
      { customer_id: customerId },
      { order: { created_at: "DESC" }, take: 50 }
    ),
    ops.listReturnRequests(
      { customer_id: customerId },
      { order: { created_at: "DESC" }, take: 50 }
    ),
    ops.listSupportTickets(
      { customer_id: customerId },
      { order: { created_at: "DESC" }, take: 50 }
    ),
  ])

  const pointsBalance = ledger
    .filter((e) => e.kind === "points")
    .reduce((sum, e) => sum + Number(e.delta ?? 0), 0)

  const walletBalance = ledger
    .filter((e) => e.kind === "wallet")
    .reduce((sum, e) => sum + Number(e.delta ?? 0), 0)

  const referralCode = `GEB-${customerId.replace(/[^a-zA-Z0-9]/g, "").slice(-6).toUpperCase()}`

  res.status(200).json({
    points_balance: pointsBalance,
    wallet_balance: walletBalance,
    referral_code: referralCode,
    ledger,
    returns,
    tickets,
  })
}
