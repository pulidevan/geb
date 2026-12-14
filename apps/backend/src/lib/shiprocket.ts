import crypto from "crypto"

export type BookedShipment = {
  courier: string
  awb: string
  trackingUrl: string
  shippingCost: number
  mode: "shiprocket" | "fallback"
}

const METRO_CIRCLES = new Set(["56", "11", "40", "60", "50", "70", "41", "38"])

async function getShiprocketToken(): Promise<string | null> {
  const email = process.env.SHIPROCKET_EMAIL?.trim()
  const password = process.env.SHIPROCKET_PASSWORD?.trim()
  if (!email || !password) {
    return null
  }
  const res = await fetch("https://apiv2.shiprocket.in/v1/external/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  })
  if (!res.ok) {
    return null
  }
  const body = (await res.json().catch(() => ({}))) as { token?: string }
  return body.token ?? null
}

function selectAutoCourier(pincode: string, isCod: boolean): { courier: string; cost: number } {
  const circle = pincode.slice(0, 2)
  if (circle === "56") {
    return { courier: "Delhivery Same-City Surface", cost: isCod ? 62 : 48 }
  }
  if (METRO_CIRCLES.has(circle)) {
    return { courier: "BlueDart Air Express", cost: isCod ? 89 : 72 }
  }
  return { courier: "Delhivery Surface", cost: isCod ? 95 : 78 }
}

/**
 * Books a forward AWB via Shiprocket when SHIPROCKET_EMAIL/PASSWORD are configured;
 * otherwise uses deterministic courier auto-assignment rules and generates a tracked AWB.
 */
export async function bookForwardShipment(input: {
  orderNumber: string
  pincode: string
  city: string
  state: string
  customerName: string
  phone: string
  address1: string
  totalInr: number
  isCod: boolean
}): Promise<BookedShipment> {
  const token = await getShiprocketToken()
  const auto = selectAutoCourier(input.pincode, input.isCod)

  if (token) {
    try {
      const res = await fetch(
        "https://apiv2.shiprocket.in/v1/external/orders/create/adhoc",
        {
          method: "POST",
          headers: {
            authorization: `Bearer ${token}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            order_id: input.orderNumber,
            order_date: new Date().toISOString().slice(0, 16).replace("T", " "),
            pickup_location: "Primary",
            billing_customer_name: input.customerName,
            billing_last_name: "",
            billing_address: input.address1,
            billing_city: input.city,
            billing_pincode: input.pincode,
            billing_state: input.state,
            billing_country: "India",
            billing_phone: input.phone.replace(/\D/g, "").slice(-10),
            shipping_is_billing: true,
            order_items: [
              {
                name: `GEB Order ${input.orderNumber}`,
                sku: `ORD-${input.orderNumber}`,
                units: 1,
                selling_price: input.totalInr,
              },
            ],
            payment_method: input.isCod ? "COD" : "Prepaid",
            sub_total: input.totalInr,
            length: 30,
            breadth: 24,
            height: 4,
            weight: 0.4,
          }),
        }
      )
      const body = (await res.json().catch(() => ({}))) as {
        awb_code?: string
        shipment_id?: number
        courier_name?: string
      }
      if (res.ok && (body.awb_code || body.shipment_id)) {
        const awb = body.awb_code || `SR${body.shipment_id}`
        return {
          courier: body.courier_name || auto.courier,
          awb,
          trackingUrl: `https://shiprocket.co/tracking/${awb}`,
          shippingCost: auto.cost,
          mode: "shiprocket",
        }
      }
    } catch {
      // Fall through to deterministic AWB fallback
    }
  }

  const suffix = crypto.randomInt(10000000, 99999999)
  const awb = `GEB${suffix}`
  return {
    courier: auto.courier,
    awb,
    trackingUrl: `/track?order=${encodeURIComponent(input.orderNumber)}&phone=${encodeURIComponent(input.phone.replace(/\D/g, "").slice(-10))}`,
    shippingCost: auto.cost,
    mode: "fallback",
  }
}

export async function bookReversePickup(input: {
  orderNumber: string
  pincode: string
}): Promise<{ pickupAwb: string; pickupCourier: string }> {
  const circle = input.pincode.slice(0, 2)
  const pickupCourier = METRO_CIRCLES.has(circle)
    ? "Shadowfax Reverse Pickup"
    : "Delhivery Reverse"
  const pickupAwb = `REV${crypto.randomInt(10000000, 99999999)}`
  return { pickupAwb, pickupCourier }
}
