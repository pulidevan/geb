import crypto from "crypto"
import { MedusaError } from "@medusajs/framework/utils"

export type OtpDeliveryResult =
  | { mode: "msg91" }
  | { mode: "fallback"; devOtp: string }

export function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 1000000))
}

export function hashOtpCode(
  phoneE164: string,
  purpose: string,
  code: string,
  secret: string
): string {
  return crypto
    .createHmac("sha256", secret)
    .update(`${phoneE164}:${purpose}:${code.trim()}`)
    .digest("hex")
}

export function verifyOtpCodeHash(
  phoneE164: string,
  purpose: string,
  code: string,
  expectedHash: string,
  secret: string
): boolean {
  const actual = Buffer.from(hashOtpCode(phoneE164, purpose, code, secret), "hex")
  const expected = Buffer.from(expectedHash, "hex")
  if (actual.length !== expected.length) {
    return false
  }
  return crypto.timingSafeEqual(actual, expected)
}

/**
 * Sends a 6-digit OTP via MSG91 v5 OTP API when MSG91_AUTH_KEY is configured.
 * Falls back automatically to dev/test mode when MSG91_AUTH_KEY is unset.
 */
export async function deliverPhoneOtp(input: {
  msg91Mobile: string
  code: string
}): Promise<OtpDeliveryResult> {
  const authKey = process.env.MSG91_AUTH_KEY?.trim()
  const templateId = process.env.MSG91_OTP_TEMPLATE_ID?.trim()

  if (!authKey) {
    return { mode: "fallback", devOtp: input.code }
  }

  const payload: Record<string, unknown> = {
    mobile: input.msg91Mobile,
    otp: input.code,
    otp_expiry: 5,
  }
  if (templateId) {
    payload.template_id = templateId
  }

  const response = await fetch("https://control.msg91.com/api/v5/otp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json",
      authkey: authKey,
    },
    body: JSON.stringify(payload),
  })

  const body = (await response.json().catch(() => ({}))) as {
    type?: string
    message?: string
  }

  if (!response.ok || body.type === "error") {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      body.message || "Could not send SMS OTP via MSG91. Please try again."
    )
  }

  return { mode: "msg91" }
}
