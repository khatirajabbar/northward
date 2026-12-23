import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

// What search engines may look at: everything but the private corners.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/account", "/svc/", "/game/"] },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
