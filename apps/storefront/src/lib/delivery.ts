import { addBusinessDays } from "./format"

/**
 * Pincode serviceability and delivery-date estimate.
 *
 * Phase 1 stub: zones are derived from the first two digits of the PIN
 * (postal circle) and the warehouse in Bengaluru (560xxx). Phase 3 replaces
 * this with Shiprocket's serviceability API (cached per pincode), keeping the
 * same return shape.
 */
export type DeliveryEstimate =
  | {
      serviceable: true
      pincode: string
      city: string
      minDays: number
      maxDays: number
      earliest: string
      latest: string
      cod: boolean
    }
  | { serviceable: false; pincode: string; reason: string }

const METROS: Record<string, string> = {
  "56": "Bengaluru",
  "11": "Delhi NCR",
  "40": "Mumbai",
  "60": "Chennai",
  "50": "Hyderabad",
  "70": "Kolkata",
  "41": "Pune",
  "38": "Ahmedabad",
}

// Remote circles where COD is off in the stub (J&K / Ladakh, North-East, Andaman).
const NO_COD = ["18", "19", "79", "74"]

export function estimateDelivery(pincode: string, now = new Date()): DeliveryEstimate {
  if (!/^[1-9][0-9]{5}$/.test(pincode)) {
    return { serviceable: false, pincode, reason: "That doesn't look like a 6-digit PIN code." }
  }
  const circle = pincode.slice(0, 2)
  if (circle === "99") {
    return { serviceable: false, pincode, reason: "We don't deliver here yet. Message us on WhatsApp and we'll sort it." }
  }
  const sameCity = circle === "56"
  const metro = METROS[circle]
  const [minDays, maxDays] = sameCity ? [1, 2] : metro ? [2, 4] : NO_COD.includes(circle) ? [5, 8] : [3, 6]
  const cutoffPassed = now.getHours() >= 14
  const start = cutoffPassed ? addBusinessDays(now, 1) : now
  return {
    serviceable: true,
    pincode,
    city: metro ?? "your area",
    minDays,
    maxDays,
    earliest: addBusinessDays(start, minDays).toISOString(),
    latest: addBusinessDays(start, maxDays).toISOString(),
    cod: !NO_COD.includes(circle),
  }
}
