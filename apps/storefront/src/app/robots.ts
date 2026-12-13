import type { MetadataRoute } from "next"
import { SITE_URL } from "@/lib/medusa"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/checkout", "/account", "/search", "/api/"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
