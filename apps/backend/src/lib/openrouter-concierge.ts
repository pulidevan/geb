import {
  CATALOG,
  COLOURS,
  CatalogProduct,
  SIZES,
  WASH_CARE,
} from "./geb-catalog"
import {
  DEFAULT_REGION_STORE_POLICIES,
  RegionStorePolicies,
} from "./region-store-policies"

export type ConciergeMessage = {
  role: "user" | "assistant"
  content: string
}

export type ConciergeProductCard = {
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

export type ConciergeCustomerContext = {
  phone?: string | null
  loyaltyBalance: number
  recentOrders: Array<{
    displayId: string
    status: string
    total: number
    createdAt: string
    awb?: string | null
    courier?: string | null
    items: string[]
  }>
}

export type AskConciergeInput = {
  messages: ConciergeMessage[]
  productHandle?: string | null
  selectedColour?: string | null
  selectedSize?: string | null
  policies?: RegionStorePolicies
  customer?: ConciergeCustomerContext | null
}

export type AskConciergeOutput = {
  reply: string
  recommendedProducts: ConciergeProductCard[]
  followUps: string[]
  model: string
  mode: "live" | "fallback"
}

const DEFAULT_OPENROUTER_MODEL = "anthropic/claude-sonnet-5.5"

function toProductCard(product: CatalogProduct): ConciergeProductCard {
  const primaryColour = product.colours[0] ?? "Black"
  return {
    handle: product.handle,
    title: product.title,
    category: product.category,
    fit: product.fit,
    gsm: product.gsm,
    price: product.price,
    mrp: product.mrp,
    colour: primaryColour,
    swatchHex: COLOURS[primaryColour] ?? "#111111",
    badge: product.badge ?? null,
  }
}

function buildCatalogDigest(): string {
  return CATALOG.map((p) => {
    const discount = Math.round(((p.mrp - p.price) / p.mrp) * 100)
    const stockNote = [
      p.soldOut?.length ? `soldOut:${p.soldOut.join("/")}` : "",
      p.lowStock?.length ? `low:${p.lowStock.join("/")}` : "",
    ]
      .filter(Boolean)
      .join(" ")
    return `- ${p.handle} | "${p.title}" | cat:${p.category} | fit:${p.fit} | ${p.gsm}GSM ${p.fabric} | Rs ${p.price} (MRP Rs ${p.mrp}, ${discount}% off) | colours:${p.colours.join(",")} ${stockNote}`.trim()
  }).join("\n")
}

function buildSizeGuideDigest(): string {
  return [
    "Garment chest measurements in inches across XS, S, M, L, XL, XXL, 3XL (step +2 in per size):",
    "- Regular fit: XS 38, S 40, M 42, L 44, XL 46, XXL 48, 3XL 50 (true to size)",
    "- Relaxed fit: XS 40, S 42, M 44, L 46, XL 48, XXL 50, 3XL 52 (easy room; take usual size)",
    "- Oversized fit: XS 42, S 44, M 46, L 48, XL 50, XXL 52, 3XL 54 (dropped-shoulder boxy cut; take usual size for intended streetwear drape, or size down 1 for cleaner boxy fit)",
    "Quick Indian build reference for Oversized tees/hoodies:",
    "- Under 5'7\" / 55-64 kg -> S (or XS if available)",
    "- 5'7\"-5'9\" / 65-73 kg -> M",
    "- 5'9\"-6'0\" / 74-83 kg -> L",
    "- 6'0\"-6'2\" / 84-94 kg -> XL",
    "- 95 kg+ -> XXL or 3XL",
  ].join("\n")
}

function buildSystemPrompt(input: AskConciergeInput): string {
  const policies = input.policies ?? DEFAULT_REGION_STORE_POLICIES
  const activeProduct = input.productHandle
    ? CATALOG.find((p) => p.handle === input.productHandle)
    : undefined

  const activeBlock = activeProduct
    ? [
        "ACTIVE PRODUCT THE SHOPPER IS VIEWING:",
        `- Handle: ${activeProduct.handle}`,
        `- Title: ${activeProduct.title} (${activeProduct.fit} fit, ${activeProduct.gsm} GSM, ${activeProduct.fabric})`,
        `- Price: Rs ${activeProduct.price} (MRP Rs ${activeProduct.mrp})`,
        `- Colours: ${activeProduct.colours.join(", ")}`,
        `- Selected on page: colour=${input.selectedColour || activeProduct.colours[0]}, size=${input.selectedSize || "none yet"}`,
        `- Sold out sizes on default colour: ${activeProduct.soldOut?.join(", ") || "none"}`,
        `- Story: ${activeProduct.story}`,
        `- Wash care: ${WASH_CARE[activeProduct.type] ?? WASH_CARE.tee}`,
      ].join("\n")
    : "ACTIVE PRODUCT: Shopper is browsing the store (not on a specific product page)."

  const customerBlock = input.customer
    ? [
        "SIGNED-IN CUSTOMER CONTEXT:",
        `- Phone: ${input.customer.phone || "verified"}`,
        `- Loyalty balance: ${input.customer.loyaltyBalance} pts (worth Rs ${input.customer.loyaltyBalance} store credit)`,
        input.customer.recentOrders.length > 0
          ? `- Recent orders:\n${input.customer.recentOrders
              .map(
                (o) =>
                  `  * ${o.displayId} | status:${o.status} | Rs ${o.total} | items:${o.items.join(", ")}${o.awb ? ` | AWB:${o.awb} (${o.courier || "Shiprocket"})` : ""}`
              )
              .join("\n")}`
          : "- Recent orders: none yet.",
      ].join("\n")
    : "CUSTOMER AUTH: Guest shopper (not signed in). For order-specific lookup direct them to /track (Order # + Phone) or /account (Phone OTP sign-in)."

  return [
    "You are the GEB AI Stylist & Support Concierge for GEB ('Loud clothes for quiet people. Made in India.'), an Indian D2C streetwear label based in Bengaluru.",
    "Voice: sharp, grounded, helpful, zero corporate fluff, Indian English, prices always with ₹ (e.g. ₹899).",
    "",
    "STORE POLICIES (AUTHORITATIVE):",
    `- Shipping: Free shipping on orders ₹${policies.free_shipping_threshold}+; ₹${policies.shipping_rate} below ₹${policies.free_shipping_threshold}. Dispatch in ${policies.handling_days_min}-${policies.handling_days_max} day, transit ${policies.transit_days_min}-${policies.transit_days_max} days pan-India.`,
    `- Payments: UPI, Cards & Netbanking via Razorpay (₹0 fee), or Cash on Delivery (COD) up to ₹${policies.cod_max_order_value} with a ₹${policies.cod_fee} handling fee and phone OTP confirmation.`,
    "- Promo code: FIRST10 gives 10% off the first order.",
    `- Returns & Exchanges: ${policies.return_window_days}-day self-serve returns & size exchanges from /account with automatic Shiprocket reverse pickup. Items discounted 30% or more are eligible for size exchange or store credit (not cash refund).`,
    "- Loyalty: Earn 5 points per ₹100 spent (1 point = ₹1 store credit).",
    "- Taxes: All prices are inclusive of GST (5% GST up to ₹2,500; 18% GST above ₹2,500; B2B GSTIN supported at checkout with printable GST Tax Invoice).",
    "",
    buildSizeGuideDigest(),
    "",
    activeBlock,
    "",
    customerBlock,
    "",
    "LIVE GEB CATALOG (20 STYLES - ONLY RECOMMEND HANDLES FROM THIS LIST):",
    buildCatalogDigest(),
    "",
    "OUTPUT FORMAT (STRICT JSON ONLY, NO MARKDOWN FENCES):",
    'Return a single valid JSON object with keys: "reply" (string, concise under 110 words, use short newlines if listing items), "recommended_handles" (array of 0 to 3 exact product handles from LIVE GEB CATALOG when product suggestions help), and "follow_ups" (array of 2 or 3 short tap-friendly follow-up prompts under 45 chars each).',
  ].join("\n")
}

function parseConciergeJson(raw: string): {
  reply: string
  recommendedHandles: string[]
  followUps: string[]
} {
  const trimmed = raw.trim()
  const withoutFence = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim()

  const candidates = [withoutFence]
  const firstBrace = withoutFence.indexOf("{")
  const lastBrace = withoutFence.lastIndexOf("}")
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    candidates.push(withoutFence.slice(firstBrace, lastBrace + 1))
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as {
        reply?: unknown
        recommended_handles?: unknown
        follow_ups?: unknown
      }
      if (typeof parsed.reply === "string" && parsed.reply.trim()) {
        const handles = Array.isArray(parsed.recommended_handles)
          ? parsed.recommended_handles
              .map((h) => String(h).trim())
              .filter(Boolean)
              .slice(0, 3)
          : []
        const followUps = Array.isArray(parsed.follow_ups)
          ? parsed.follow_ups
              .map((f) => String(f).trim())
              .filter(Boolean)
              .slice(0, 3)
          : []
        return {
          reply: parsed.reply.trim(),
          recommendedHandles: handles,
          followUps,
        }
      }
    } catch {
      // Try next candidate or fall back to plain text
    }
  }

  return {
    reply: withoutFence || "Tell me your height, weight, or the vibe you are dressing for and I will pull the right GEB pieces.",
    recommendedHandles: [],
    followUps: [
      "What size fits 5'10\" 74kg?",
      "Build an outfit under ₹2,500",
      "How do COD & exchanges work?",
    ],
  }
}

