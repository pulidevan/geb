# GEB

A mobile-first D2C apparel store for India. This monorepo contains:

| Path | What it is |
| --- | --- |
| `apps/backend` | Medusa v2 commerce engine (Node, PostgreSQL 16, Redis) with Medusa Admin (`/app` + `/app/geb-ops`), phone OTP auth, Razorpay & COD payments, GST invoices, Shiprocket logistics, returns, loyalty & CRM |
| `apps/storefront` | Next.js 16 App Router storefront, Tailwind v4, built to the GEB design system (Home, PLP, PDP + Reviews, Cart, Checkout, GST Invoice, Account + Returns/Wallet/Tickets, Order Tracking, Claude AI Stylist) |
| `apps/mobile` | Native Flutter Android app (`in.geb.geb_mobile`) built with layered MVVM + Repository architecture, W3C GEB tokens, colour-aware lookbook galleries, Claude AI Stylist, Razorpay & OTP COD checkout, and Phone OTP Account Hub |
| `packages/tokens` | GEB design tokens (`geb.tokens.json`, W3C format) compiled to a Tailwind theme |

## Requirements

- Node 24 (see `.nvmrc`; Medusa 2.23 needs Node 22.23 or later)
- pnpm 9
- PostgreSQL 16 and Redis 7, either installed locally or via `docker compose up -d`

## Set up

```bash
pnpm install

# 1. Backend env
cp apps/backend/.env.template apps/backend/.env
#    set DATABASE_URL, and JWT_SECRET / COOKIE_SECRET / AUTH_MFA_ENCRYPTION_KEY (openssl rand -hex 32)
createdb geb                      # or: docker compose up -d

# 2. Migrate. The first run also seeds GEB: India region (INR, tax-inclusive, GST 5%),
#    Bengaluru warehouse, Standard/Express shipping, 5 categories, 3 collections,
#    20 products (281 SKUs with stock), and the FIRST10 coupon.
cd apps/backend
pnpm exec medusa db:migrate
pnpm exec medusa user -e admin@geb.local -p <password>
cd ../..

# 3. Storefront env: paste the publishable key printed by
#    psql -d geb -Atc "select token from api_key where type='publishable'"
cp apps/storefront/.env.example apps/storefront/.env.local

# 4. Run both apps
pnpm dev        # backend :9000 (admin :9000/app), storefront :8000
```

Re-running `pnpm backend:seed` adds any catalog items that are missing and skips the rest.

## Tests

```bash
cd apps/storefront
pnpm exec playwright install chromium
pnpm e2e                         # needs backend :9000 and storefront :8000 running
```

The suite runs every test on a 390 px phone and on desktop: home, PDP price block, sold-out and Notify me, pincode check, size chart, cart (add, quantity, FIRST10, remove), filters, 404, phone OTP sign-in/sign-out, prepaid Razorpay checkout + order confirmation + guest order tracking, and COD checkout with OTP confirmation + silent account creation.

## Android App (Flutter — `apps/mobile`)

The native Flutter Android app connects directly to the live Cloud Run Medusa v2 API (`https://geb-backend-496850571144.asia-south1.run.app`) and storefront lookbook assets (`https://geb-storefront-496850571144.asia-south1.run.app`).

```bash
cd apps/mobile
flutter pub get
dart analyze --fatal-infos
flutter test
flutter run                          # launch on a connected Android device or emulator
flutter build apk --release          # outputs build/app/outputs/flutter-apk/app-release.apk
```

To point the app at a local or custom backend, pass `--dart-define=GEB_BACKEND_URL=http://10.0.2.2:9000 --dart-define=GEB_STOREFRONT_URL=http://10.0.2.2:8000 --dart-define=GEB_PUBLISHABLE_KEY=<pk_...>`.

## Phase 2 integrations (MSG91 & Razorpay)

Both integrations run out-of-the-box locally, in CI, and on staging with automatic dev/test fallbacks when credentials are omitted in `apps/backend/.env`:

- **Phone OTP (`MSG91_AUTH_KEY`, `MSG91_OTP_TEMPLATE_ID`):** 6-digit OTPs with 5-minute expiry, 30-second resend cooldown, max 5 requests/hour per number, and max 5 verification attempts stored in the `phone_otp` Postgres module. When `MSG91_AUTH_KEY` is unset, `/store/auth/otp/send` returns `test_mode: true` with `dev_otp` and the UI surfaces a test-mode OTP notice.
- **Razorpay (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`):** registered as `pp_razorpay_razorpay` with HMAC-SHA256 payment and webhook (`POST /hooks/payment/razorpay_razorpay`) signature verification, plus Refunds API support. When keys are unset, checkout opens the built-in Razorpay Test Checkout sheet.
- **Cash on Delivery (`pp_cod_cod`):** adds the region's `cod_fee` (₹49 default), enforces serviceable PIN circles and `cod_max_order_value` (₹10,000 default), requires a verified mobile OTP before authorization, and silently creates/links the customer account.

## Design tokens

`packages/tokens/geb.tokens.json` is the source of truth. After editing it, run `pnpm --filter @geb/tokens build` to regenerate `src/theme.css` (Tailwind `@theme`) and `src/index.ts`. Utilities follow token names: `bg-ink`, `text-muted`, `bg-signal`, `rounded-pill`, `text-price-l`, `shadow-fab`, and so on.

## Decisions and deviations from the PRD

- **Search:** Medusa 2.23 ships a native Search Module. Phase 1 uses its Postgres provider (typo-tolerant, faceted) through `POST /store/search` instead of running Meilisearch. A Meilisearch provider can be added later without changing the index definition in `apps/backend/src/search/product.ts`. `docker compose --profile search up` starts Meilisearch when it's needed.
- **UI kit:** the storefront uses its own primitives (`src/components/ui`) built from the tokens, not shadcn/ui. shadcn's default styling conflicts with the GEB look, and its components get copied in and restyled anyway. Framer Motion is used for sheets and drawers.
- **Apparel attributes:** fit, fabric, GSM, HSN, design story and wash care live in `product.metadata` for now, and MRP and cost in `variant.metadata`. They move to a linked module when the admin needs to filter and report on them.
- **Collections:** Medusa links a product to one collection, so the extra merchandising collections are kept in `product.metadata.collections`.
- **Cart:** the cart loads on the client from an httpOnly cookie, so the home and product pages can stay statically generated (ISR, 5 minutes).
- **Accessibility:** sold-out sizes use `muted` text, not the spec's `subtle`, because `subtle` on `tile` is 2.87:1 and fails WCAG AA.
- **GST:** one 5% default rate (apparel at or under ₹2,500). The 18% band above ₹2,500 needs a price-band tax provider (Phase 3). Confirm the current slabs with your CA.
