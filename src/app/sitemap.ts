import type { MetadataRoute } from "next";
import { resolveSiteUrl } from "@/lib/seo/metadata";

export default function sitemap(): MetadataRoute.Sitemap {
  const { origin } = resolveSiteUrl();
  const lastModified = new Date();

  return [
    {
      url: origin,
      lastModified,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${origin}/signin`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.6,
    },
  ];
}
