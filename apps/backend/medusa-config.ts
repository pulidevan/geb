import { ContainerRegistrationKeys, Modules, defineConfig, loadEnv } from "@medusajs/framework/utils"

loadEnv(process.env.NODE_ENV || "development", process.cwd())

const redisUrl = process.env.REDIS_URL

/**
 * Redis backs the event bus (BullMQ queues), workflow engine, locks (stock
 * reservation under concurrent checkouts) and cache. Without REDIS_URL Medusa
 * falls back to in-memory modules, which is fine for tests only.
 */
const redisModules = redisUrl
  ? [
      {
        resolve: "@medusajs/medusa/event-bus-redis",
        options: { redisUrl, jobOptions: { attempts: 3, removeOnComplete: { age: 3600 } } },
      },
      {
        resolve: "@medusajs/medusa/workflow-engine-redis",
        options: { redis: { redisUrl } },
      },
      {
        resolve: "@medusajs/medusa/locking",
        options: {
          providers: [
            { resolve: "@medusajs/medusa/locking-redis", id: "locking-redis", is_default: true, options: { redisUrl } },
          ],
        },
      },
      {
        resolve: "@medusajs/medusa/caching",
        options: {
          providers: [
            { resolve: "@medusajs/medusa/caching-redis", id: "caching-redis", is_default: true, options: { redisUrl } },
          ],
        },
      },
    ]
  : []

const databaseDriverOptions: Record<string, unknown> = process.env.DATABASE_SOCKET
  ? { connection: { host: process.env.DATABASE_SOCKET } }
  : process.env.DATABASE_SSL === "true"
    ? { connection: { ssl: { rejectUnauthorized: false } } }
    : {}

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    // On Cloud Run, Cloud SQL is reached over its unix socket (DATABASE_SOCKET=/cloudsql/<connection>),
    // which needs no TLS. The ORM ignores ?host= in the URL, so the socket is passed explicitly too.
    databaseDriverOptions,
    redisUrl,
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET,
      cookieSecret: process.env.COOKIE_SECRET,
    },
  },
  admin: {
    // The admin is served by the backend itself, so "/" works everywhere.
    backendUrl: process.env.MEDUSA_BACKEND_URL || "/",
  },
  modules: [
    ...redisModules,
    {
      resolve: "./src/modules/phone-otp",
    },
    {
      resolve: "./src/modules/geb-ops",
    },
    {
      resolve: "@medusajs/medusa/auth",
      dependencies: [Modules.CACHE, ContainerRegistrationKeys.LOGGER],
      options: {
        mfa: { encryption_key: process.env.AUTH_MFA_ENCRYPTION_KEY },
        providers: [
          {
            resolve: "@medusajs/medusa/auth-emailpass",
            id: "emailpass",
          },
          {
            resolve: "./src/modules/phone-otp-auth",
            id: "phone-otp",
          },
        ],
      },
    },
    {
      resolve: "@medusajs/medusa/payment",
      options: {
        providers: [
          {
            resolve: "./src/modules/payment-razorpay",
            id: "razorpay",
            options: {
              keyId: process.env.RAZORPAY_KEY_ID,
              keySecret: process.env.RAZORPAY_KEY_SECRET,
              webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET,
            },
          },
          {
            resolve: "./src/modules/payment-cod",
            id: "cod",
          },
        ],
      },
    },
    {
      // Uploads are written to ./static and served at <backend>/static. On Cloud Run a
      // Cloud Storage bucket is mounted at ./static so files survive deploys and are
      // shared by every instance; the public backend URL makes the links work off-host.
      resolve: "@medusajs/medusa/file",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/file-local",
            id: "local",
            options: {
              backend_url: `${(process.env.MEDUSA_BACKEND_URL || "http://localhost:9000").replace(/\/+$/, "")}/static`,
            },
          },
        ],
      },
    },
  ],
})