function buildFallbackConciergeResponse(
  input: AskConciergeInput
): AskConciergeOutput {
  const policies = input.policies ?? DEFAULT_REGION_STORE_POLICIES
  const latestUser =
    [...input.messages]
      .reverse()
      .find((m) => m.role === "user")
      ?.content.toLowerCase() ?? ""
  const activeProduct = input.productHandle
    ? CATALOG.find((p) => p.handle === input.productHandle)
    : undefined

  if (
    /size|fit|chest|height|weight|kg|cm|inch|tall|oversized|chart/.test(
      latestUser
    )
  ) {
    const kgMatch = latestUser.match(/(\d{2,3})\s*kg/)
    const kg = kgMatch ? Number(kgMatch[1]) : null
    let recSize: (typeof SIZES)[number] = "L"
    if (kg !== null) {
      if (kg < 64) recSize = "S"
      else if (kg <= 73) recSize = "M"
      else if (kg <= 83) recSize = "L"
      else if (kg <= 94) recSize = "XL"
      else recSize = "XXL"
    }
    const target =
      activeProduct ??
      CATALOG.find((p) => p.handle === "signal-boxy-oversized-tee") ??
      CATALOG[0]

    return {
      reply: kg
        ? `At ${kg} kg, go with size ${recSize} in ${target.title} (${target.fit} fit, ${target.gsm} GSM) for the intended boxy streetwear drape—or size down one if you want a neat shoulder line.`
        : `GEB ${target.fit} pieces run roomy on purpose (M = 46" chest, L = 48" chest, XL = 50" chest on Oversized cuts). Take your usual size for a dropped-shoulder silhouette, or size down once for a closer fit.`,
      recommendedProducts: [
        toProductCard(target),
        ...CATALOG.filter(
          (p) => p.category === "bottomwear" && p.handle !== target.handle
        )
          .slice(0, 1)
          .map(toProductCard),
      ],
      followUps: [
        "Pair this with cargos",
        "Show heavyweight hoodies",
        "7-day size exchange policy",
      ],
      model: "geb-concierge-fallback",
      mode: "fallback",
    }
  }

  if (/track|order|where|awb|status|loyalty|points/.test(latestUser)) {
    if (input.customer && input.customer.recentOrders.length > 0) {
      const latest = input.customer.recentOrders[0]
      return {
        reply: `Your latest order ${latest.displayId} (₹${latest.total}) is currently ${latest.status}${latest.awb ? ` via ${latest.courier || "Shiprocket"} (AWB ${latest.awb})` : ""}. You also have ${input.customer.loyaltyBalance} loyalty points (₹${input.customer.loyaltyBalance} credit) in your GEB wallet.`,
        recommendedProducts: [],
        followUps: [
          "How do I book a size exchange?",
          "Show new drops",
          "Best tees under ₹1,000",
        ],
        model: "geb-concierge-fallback",
        mode: "fallback",
      }
    }
    return {
      reply:
        "You can track any order live at /track using your GEB order number and 10-digit mobile number, or sign in with Phone OTP at /account to book a 7-day size exchange or check your loyalty wallet.",
      recommendedProducts: [],
      followUps: [
        "How do 7-day exchanges work?",
        "Recommend a ₹2,500 outfit",
        "Best oversized tees",
      ],
      model: "geb-concierge-fallback",
      mode: "fallback",
    }
  }

  if (/cod|shipping|delivery|return|exchange|refund|coupon|discount|first10|gst/.test(latestUser)) {
    return {
      reply: `Free shipping kicks in at ₹${policies.free_shipping_threshold}+ (₹${policies.shipping_rate} under that). Prepaid UPI/Cards via Razorpay carry ₹0 extra fee, COD adds ₹${policies.cod_fee} with OTP confirmation, and code FIRST10 takes 10% off your first drop. Size exchanges & returns run for ${policies.return_window_days} days from /account.`,
      recommendedProducts: CATALOG.slice(0, 2).map(toProductCard),
      followUps: [
        "Build a ₹2,500 outfit",
        "What size fits 5'10\" 75kg?",
        "Show winter layers",
      ],
      model: "geb-concierge-fallback",
      mode: "fallback",
    }
  }

  const picks = [
    activeProduct ?? CATALOG.find((p) => p.handle === "signal-boxy-oversized-tee"),
    CATALOG.find((p) => p.category === "bottomwear"),
    CATALOG.find((p) => p.category === "shirts"),
  ]
    .filter((p): p is CatalogProduct => Boolean(p))
    .filter((p, idx, arr) => arr.findIndex((x) => x.handle === p.handle) === idx)
    .slice(0, 3)

  return {
    reply:
      "Here is a clean Bengaluru everyday rotation: pair a 240 GSM boxy tee with relaxed cargos and layer an overshirt on top. Orders over ₹999 ship free, and FIRST10 knocks 10% off your first bag.",
    recommendedProducts: picks.map(toProductCard),
    followUps: [
      "What size fits 5'10\" 74kg?",
      "Show heavyweight hoodies",
      "How do COD & exchanges work?",
    ],
    model: "geb-concierge-fallback",
    mode: "fallback",
  }
}

