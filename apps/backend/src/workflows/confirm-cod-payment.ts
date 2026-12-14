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
import { normalizeIndianPhone, tryNormalizeDigits10 } from "../lib/phone"
import {
  consumePhoneOtpChallenge,
  ensureVerifiedPhoneCustomerSession,
  type PhoneSessionResult,
} from "../lib/phone-customer"

export type ConfirmCodPaymentInput = {
  cart_id: string
  session_id: string
  phone: string
  code?: string | null
  first_name?: string | null
  last_name?: string | null
  email?: string | null
  authenticated_customer_id?: string | null
}

export type ConfirmCodPaymentOutput = {
  order: PublicOrderView
  token: string
  customer: PhoneSessionResult["customer"]
}

const NO_COD_CIRCLES = new Set(["18", "19", "79", "74", "99"])

const confirmCodAndCompleteCartStep = createStep(
  "confirm-cod-and-complete-cart",
  async (input: ConfirmCodPaymentInput, { container }) => {
    const { e164, digits10 } = normalizeIndianPhone(input.phone)
    const customerModule = container.resolve(Modules.CUSTOMER)
    const paymentModule = container.resolve(Modules.PAYMENT)
    const query = container.resolve(ContainerRegistrationKeys.QUERY)

    // Validate cart COD eligibility (pincode circle & max COD order value).
    const { data: carts } = await query.graph({
      entity: "cart",
      fields: [
        "id",
        "total",
        "completed_at",
        "shipping_address.postal_code",
        "region.metadata",
      ],
      filters: { id: input.cart_id },
    })
    const cart = carts?.[0]
    if (!cart || cart.completed_at) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Your checkout session has expired or was already placed."
      )
    }

    const postalCode = String(cart.shipping_address?.postal_code ?? "")
    if (!/^[1-9][0-9]{5}$/.test(postalCode)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Add a valid 6-digit Indian PIN code before choosing Cash on Delivery."
      )
    }

    if (NO_COD_CIRCLES.has(postalCode.slice(0, 2))) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Cash on Delivery is not serviceable for this PIN code. Please pay via UPI or card."
      )
    }

    const regionMeta = (cart.region?.metadata ?? {}) as Record<string, unknown>
    if (regionMeta.cod_enabled === false) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Cash on Delivery is currently disabled."
      )
    }

    const maxCodValue = Number(regionMeta.cod_max_order_value ?? 10000)
    if (Number(cart.total ?? 0) > maxCodValue) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `Cash on Delivery is available on orders up to Rs ${maxCodValue}. Please use UPI or card.`
      )
    }

    // Check if authenticated customer already verified this phone number.
    let alreadyPhoneVerified = false
    if (input.authenticated_customer_id) {
      const authedCustomer = await customerModule
        .retrieveCustomer(input.authenticated_customer_id)
        .catch(() => null)
      if (
        authedCustomer &&
        tryNormalizeDigits10(authedCustomer.phone) === digits10
      ) {
        alreadyPhoneVerified = true
      }
    }

    if (!alreadyPhoneVerified) {
      if (!input.code) {
        throw new MedusaError(
          MedusaError.Types.UNAUTHORIZED,
          "Verify the 6-digit OTP sent to your mobile number to confirm Cash on Delivery."
        )
      }
      await consumePhoneOtpChallenge(container, {
        phone: e164,
        code: input.code,
        purpose: "cod",
      })
    }

    // Silently create or link the customer account from the verified phone and attach the cart.
    const sessionResult = await ensureVerifiedPhoneCustomerSession(container, {
      phone: e164,
      first_name: input.first_name,
      last_name: input.last_name,
      email: input.email,
      cart_id: input.cart_id,
    })

    const paymentSession = await paymentModule.retrievePaymentSession(
      input.session_id
    )
    await paymentModule.updatePaymentSession({
      id: paymentSession.id,
      currency_code: paymentSession.currency_code,
      amount: paymentSession.amount,
      data: {
        ...(paymentSession.data ?? {}),
        cod_otp_verified: true,
        verified_phone: e164,
      },
    })

    await paymentModule.authorizePaymentSession(paymentSession.id, {})

    const { result } = await completeCartWorkflow(container).run({
      input: { id: input.cart_id },
    })

    const order = await retrievePublicOrderById(container, result.id)
    return new StepResponse<ConfirmCodPaymentOutput>({
      order,
      token: sessionResult.token,
      customer: sessionResult.customer,
    })
  }
)

export const confirmCodPaymentWorkflowId = "confirm-cod-payment-workflow"

export const confirmCodPaymentWorkflow = createWorkflow(
  confirmCodPaymentWorkflowId,
  (input: ConfirmCodPaymentInput) => {
    const result = confirmCodAndCompleteCartStep(input)
    return new WorkflowResponse(result)
  }
)
