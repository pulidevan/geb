import {
  authenticate,
  configureStoreSearch,
  defineMiddlewares,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http"
import { SendOtpBodySchema } from "./store/auth/otp/send/route"
import { VerifyOtpBodySchema } from "./store/auth/otp/verify/route"
import { CheckoutShippingBodySchema } from "./store/carts/[id]/checkout-shipping/route"
import { TrackOrderQuerySchema } from "./store/orders/track/route"
import { ConfirmCodBodySchema } from "./store/payments/cod/confirm/route"
import { VerifyRazorpayBodySchema } from "./store/payments/razorpay/verify/route"

// The product index declares filterable `status` and `sales_channel_ids`, so
// the route narrows it to published products in the key's sales channels.
export default defineMiddlewares({
  routes: [
    {
      method: ["POST"],
      matcher: "/store/search",
      middlewares: [
        configureStoreSearch({
          allowed_indexes: {
            product: true,
          },
        }),
      ],
    },
    {
      method: ["POST"],
      matcher: "/store/auth/otp/send",
      middlewares: [validateAndTransformBody(SendOtpBodySchema)],
    },
    {
      method: ["POST"],
      matcher: "/store/auth/otp/verify",
      middlewares: [validateAndTransformBody(VerifyOtpBodySchema)],
    },
    {
      method: ["POST"],
      matcher: "/store/payments/razorpay/verify",
      middlewares: [validateAndTransformBody(VerifyRazorpayBodySchema)],
    },
    {
      method: ["POST"],
      matcher: "/store/payments/cod/confirm",
      middlewares: [
        authenticate("customer", ["bearer", "session"], {
          allowUnauthenticated: true,
        }),
        validateAndTransformBody(ConfirmCodBodySchema),
      ],
    },
    {
      method: ["GET"],
      matcher: "/store/orders/track",
      middlewares: [validateAndTransformQuery(TrackOrderQuerySchema, {})],
    },
    {
      method: ["GET"],
      matcher: "/store/customers/me/orders-summary",
      middlewares: [authenticate("customer", ["bearer", "session"])],
    },
    {
      method: ["POST"],
      matcher: "/store/carts/:id/checkout-shipping",
      middlewares: [validateAndTransformBody(CheckoutShippingBodySchema)],
    },
  ],
})
