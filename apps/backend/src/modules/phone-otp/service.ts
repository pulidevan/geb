import { MedusaService } from "@medusajs/framework/utils"
import { PhoneOtpChallenge } from "./models/phone-otp-challenge"

class PhoneOtpModuleService extends MedusaService({
  PhoneOtpChallenge,
}) {}

export default PhoneOtpModuleService
