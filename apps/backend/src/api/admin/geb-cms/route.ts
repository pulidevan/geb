import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { CATEGORIES, COLOURS, ONE_SIZE, SIZES } from "../../../lib/geb-catalog"
import { listCatalog } from "../../../lib/geb-cms"

/** Every product with every SKU (colour x size), plus the pick lists the CMS form needs. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const [products, { data: categories }] = await Promise.all([
    listCatalog(req.scope),
    query.graph({ entity: "product_category", fields: ["name", "handle"] }),
  ])
  res.json({
    products,
    categories: categories.length ? categories : CATEGORIES,
    colours: COLOURS,
    sizes: [...SIZES, ONE_SIZE],
  })
}
