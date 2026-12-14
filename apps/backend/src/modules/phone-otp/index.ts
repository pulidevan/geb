import { Module } from "@medusajs/framework/utils"
import PhoneOtpModuleService from "./service"

export const PHONE_OTP_MODULE = "phone_otp"

export default Module(PHONE_OTP_MODULE, {
  service: PhoneOtpModuleService,
})
