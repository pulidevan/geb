import crypto from "crypto"
import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
  generateJwtToken,
} from "@medusajs/framework/utils"
import { createCustomersWorkflow, transferCartCustomerWorkflow } from "@medusajs/medusa/core-flows"
import { verifyOtpCodeHash } from "./msg91"
import { normalizeIndianPhone, tryNormalizeDigits10 } from "./phone"
import { PHONE_OTP_MODULE } from "../modules/phone-otp"
import type PhoneOtpModuleService from "../modules/phone-otp/service"

const MAX_VERIFY_ATTEMPTS = 5

export async function consumePhoneOtpChallenge(
  container: MedusaContainer,
  input: { phone: string; code: string; purpose: "login" | "cod" }
): Promise<{ e164: string; digits10: string }> {
  const { e164, digits10 } = normalizeIndianPhone(input.phone)
  const code = input.code.trim()
  if (!/^[0-9]{6}$/.test(code)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter the 6-digit OTP.")
  }

  const config = container.resolve(ContainerRegistrationKeys.CONFIG_MODULE)
  const rawSecret = config.projectConfig.http.jwtSecret
  const secret =
    typeof rawSecret === "string" && rawSecret
      ? rawSecret
      : process.env.JWT_SECRET || "supersecret"
  const otpService = container.resolve<PhoneOtpModuleService>(PHONE_OTP_MODULE)

  const challenges = await otpService.listPhoneOtpChallenges(
    { phone: e164, purpose: input.purpose },
    { order: { created_at: "DESC" }, take: 5 }
  )

  const latest = challenges.find((c) => !c.consumed_at)
  if (!latest) {
    throw new MedusaError(
      MedusaError.Types.UNAUTHORIZED,
      "No active OTP found for this number. Request a new OTP."
    )
  }

  const now = new Date()
  if (new Date(latest.expires_at).getTime() <= now.getTime()) {
    throw new MedusaError(
      MedusaError.Types.UNAUTHORIZED,
      "That OTP expired. Tap Resend OTP for a fresh code."
    )
  }

  if ((latest.attempts ?? 0) >= MAX_VERIFY_ATTEMPTS) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Too many wrong OTP attempts. Request a new OTP."
    )
  }

  const valid = verifyOtpCodeHash(e164, input.purpose, code, latest.code_hash, secret)
  if (!valid) {
    await otpService.updatePhoneOtpChallenges({
      id: latest.id,
      attempts: (latest.attempts ?? 0) + 1,
    })
    throw new MedusaError(
      MedusaError.Types.UNAUTHORIZED,
      "Incorrect OTP. Check the 6-digit code and try again."
    )
  }

  await otpService.updatePhoneOtpChallenges({
    id: latest.id,
    consumed_at: now,
  })

  return { e164, digits10 }
}

export type PhoneSessionResult = {
  token: string
  customer: {
    id: string
    phone: string | null
    email: string | null
    first_name: string | null
    last_name: string | null
    metadata: Record<string, unknown> | null
  }
}

/**
 * Ensures a registered Medusa Customer + AuthIdentity exist for a verified Indian phone,
 * merges guest orders placed with that phone number, optionally transfers the active cart,
 * and returns a Medusa customer JWT token.
 */
