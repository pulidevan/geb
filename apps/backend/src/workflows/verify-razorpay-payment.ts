import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import {
  StepResponse,
  WorkflowResponse,
  createStep,
  createWorkflow,
} from "@medusajs/framework/workflows-sdk"
import { completeCartWorkflow } from "@medusajs/medusa/core-flows"
import { retrievePublicOrderById, type PublicOrderView } from "../lib/order-view"

export type VerifyRazorpayPaymentInput = {
  cart_id: string
  session_id: string
  razorpay_order_id: string
  razorpay_payment_id?: string | null
  razorpay_signature?: string | null
  payment_method?: string | null
}

export type VerifyRazorpayPaymentOutput = {
  order: PublicOrderView
}

const verifyRazorpayAndCompleteCartStep = createStep(
  "verify-razorpay-and-complete-cart",
  async (input: VerifyRazorpayPaymentInput, { container }) => {
    const paymentModule = container.resolve(Modules.PAYMENT)
    const query = container.resolve(ContainerRegistrationKeys.QUERY)

    // Idempotency: if a webhook already completed this cart, return the existing order.
    const { data: existingLinks } = await query.graph({
      entity: "order_cart",
      fields: ["order_id"],
      filters: { cart_id: input.cart_id },
    })
    if (existingLinks?.[0]?.order_id) {
      const existingOrder = await retrievePublicOrderById(
        container,
        existingLinks[0].order_id
      )
      return new StepResponse<VerifyRazorpayPaymentOutput>({ order: existingOrder })
    }

    const session = await paymentModule.retrievePaymentSession(input.session_id)
    const sessionData = (session.data ?? {}) as Record<string, unknown>

    if (
      typeof sessionData.razorpay_order_id === "string" &&
      sessionData.razorpay_order_id !== input.razorpay_order_id
    ) {
      throw new MedusaError(
        MedusaError.Types.PAYMENT_AUTHORIZATION_ERROR,
        "Razorpay order ID does not match the active checkout session."
      )
    }

    const isFallback = sessionData.mode === "fallback"

    await paymentModule.updatePaymentSession({
      id: session.id,
      currency_code: session.currency_code,
      amount: session.amount,
      data: {
        ...sessionData,
        razorpay_order_id: input.razorpay_order_id,
        ...(input.razorpay_payment_id
          ? { razorpay_payment_id: input.razorpay_payment_id }
          : {}),
        ...(input.razorpay_signature
          ? { razorpay_signature: input.razorpay_signature }
          : {}),
        payment_method: input.payment_method ?? "upi",
        ...(isFallback ? { fallback_confirmed: true } : {}),
      },
    })

    const authorized = await paymentModule.authorizePaymentSession(session.id, {})
    if (!authorized) {
      throw new MedusaError(
        MedusaError.Types.PAYMENT_AUTHORIZATION_ERROR,
        "Payment verification is still pending. Please try again."
      )
    }

    const { result } = await completeCartWorkflow(container).run({
      input: { id: input.cart_id },
    })

    const order = await retrievePublicOrderById(container, result.id)
    return new StepResponse<VerifyRazorpayPaymentOutput>({ order })
  }
)

export const verifyRazorpayPaymentWorkflowId = "verify-razorpay-payment-workflow"

export const verifyRazorpayPaymentWorkflow = createWorkflow(
  verifyRazorpayPaymentWorkflowId,
  (input: VerifyRazorpayPaymentInput) => {
    const result = verifyRazorpayAndCompleteCartStep(input)
    return new WorkflowResponse(result)
  }
)
