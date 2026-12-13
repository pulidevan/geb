import type { ExecArgs } from "@medusajs/framework/types"
import { seedCatalog } from "../lib/seed-catalog"

/**
 * Re-runnable catalog seed: `pnpm backend:seed`.
 * The store, region and warehouse are created by the initial-data-seed
 * migration script on the first `medusa db:migrate`.
 */
export default async function seed({ container }: ExecArgs) {
  await seedCatalog(container)
}