export async function ensureVerifiedPhoneCustomerSession(
  container: MedusaContainer,
  input: {
    phone: string
    first_name?: string | null
    last_name?: string | null
    email?: string | null
    cart_id?: string | null
  }
): Promise<PhoneSessionResult> {
  const { e164, digits10 } = normalizeIndianPhone(input.phone)
  const authModule = container.resolve(Modules.AUTH)
  const customerModule = container.resolve(Modules.CUSTOMER)
  const orderModule = container.resolve(Modules.ORDER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const config = container.resolve(ContainerRegistrationKeys.CONFIG_MODULE)
  const { http } = config.projectConfig
  const secret =
    typeof http.jwtSecret === "string" && http.jwtSecret
      ? http.jwtSecret
      : process.env.JWT_SECRET || "supersecret"

  const internalProof = crypto
    .createHmac("sha256", secret)
    .update(`phone-otp-verified:${e164}`)
    .digest("hex")

  const authRes = await authModule.authenticate("phone-otp", {
    body: { phone: e164, internal_proof: internalProof },
  })

  if (!authRes.success || !authRes.authIdentity) {
    throw new MedusaError(
      MedusaError.Types.UNAUTHORIZED,
      authRes.error || "Could not create phone authentication identity."
    )
  }

  let authIdentity = authRes.authIdentity
  const existingCustomerId =
    typeof authIdentity.app_metadata?.customer_id === "string"
      ? authIdentity.app_metadata.customer_id
      : null

  let customer = existingCustomerId
    ? await customerModule.retrieveCustomer(existingCustomerId).catch(() => null)
    : null

  if (!customer) {
    const { data: matchingRows } = await query.graph({
      entity: "customer",
      fields: ["id"],
      filters: { phone: [e164, digits10], has_account: true },
    })
    const firstId = matchingRows?.[0]?.id
    customer = firstId
      ? await customerModule.retrieveCustomer(firstId).catch(() => null)
      : null
  }

  const cleanEmail = input.email?.trim().toLowerCase() || undefined
  const cleanFirst = input.first_name?.trim() || undefined
  const cleanLast = input.last_name?.trim() || undefined

  if (!customer) {
    // synthetic unique fallback email only if none provided is NOT needed because Medusa 2.23 allows null email;
    // keep email undefined unless the customer supplied one and no registered account already owns it.
    let emailToSet = cleanEmail
    if (emailToSet) {
      const emailTaken = await customerModule.listCustomers(
        { email: emailToSet, has_account: true },
        { take: 1 }
      )
      if (emailTaken.length > 0) {
        emailToSet = undefined
      }
    }

    const { result: created } = await createCustomersWorkflow(container).run({
      input: {
        customersData: [
          {
            phone: e164,
            email: emailToSet,
            first_name: cleanFirst,
            last_name: cleanLast,
            has_account: true,
            created_by: authIdentity.id,
            metadata: {
              phone_verified: true,
              phone_verified_at: new Date().toISOString(),
            },
          },
        ],
      },
    })
    customer = created[0]
  } else {
    const patch: Record<string, unknown> = {}
    if (!customer.phone) {
      patch.phone = e164
    }
    if (!customer.first_name && cleanFirst) {
      patch.first_name = cleanFirst
    }
    if (!customer.last_name && cleanLast) {
      patch.last_name = cleanLast
    }
    if (!customer.email && cleanEmail) {
      const emailTaken = await customerModule.listCustomers(
        { email: cleanEmail, has_account: true },
        { take: 1 }
      )
      if (!emailTaken.length) {
        patch.email = cleanEmail
      }
    }
    if (Object.keys(patch).length > 0) {
      customer = await customerModule.updateCustomers(customer.id, patch)
    }
  }

  if (authIdentity.app_metadata?.customer_id !== customer.id) {
    authIdentity = await authModule.updateAuthIdentities({
      id: authIdentity.id,
      app_metadata: {
        ...(authIdentity.app_metadata ?? {}),
        customer_id: customer.id,
      },
    })
  }

  // Merge guest orders whose shipping phone matches this verified phone number.
  try {
    const { data: recentOrders } = await query.graph({
      entity: "order",
      fields: ["id", "customer_id", "shipping_address.phone"],
    })
    const orphanOrderIds = (recentOrders ?? [])
      .filter((o) => {
        if (o.customer_id === customer!.id) {
          return false
        }
        return tryNormalizeDigits10(o.shipping_address?.phone) === digits10
      })
      .map((o) => o.id)

    for (const orderId of orphanOrderIds) {
      await orderModule.updateOrders(orderId, { customer_id: customer.id })
    }
  } catch {
    // Non-fatal if no orders exist yet.
  }

  // Transfer active cart to this customer if cart_id was provided.
  if (input.cart_id) {
    try {
      await transferCartCustomerWorkflow(container).run({
        input: {
          id: input.cart_id,
          customer_id: customer.id,
        },
      })
    } catch {
      // Ignore if cart is already completed or missing.
    }
  }

  const token = generateJwtToken(
    {
      actor_id: customer.id,
      actor_type: "customer",
      auth_identity_id: authIdentity.id,
      auth_provider: "phone-otp",
      mfa_enabled: false,
      mfa_challenge_completed_at: null,
      app_metadata: {
        ...(authIdentity.app_metadata ?? {}),
        customer_id: customer.id,
      },
      user_metadata: { phone: e164 },
    },
    {
      secret,
      expiresIn: http.jwtExpiresIn ?? "30d",
      jwtOptions: http.jwtOptions,
    }
  )

  return {
    token,
    customer: {
      id: customer.id,
      phone: customer.phone ?? e164,
      email: customer.email ?? null,
      first_name: customer.first_name ?? null,
      last_name: customer.last_name ?? null,
      metadata: (customer.metadata as Record<string, unknown> | null) ?? null,
    },
  }
}
