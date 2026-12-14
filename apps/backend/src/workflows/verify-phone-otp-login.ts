import {
  StepResponse,
  WorkflowResponse,
  createStep,
  createWorkflow,
} from "@medusajs/framework/workflows-sdk"
import {
  consumePhoneOtpChallenge,
  ensureVerifiedPhoneCustomerSession,
  type PhoneSessionResult,
} from "../lib/phone-customer"

export type VerifyPhoneOtpLoginInput = {
  phone: string
  code: string
  cart_id?: string | null
  first_name?: string | null
  last_name?: string | null
  email?: string | null
}

const verifyAndLoginPhoneCustomerStep = createStep(
  "verify-and-login-phone-customer",
  async (input: VerifyPhoneOtpLoginInput, { container }) => {
    const { e164 } = await consumePhoneOtpChallenge(container, {
      phone: input.phone,
      code: input.code,
      purpose: "login",
    })

    const session = await ensureVerifiedPhoneCustomerSession(container, {
      phone: e164,
      cart_id: input.cart_id,
      first_name: input.first_name,
      last_name: input.last_name,
      email: input.email,
    })

    return new StepResponse<PhoneSessionResult>(session)
  }
)

export const verifyPhoneOtpLoginWorkflowId = "verify-phone-otp-login-workflow"

export const verifyPhoneOtpLoginWorkflow = createWorkflow(
  verifyPhoneOtpLoginWorkflowId,
  (input: VerifyPhoneOtpLoginInput) => {
    const session = verifyAndLoginPhoneCustomerStep(input)
    return new WorkflowResponse(session)
  }
)
