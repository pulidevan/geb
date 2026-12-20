import {
  authenticate,
  configureStoreSearch,
  defineMiddlewares,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http"
import { AddVariantsBodySchema } from "./admin/geb-cms/products/[id]/variants/route"
import { CreateCmsProductBodySchema } from "./admin/geb-cms/products/route"
import { PublishBodySchema } from "./admin/geb-cms/publish/route"
import { UpdateSkusBodySchema } from "./admin/geb-cms/skus/route"
import { AdminOpsActionBodySchema } from "./admin/geb-ops/actions/route"
import { AskConciergeBodySchema } from "./store/ai/concierge/route"
import { SendOtpBodySchema } from "./store/auth/otp/send/route"
import { VerifyOtpBodySchema } from "./store/auth/otp/verify/route"
import { BackInStockBodySchema } from "./store/back-in-stock/route"
import { CheckoutShippingBodySchema } from "./store/carts/[id]/checkout-shipping/route"
import { CreateReturnBodySchema } from "./store/customers/me/returns/route"
import { CreateTicketBodySchema } from "./store/customers/me/tickets/route"
import { TrackOrderQuerySchema } from "./store/orders/track/route"
import { ConfirmCodBodySchema } from "./store/payments/cod/confirm/route"
import { VerifyRazorpayBodySchema } from "./store/payments/razorpay/verify/route"
import { CreateReviewBodySchema } from "./store/products-reviews/[handle]/route"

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
      method: ["GET"],
      matcher: "/store/customers/me/hub",
      middlewares: [authenticate("customer", ["bearer", "session"])],
    },
    {
      method: ["POST"],
      matcher: "/store/customers/me/returns",
      middlewares: [
        authenticate("customer", ["bearer", "session"]),
        validateAndTransformBody(CreateReturnBodySchema),
      ],
    },
    {
      method: ["POST"],
      matcher: "/store/customers/me/tickets",
      middlewares: [
        authenticate("customer", ["bearer", "session"]),
        validateAndTransformBody(CreateTicketBodySchema),
      ],
    },
    {
      method: ["POST"],
      matcher: "/store/carts/:id/checkout-shipping",
      middlewares: [validateAndTransformBody(CheckoutShippingBodySchema)],
    },
    {
      method: ["POST"],
      matcher: "/store/back-in-stock",
      middlewares: [validateAndTransformBody(BackInStockBodySchema)],
    },
    {
      method: ["POST"],
      matcher: "/store/products-reviews/:handle",
      middlewares: [
        authenticate("customer", ["bearer", "session"], {
          allowUnauthenticated: true,
        }),
        validateAndTransformBody(CreateReviewBodySchema),
      ],
    },
    {
      method: ["POST"],
      matcher: "/store/ai/concierge",
      middlewares: [
        authenticate("customer", ["bearer", "session"], {
          allowUnauthenticated: true,
        }),
        validateAndTransformBody(AskConciergeBodySchema),
      ],
    },
    {
      method: ["GET"],
      matcher: "/admin/geb-ops",
      middlewares: [authenticate("user", ["session", "bearer", "api-key"])],
    },
    {
      method: ["POST"],
      matcher: "/admin/geb-ops/actions",
      middlewares: [
        authenticate("user", ["session", "bearer", "api-key"]),
        validateAndTransformBody(AdminOpsActionBodySchema),
      ],
    },
    {
      method: ["GET"],
      matcher: "/admin/geb-cms",
      middlewares: [authenticate("user", ["session", "bearer", "api-key"])],
    },
    {
      method: ["POST"],
      matcher: "/admin/geb-cms/skus",
      middlewares: [
        authenticate("user", ["session", "bearer", "api-key"]),
        validateAndTransformBody(UpdateSkusBodySchema),
      ],
    },
    {
      method: ["POST"],
      matcher: "/admin/geb-cms/products",
      middlewares: [
        authenticate("user", ["session", "bearer", "api-key"]),
        validateAndTransformBody(CreateCmsProductBodySchema),
      ],
    },
    {
      method: ["POST"],
      matcher: "/admin/geb-cms/publish",
      middlewares: [
        authenticate("user", ["session", "bearer", "api-key"]),
        validateAndTransformBody(PublishBodySchema),
      ],
    },
    {
      method: ["POST"],
      matcher: "/admin/geb-cms/products/:id/variants",
      middlewares: [
        authenticate("user", ["session", "bearer", "api-key"]),
        validateAndTransformBody(AddVariantsBodySchema),
      ],
    },
  ],
})
