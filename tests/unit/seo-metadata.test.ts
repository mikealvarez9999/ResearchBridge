// @vitest-environment node
import { describe, expect, it } from "vitest";
import OpenGraphImage, {
  alt as ogAlt,
  contentType as ogContentType,
  size as ogSize,
} from "@/app/opengraph-image";
import Icon, { size as iconSize } from "@/app/icon";
import AppleIcon, { size as appleIconSize } from "@/app/apple-icon";
import manifest from "@/app/manifest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  buildLandingJsonLd,
  resolveSiteUrl,
} from "@/lib/seo/metadata";

describe("SEO metadata, OG image, robots, and sitemap", () => {
  it("resolves canonical site URL with Vercel and custom domain precedence", () => {
    expect(resolveSiteUrl({}).origin).toBe("http://localhost:3000");

    expect(
      resolveSiteUrl({
        NEXT_PUBLIC_APP_URL: "http://localhost:3000",
        VERCEL_URL: "preview-123.vercel.app",
      }).origin
    ).toBe("https://preview-123.vercel.app");

    expect(
      resolveSiteUrl({
        NEXT_PUBLIC_APP_URL: "http://localhost:3000",
        VERCEL_URL: "preview-123.vercel.app",
        VERCEL_PROJECT_PRODUCTION_URL: "researchbridge-iub.vercel.app",
      }).origin
    ).toBe("https://researchbridge-iub.vercel.app");

    expect(
      resolveSiteUrl({
        NEXT_PUBLIC_APP_URL: "https://researchbridge.iub.edu.bd/some-path",
        VERCEL_PROJECT_PRODUCTION_URL: "researchbridge-iub.vercel.app",
      }).origin
    ).toBe("https://researchbridge.iub.edu.bd");
  });

  it("generates robots.txt disallowing private portals and pointing to sitemap.xml", () => {
    const prevUrl = process.env.NEXT_PUBLIC_APP_URL;
    process.env.NEXT_PUBLIC_APP_URL = "https://researchbridge.iub.edu.bd";
    try {
      const result = robots();
      const firstRule = Array.isArray(result.rules) ? result.rules[0] : result.rules;
      expect(firstRule?.allow).toEqual(["/", "/signin"]);
      expect(firstRule?.disallow).toEqual(
        expect.arrayContaining([
          "/api/",
          "/admin",
          "/auth",
          "/student",
          "/faculty",
          "/staff",
          "/channels",
          "/notifications",
          "/onboarding",
        ])
      );
      expect(result.sitemap).toBe("https://researchbridge.iub.edu.bd/sitemap.xml");
    } finally {
      if (prevUrl === undefined) {
        delete process.env.NEXT_PUBLIC_APP_URL;
      } else {
        process.env.NEXT_PUBLIC_APP_URL = prevUrl;
      }
    }
  });

  it("generates sitemap.xml containing only public indexable routes", () => {
    const prevUrl = process.env.NEXT_PUBLIC_APP_URL;
    process.env.NEXT_PUBLIC_APP_URL = "https://researchbridge.iub.edu.bd";
    try {
      const entries = sitemap();
      expect(entries.map((e) => e.url)).toEqual([
        "https://researchbridge.iub.edu.bd",
        "https://researchbridge.iub.edu.bd/signin",
      ]);
      expect(entries[0]?.priority).toBe(1);
    } finally {
      if (prevUrl === undefined) {
        delete process.env.NEXT_PUBLIC_APP_URL;
      } else {
        process.env.NEXT_PUBLIC_APP_URL = prevUrl;
      }
    }
  });

  it("produces valid manifest and Schema.org JSON-LD graph", () => {
    const appManifest = manifest();
    expect(appManifest.start_url).toBe("/");
    expect(appManifest.icons).toHaveLength(2);

    expect(DEFAULT_TITLE.length).toBeLessThanOrEqual(60);
    expect(DEFAULT_DESCRIPTION.length).toBeGreaterThanOrEqual(140);
    expect(DEFAULT_DESCRIPTION.length).toBeLessThanOrEqual(165);

    const jsonLd = buildLandingJsonLd("https://researchbridge.iub.edu.bd");
    expect(jsonLd["@context"]).toBe("https://schema.org");
    expect(jsonLd["@graph"].map((node) => node["@type"])).toEqual([
      "EducationalOrganization",
      "WebSite",
      "WebApplication",
    ]);
  });

  it("renders opengraph-image, icon, and apple-icon PNG responses", async () => {
    expect(ogSize).toEqual({ width: 1200, height: 630 });
    expect(ogContentType).toBe("image/png");
    expect(ogAlt).toMatch(/ResearchBridge/i);
    expect(iconSize).toEqual({ width: 32, height: 32 });
    expect(appleIconSize).toEqual({ width: 180, height: 180 });

    const ogResponse = OpenGraphImage();
    expect(ogResponse.status).toBe(200);
    expect(ogResponse.headers.get("content-type")).toContain("image/png");
    const ogBuffer = await ogResponse.arrayBuffer();
    expect(ogBuffer.byteLength).toBeGreaterThan(1000);

    const iconResponse = Icon();
    expect(iconResponse.status).toBe(200);
    expect(iconResponse.headers.get("content-type")).toContain("image/png");

    const appleResponse = AppleIcon();
    expect(appleResponse.status).toBe(200);
    expect(appleResponse.headers.get("content-type")).toContain("image/png");
  });
});
