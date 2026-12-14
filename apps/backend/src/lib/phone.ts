import { MedusaError } from "@medusajs/framework/utils"

export type NormalizedIndianPhone = {
  digits10: string
  e164: string
  msg91Mobile: string
}

/**
 * Normalizes an Indian mobile number (with or without +91 / 91 / 0 / spaces / dashes)
 * to 10-digit national, E.164 (+91XXXXXXXXXX) and MSG91 (91XXXXXXXXXX) formats.
 */
export function normalizeIndianPhone(raw: string): NormalizedIndianPhone {
  const digits = raw.replace(/\D/g, "")
  let digits10 = digits

  if (digits.length === 12 && digits.startsWith("91")) {
    digits10 = digits.slice(2)
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits10 = digits.slice(1)
  }

  if (!/^[6-9][0-9]{9}$/.test(digits10)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Enter a valid 10-digit Indian mobile number."
    )
  }

  return {
    digits10,
    e164: `+91${digits10}`,
    msg91Mobile: `91${digits10}`,
  }
}

export function tryNormalizeDigits10(raw: string | null | undefined): string | null {
  if (!raw) {
    return null
  }
  try {
    return normalizeIndianPhone(raw).digits10
  } catch {
    return null
  }
}
