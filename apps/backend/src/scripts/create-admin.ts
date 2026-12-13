import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createUserAccountWorkflow } from "@medusajs/medusa/core-flows"

/**
 * Creates the admin user from ADMIN_EMAIL / ADMIN_PASSWORD if it doesn't exist.
 * Used by the Cloud Run migrate job so no password is typed into a shell.
 */
export default async function createAdmin({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const email = process.env.ADMIN_EMAIL
  const password = process.env.ADMIN_PASSWORD
  if (!email || !password) {
    logger.info("ADMIN_EMAIL / ADMIN_PASSWORD not set; skipping admin user.")
    return
  }
  const users = await container.resolve(Modules.USER).listUsers({ email })
  if (users.length) {
    logger.info(`Admin ${email} already exists.`)
    return
  }
  const authService = container.resolve(Modules.AUTH)
  const { success, authIdentity, error } = await authService.register("emailpass", { body: { email, password } })
  if (!success || !authIdentity) {
    throw new Error(`Could not register admin: ${error}`)
  }
  await createUserAccountWorkflow(container).run({ input: { authIdentityId: authIdentity.id, userData: { email } } })
  logger.info(`Admin ${email} created.`)
}
