import type { MedusaContainer } from "@medusajs/framework/types"
import { GEB_OPS_MODULE } from "../modules/geb-ops"
import type GebOpsModuleService from "../modules/geb-ops/service"

/**
 * Sends outbound WhatsApp (Meta Cloud API) and Email (Resend) notifications when
 * WHATSAPP_TOKEN / RESEND_API_KEY are configured, and records every message in
 * `geb_message_log` for the CRM timeline.
 */
export async function sendGebNotification(
  container: MedusaContainer,
  input: {
    recipient: string
    channel: "whatsapp" | "email"
    template: string
    orderId?: string | null
    textBody: string
    subject?: string
  }
): Promise<{ status: "sent" | "logged_fallback" }> {
  const ops = container.resolve<GebOpsModuleService>(GEB_OPS_MODULE)
  let status: "sent" | "logged_fallback" = "logged_fallback"

  if (input.channel === "whatsapp") {
    const waToken = process.env.WHATSAPP_TOKEN?.trim()
    const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
    const digits = input.recipient.replace(/\D/g, "")
    const to = digits.length === 10 ? `91${digits}` : digits

    if (waToken && waPhoneId && to) {
      const res = await fetch(
        `https://graph.facebook.com/v20.0/${encodeURIComponent(waPhoneId)}/messages`,
        {
          method: "POST",
          headers: {
            authorization: `Bearer ${waToken}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to,
            type: "text",
            text: { body: input.textBody },
          }),
        }
      ).catch(() => null)

      if (res?.ok) {
        status = "sent"
      }
    }
  } else if (input.channel === "email") {
    const resendKey = process.env.RESEND_API_KEY?.trim()
    if (resendKey && input.recipient.includes("@")) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          authorization: `Bearer ${resendKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          from: "GEB <orders@geb.in>",
          to: [input.recipient],
          subject: input.subject || "Update from GEB",
          text: input.textBody,
        }),
      }).catch(() => null)

      if (res?.ok) {
        status = "sent"
      }
    }
  }

  await ops.createMessageLogs({
    recipient: input.recipient,
    channel: input.channel,
    template: input.template,
    status,
    order_id: input.orderId ?? null,
    payload: {
      subject: input.subject ?? null,
      preview: input.textBody.slice(0, 240),
    },
  })

  return { status }
}
