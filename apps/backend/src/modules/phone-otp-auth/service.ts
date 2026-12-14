import crypto from "crypto"
import type {
  AuthenticationInput,
  AuthenticationResponse,
  AuthIdentityProviderService,
} from "@medusajs/framework/types"
import { AbstractAuthModuleProvider, MedusaError } from "@medusajs/framework/utils"

export class PhoneOtpAuthService extends AbstractAuthModuleProvider {
  static identifier = "phone-otp"
  static DISPLAY_NAME = "Phone OTP Authentication"

  async authenticate(
    userData: AuthenticationInput,
    authIdentityService: AuthIdentityProviderService
  ): Promise<AuthenticationResponse> {
    const body = (userData.body ?? {}) as Record<string, unknown>
    const phone = typeof body.phone === "string" ? body.phone.trim() : ""
    const proof = typeof body.internal_proof === "string" ? body.internal_proof : ""
    const secret = process.env.JWT_SECRET || "supersecret"

    if (!phone || !proof) {
      return {
        success: false,
        error: "Use /store/auth/otp/send and /store/auth/otp/verify to sign in with OTP.",
      }
    }

    const expected = crypto
      .createHmac("sha256", secret)
      .update(`phone-otp-verified:${phone}`)
      .digest("hex")

    const a = Buffer.from(proof)
    const b = Buffer.from(expected)
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { success: false, error: "Invalid OTP verification proof." }
    }

    try {
      const existing = await authIdentityService.retrieve({ entity_id: phone })
      return { success: true, authIdentity: existing }
    } catch (error) {
      if (error instanceof MedusaError && error.type === MedusaError.Types.NOT_FOUND) {
        const created = await authIdentityService.create({
          entity_id: phone,
          user_metadata: { phone },
        })
        return { success: true, authIdentity: created }
      }
      const message = error instanceof Error ? error.message : "Authentication failed"
      return { success: false, error: message }
    }
  }

  async register(
    userData: AuthenticationInput,
    authIdentityService: AuthIdentityProviderService
  ): Promise<AuthenticationResponse> {
    return this.authenticate(userData, authIdentityService)
  }
}

export default PhoneOtpAuthService
