import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { GEB_OPS_MODULE } from "../../../modules/geb-ops"
import type GebOpsModuleService from "../../../modules/geb-ops/service"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const ops = req.scope.resolve<GebOpsModuleService>(GEB_OPS_MODULE)
  res.json({ summaries: await ops.reviewSummaries() })
}
