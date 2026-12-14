import { Module } from "@medusajs/framework/utils"
import GebOpsModuleService from "./service"

export const GEB_OPS_MODULE = "geb_ops"

export default Module(GEB_OPS_MODULE, {
  service: GebOpsModuleService,
})
