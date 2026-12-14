import { model } from "@medusajs/framework/utils"

export const PhoneOtpChallenge = model.define("phone_otp_challenge", {
  id: model.id().primaryKey(),
  phone: model.text(),
  purpose: model.text(),
  code_hash: model.text(),
  attempts: model.number().default(0),
  expires_at: model.dateTime(),
  consumed_at: model.dateTime().nullable(),
})
