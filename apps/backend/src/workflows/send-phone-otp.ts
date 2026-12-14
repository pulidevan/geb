import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import {
  StepResponse,
  WorkflowResponse,
  createStep,
  createWorkflow,
} from "@medusajs/framework/workflows-sdk"
import { deliverPhoneOtp, generateOtpCode, hashOtpCode } from "../lib/msg91"
import { normalizeIndianPhone } from "../lib/phone"
import { PHONE_OTP_MODULE } from "../modules/phone-otp"
import type PhoneOtpModuleService from "../modules/phone-otp/service"

export type SendPhoneOtpInput = {
  phone: string
  purpose: "login" | "cod"
}

export type SendPhoneOtpOutput = {
  sent: true
  phone: string
  expires_in: number
  resend_in: number
  test_mode: boolean
  dev_otp?: string
}

const OTP_TTL_SECONDS = 300
const RESEND_COOLDOWN_SECONDS = 30
const MAX_SENDS_PER_HOUR = 5

const createAndSendPhoneOtpStep = createStep(
  "create-and-send-phone-otp",
  async (input: SendPhoneOtpInput, { container }) => {
    const { e164, msg91Mobile } = normalizeIndianPhone(input.phone)
    const otpService = container.resolve<PhoneOtpModuleService>(PHONE_OTP_MODULE)
    const config = container.resolve(ContainerRegistrationKeys.CONFIG_MODULE)
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
    const rawSecret = config.projectConfig.http.jwtSecret
    const secret =
      typeof rawSecret === "string" && rawSecret
        ? rawSecret
        : process.env.JWT_SECRET || "supersecret"

    const nowMs = Date.now()
    const oneHourAgoMs = nowMs - 60 * 60 * 1000

    const recent = await otpService.listPhoneOtpChallenges(
      { phone: e164, purpose: input.purpose },
      { order: { created_at: "DESC" }, take: MAX_SENDS_PER_HOUR + 2 }
    )

    const withinHour = recent.filter(
      (c) => new Date(c.created_at).getTime() >= oneHourAgoMs
    )
    if (withinHour.length >= MAX_SENDS_PER_HOUR) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Too many OTP requests for this number. Please try again in an hour."
      )
    }

    const latest = withinHour[0]
    if (latest) {
      const elapsedSeconds = Math.floor(
        (nowMs - new Date(latest.created_at).getTime()) / 1000
      )
      if (elapsedSeconds < RESEND_COOLDOWN_SECONDS) {
        const waitSeconds = RESEND_COOLDOWN_SECONDS - elapsedSeconds
        throw new MedusaError(
          MedusaError.Types.NOT_ALLOWED,
          `Please wait ${waitSeconds}s before requesting another OTP.`
        )
      }
    }

    const code = generateOtpCode()
    const created = await otpService.createPhoneOtpChallenges({
      phone: e164,
      purpose: input.purpose,
      code_hash: hashOtpCode(e164, input.purpose, code, secret),
      attempts: 0,
      expires_at: new Date(nowMs + OTP_TTL_SECONDS * 1000),
      consumed_at: null,
    })

    const delivery = await deliverPhoneOtp({ msg91Mobile, code })
    if (delivery.mode === "fallback") {
      logger.info(`GEB OTP fallback active for ${e164} (${input.purpose})`)
    }

    const output: SendPhoneOtpOutput = {
      sent: true,
      phone: e164,
      expires_in: OTP_TTL_SECONDS,
      resend_in: RESEND_COOLDOWN_SECONDS,
      test_mode: delivery.mode === "fallback",
      ...(delivery.mode === "fallback" ? { dev_otp: delivery.devOtp } : {}),
    }

    return new StepResponse(output, created.id)
  },
  async (challengeId, { container }) => {
    if (!challengeId) {
      return
    }
    const otpService = container.resolve<PhoneOtpModuleService>(PHONE_OTP_MODULE)
    await otpService.deletePhoneOtpChallenges([challengeId])
  }
)

export const sendPhoneOtpWorkflowId = "send-phone-otp-workflow"

export const sendPhoneOtpWorkflow = createWorkflow(
  sendPhoneOtpWorkflowId,
  (input: SendPhoneOtpInput) => {
    const result = createAndSendPhoneOtpStep(input)
    return new WorkflowResponse(result)
  }
)