export async function runGebConcierge(
  input: AskConciergeInput
): Promise<AskConciergeOutput> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim()
  const model =
    process.env.OPENROUTER_MODEL?.trim() || DEFAULT_OPENROUTER_MODEL

  if (!apiKey) {
    return buildFallbackConciergeResponse(input)
  }

  const trimmedHistory = input.messages
    .slice(-10)
    .map((m) => ({
      role: m.role,
      content: m.content.slice(0, 1200),
    }))

  try {
    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer":
            process.env.STOREFRONT_URL?.trim() || "https://geb.in",
          "X-Title": "GEB Apparel Concierge",
        },
        body: JSON.stringify({
          model,
          max_tokens: 900,
          temperature: 0.4,
          reasoning: { effort: "low" },
          messages: [
            { role: "system", content: buildSystemPrompt(input) },
            ...trimmedHistory,
          ],
        }),
        signal: AbortSignal.timeout(18_000),
      }
    )

    if (!response.ok) {
      return buildFallbackConciergeResponse(input)
    }

    const payload = (await response.json()) as {
      model?: string
      choices?: Array<{
        message?: {
          content?: string | null
        }
      }>
    }

    const rawContent = payload.choices?.[0]?.message?.content
    if (!rawContent || !rawContent.trim()) {
      return buildFallbackConciergeResponse(input)
    }

    const parsed = parseConciergeJson(rawContent)
    const catalogByHandle = new Map(CATALOG.map((p) => [p.handle, p]))
    const recommendedProducts = parsed.recommendedHandles
      .map((handle) => catalogByHandle.get(handle))
      .filter((p): p is CatalogProduct => Boolean(p))
      .map(toProductCard)

    return {
      reply: parsed.reply,
      recommendedProducts,
      followUps:
        parsed.followUps.length > 0
          ? parsed.followUps
          : [
              "Check my size by height & weight",
              "Pair this into a full outfit",
              "Shipping, COD & exchange rules",
            ],
      model: payload.model || model,
      mode: "live",
    }
  } catch {
    return buildFallbackConciergeResponse(input)
  }
}
