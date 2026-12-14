import crypto from "crypto"
import type {
  AuthorizePaymentInput,
  AuthorizePaymentOutput,
  CancelPaymentInput,
  CancelPaymentOutput,
  CapturePaymentInput,
  CapturePaymentOutput,
  DeletePaymentInput,
  DeletePaymentOutput,
  GetPaymentStatusInput,
  GetPaymentStatusOutput,
  InitiatePaymentInput,
  InitiatePaymentOutput,
  Logger,
  ProviderWebhookPayload,
  RefundPaymentInput,
  RefundPaymentOutput,
  RetrievePaymentInput,
  RetrievePaymentOutput,
  UpdatePaymentInput,
  UpdatePaymentOutput,
  WebhookActionResult,
} from "@medusajs/framework/types"
import {
  AbstractPaymentProvider,
  MedusaError,
  PaymentActions,
  PaymentSessionStatus,
} from "@medusajs/framework/utils"

export type RazorpayProviderOptions = {
  keyId?: string
  keySecret?: string
  webhookSecret?: string
}

type InjectedDependencies = {
  logger: Logger
}

function toPaise(amountInr: unknown): number {
  return Math.max(100, Math.round(Number(amountInr ?? 0) * 100))
}

function toInr(amountPaise: unknown): number {
  return Math.round(Number(amountPaise ?? 0)) / 100
}

function timingSafeHexEqual(aHex: string, bHex: string): boolean {
  if (!aHex || !bHex || aHex.length !== bHex.length) {
    return false
  }
  try {
    const a = Buffer.from(aHex, "hex")
    const b = Buffer.from(bHex, "hex")
    return a.length === b.length && crypto.timingSafeEqual(a, b)
  } catch {
    return false
  }
}

export class RazorpayPaymentProviderService extends AbstractPaymentProvider<RazorpayProviderOptions> {
  static identifier = "razorpay"

  protected readonly options_: RazorpayProviderOptions
  protected readonly logger_: Logger

  constructor(container: InjectedDependencies, options: RazorpayProviderOptions) {
    // @ts-expect-error AbstractPaymentProvider forwards rest args
    super(...arguments)
    this.options_ = options ?? {}
    this.logger_ = container.logger
  }

  private isLive(): boolean {
    return Boolean(
      this.options_.keyId?.trim() && this.options_.keySecret?.trim()
    )
  }

  private authHeader(): string {
    const token = Buffer.from(
      `${this.options_.keyId!.trim()}:${this.options_.keySecret!.trim()}`
    ).toString("base64")
    return `Basic ${token}`
  }

