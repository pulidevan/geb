"use server"

import { MEDUSA_BACKEND_URL } from "../medusa"
import { getCustomerToken } from "./auth"

export type ConciergeChatTurn = {
  role: "user" | "assistant"
  content: string
}

export type ConciergeRecommendedProduct = {
  handle: string
  title: string
  category: string
  fit: string
  gsm: number
  price: number
  mrp: number
  colour: string
  swatchHex: string
  badge: string | null
}

export type ConciergeReply = {
  reply: string
  recommendedProducts: ConciergeRecommendedProduct[]
  followUps: string[]
  model: string
  mode: "live" | "fallback"
}

export async function askConciergeAction(input: {
  messages: ConciergeChatTurn[]
  productHandle?: string | null
  selectedColour?: string | null
  selectedSize?: string | null
}): Promise<ConciergeReply> {
  const token = await getCustomerToken()
  const headers: Record<string, string> = {
    "content-type": "application/json",
    accept: "application/json",
  }
  if (process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY) {
    headers["x-publishable-api-key"] = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
  }
  if (token) {
    headers.authorization = `Bearer ${token}`
  }

  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/ai/concierge`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        messages: input.messages.slice(-12),
        product_handle: input.productHandle ?? null,
        selected_colour: input.selectedColour ?? null,
        selected_size: input.selectedSize ?? null,
      }),
      cache: "no-store",
    })

    if (!res.ok) {
      throw new Error(`Concierge HTTP ${res.status}`)
    }

    return (await res.json()) as ConciergeReply
  } catch {
    return {
      reply:
        "I hit a brief connection snag reaching the GEB styling desk. Tell me your height and weight for a quick size check, or check /track for live shipment updates.",
      recommendedProducts: [],
      followUps: [
        "What size fits 5'10\" 74kg?",
        "Build an outfit under ₹2,500",
        "How do COD & exchanges work?",
      ],
      model: "geb-concierge-offline",
      mode: "fallback",
    }
  }
}
