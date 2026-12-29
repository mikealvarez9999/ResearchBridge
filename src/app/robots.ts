import type { MetadataRoute } from "next";
import { resolveSiteUrl } from "@/lib/seo/metadata";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = resolveSiteUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/signin"],
        disallow: [
          "/api/",
          "/admin",
          "/auth",
          "/student",
          "/faculty",
          "/staff",
          "/channels",
          "/notifications",
          "/onboarding",
          "/pending-verification",
          "/design-system-audit",
        ],
      },
    ],
    sitemap: `${siteUrl.origin}/sitemap.xml`,
    host: siteUrl.origin,
  };
}