  private async createGatewayOrder(sessionId: string, amountPaise: number) {
    if (!this.isLive()) {
      const cleanId = sessionId.replace(/[^a-zA-Z0-9]/g, "").slice(-16)
      const rzpOrderId = `order_test_${cleanId || crypto.randomBytes(6).toString("hex")}`
      return {
        id: rzpOrderId,
        data: {
          session_id: sessionId,
          razorpay_order_id: rzpOrderId,
          razorpay_key_id: "rzp_test_geb_fallback",
          amount_paise: amountPaise,
          currency: "INR",
          mode: "fallback",
        },
      }
    }

    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        authorization: this.authHeader(),
        "content-type": "application/json",
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt: sessionId.slice(0, 40),
        notes: { session_id: sessionId },
      }),
    })

    const body = (await response.json().catch(() => ({}))) as {
      id?: string
      error?: { description?: string }
    }

    if (!response.ok || !body.id) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        body.error?.description || "Could not create Razorpay payment order."
      )
    }

    return {
      id: body.id,
      data: {
        session_id: sessionId,
        razorpay_order_id: body.id,
        razorpay_key_id: this.options_.keyId!.trim(),
        amount_paise: amountPaise,
        currency: "INR",
        mode: "razorpay",
      },
    }
  }

  async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    const sessionId =
      typeof input.data?.session_id === "string"
        ? input.data.session_id
        : crypto.randomUUID()
    const amountPaise = toPaise(input.amount)
    return this.createGatewayOrder(sessionId, amountPaise)
  }

  async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    const data = (input.data ?? {}) as Record<string, unknown>
    const nextAmountPaise = toPaise(input.amount)
    const prevAmountPaise = Number(data.amount_paise ?? 0)
    const alreadyVerified = Boolean(
      data.verified || data.fallback_confirmed || data.razorpay_signature
    )

    if (!alreadyVerified && prevAmountPaise && prevAmountPaise !== nextAmountPaise) {
      const sessionId =
        typeof data.session_id === "string" ? data.session_id : crypto.randomUUID()
      const refreshed = await this.createGatewayOrder(sessionId, nextAmountPaise)
      return { data: { ...data, ...refreshed.data } }
    }

    return { data: { ...data, amount_paise: nextAmountPaise || prevAmountPaise } }
  }

  async authorizePayment(input: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
    const data = (input.data ?? {}) as Record<string, unknown>

    if (data.webhook_verified === true || data.verified === true) {
      return {
        status: PaymentSessionStatus.CAPTURED,
        data: {
          ...data,
          verified: true,
          captured_at:
            typeof data.captured_at === "string"
              ? data.captured_at
              : new Date().toISOString(),
        },
      }
    }

    if (data.mode === "fallback") {
      if (data.fallback_confirmed === true) {
        return {
          status: PaymentSessionStatus.CAPTURED,
          data: {
            ...data,
            verified: true,
            razorpay_payment_id:
              typeof data.razorpay_payment_id === "string" && data.razorpay_payment_id
                ? data.razorpay_payment_id
                : `pay_test_${Date.now()}`,
            captured_at: new Date().toISOString(),
          },
        }
      }
      return {
        status: PaymentSessionStatus.PENDING,
        data,
      }
    }

    const expectedOrderId =
      typeof data.razorpay_order_id === "string" ? data.razorpay_order_id : ""
    const paymentId =
      typeof data.razorpay_payment_id === "string" ? data.razorpay_payment_id : ""
    const signature =
      typeof data.razorpay_signature === "string" ? data.razorpay_signature : ""

    if (!expectedOrderId || !paymentId || !signature || !this.options_.keySecret) {
      return {
        status: PaymentSessionStatus.PENDING,
        data,
      }
    }

    const expectedSig = crypto
      .createHmac("sha256", this.options_.keySecret.trim())
      .update(`${expectedOrderId}|${paymentId}`)
      .digest("hex")

    if (!timingSafeHexEqual(signature, expectedSig)) {
      throw new MedusaError(
        MedusaError.Types.PAYMENT_AUTHORIZATION_ERROR,
        "Razorpay payment signature verification failed."
      )
    }

    return {
      status: PaymentSessionStatus.CAPTURED,
      data: {
        ...data,
        verified: true,
        captured_at: new Date().toISOString(),
      },
    }
  }

  async capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput> {
    const data = (input.data ?? {}) as Record<string, unknown>
    return {
      data: {
        ...data,
        captured_at:
          typeof data.captured_at === "string"
            ? data.captured_at
            : new Date().toISOString(),
      },
    }
  }

  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    const data = (input.data ?? {}) as Record<string, unknown>
    const amountPaise = toPaise(input.amount)
    const paymentId =
      typeof data.razorpay_payment_id === "string" ? data.razorpay_payment_id : ""

    if (!this.isLive() || data.mode === "fallback") {
      return {
        data: {
          ...data,
          last_refund_id: `rfnd_test_${Date.now()}`,
          last_refund_paise: amountPaise,
        },
      }
    }

    if (!paymentId) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Cannot refund Razorpay payment without razorpay_payment_id."
      )
    }

    const response = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`,
      {
        method: "POST",
        headers: {
          authorization: this.authHeader(),
          "content-type": "application/json",
        },
        body: JSON.stringify({ amount: amountPaise }),
      }
    )

    const body = (await response.json().catch(() => ({}))) as {
      id?: string
      error?: { description?: string }
    }

    if (!response.ok || !body.id) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        body.error?.description || "Razorpay refund failed."
      )
    }

    return {
      data: {
        ...data,
        last_refund_id: body.id,
        last_refund_paise: amountPaise,
      },
    }
  }

  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    return {
      data: {
        ...(input.data ?? {}),
        canceled_at: new Date().toISOString(),
      },
    }
  }

  async deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
    return { data: input.data ?? {} }
  }

  async retrievePayment(input: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
    return { data: input.data ?? {} }
  }

  async getPaymentStatus(
    input: GetPaymentStatusInput
  ): Promise<GetPaymentStatusOutput> {
    const data = (input.data ?? {}) as Record<string, unknown>
    if (data.canceled_at) {
      return { status: PaymentSessionStatus.CANCELED }
    }
    if (data.captured_at || data.verified) {
      return { status: PaymentSessionStatus.CAPTURED }
    }
    return { status: PaymentSessionStatus.PENDING }
  }

  async getWebhookActionAndData(
    payload: ProviderWebhookPayload["payload"]
  ): Promise<WebhookActionResult> {
    const headers = payload.headers ?? {}
    const signatureHeader = headers["x-razorpay-signature"]
    const signature = Array.isArray(signatureHeader)
      ? signatureHeader[0]
      : signatureHeader

    const secret =
      this.options_.webhookSecret?.trim() ||
      this.options_.keySecret?.trim() ||
      "geb_test_webhook_secret"

    const rawBuffer = Buffer.isBuffer(payload.rawData)
      ? payload.rawData
      : typeof payload.rawData === "string"
        ? Buffer.from(payload.rawData)
        : Buffer.from(JSON.stringify(payload.data ?? {}))

    if (!signature) {
      this.logger_.warn("Razorpay webhook missing x-razorpay-signature header")
      return { action: PaymentActions.FAILED }
    }

    const expected = crypto
      .createHmac("sha256", secret)
      .update(rawBuffer)
      .digest("hex")

    if (!timingSafeHexEqual(signature, expected)) {
      this.logger_.warn("Razorpay webhook signature mismatch")
      return { action: PaymentActions.FAILED }
    }

    const body = (payload.data ?? {}) as {
      event?: string
      payload?: {
        payment?: {
          entity?: {
            amount?: number
            notes?: { session_id?: string }
          }
        }
        order?: {
          entity?: {
            amount?: number
            notes?: { session_id?: string }
          }
        }
      }
    }

    const paymentEntity = body.payload?.payment?.entity
    const orderEntity = body.payload?.order?.entity
    const sessionId =
      paymentEntity?.notes?.session_id || orderEntity?.notes?.session_id
    const amountInr = toInr(paymentEntity?.amount ?? orderEntity?.amount ?? 0)

    if (!sessionId) {
      return { action: PaymentActions.NOT_SUPPORTED }
    }

    if (body.event === "payment.captured" || body.event === "order.paid") {
      return {
        action: PaymentActions.SUCCESSFUL,
        data: { session_id: sessionId, amount: amountInr },
      }
    }

    if (body.event === "payment.authorized") {
      return {
        action: PaymentActions.AUTHORIZED,
        data: { session_id: sessionId, amount: amountInr },
      }
    }

    if (body.event === "payment.failed") {
      return {
        action: PaymentActions.FAILED,
        data: { session_id: sessionId, amount: amountInr },
      }
    }

    return { action: PaymentActions.NOT_SUPPORTED }
  }
}

export default RazorpayPaymentProviderService
