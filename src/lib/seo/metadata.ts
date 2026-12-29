import type { Metadata } from "next";

export const SITE_NAME = "ResearchBridge | IUB CSE";
export const SITE_SHORT_NAME = "ResearchBridge";
export const DEFAULT_TITLE =
  "ResearchBridge | IUB CSE Research Discovery & Supervision";
export const DEFAULT_DESCRIPTION =
  "Discover undergraduate and graduate research opportunities, verify eligibility criteria upfront, and connect with IUB CSE faculty supervisors in one workspace.";
export const OG_IMAGE_ALT =
  "ResearchBridge | Academic research discovery and supervision platform for the Department of CSE at IUB";
export const OG_IMAGE_ENTRY = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: OG_IMAGE_ALT,
  type: "image/png",
} as const;

export const NOINDEX_ROBOTS: NonNullable<Metadata["robots"]> = {
  index: false,
  follow: false,
  nocache: true,
  googleBot: {
    index: false,
    follow: false,
    noimageindex: true,
  },
};

export const INDEXABLE_ROBOTS: NonNullable<Metadata["robots"]> = {
  index: true,
  follow: true,
  googleBot: {
    index: true,
    follow: true,
    "max-video-preview": -1,
    "max-image-preview": "large",
    "max-snippet": -1,
  },
};

function normalizeCandidateUrl(raw: string | undefined): URL | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return new URL(parsed.origin);
  } catch {
    return null;
  }
}

/**
 * Resolves the canonical site origin for `metadataBase`, `sitemap.xml`, `robots.txt`,
 * and JSON-LD structured data. Prefers `NEXT_PUBLIC_APP_URL` unless it is still
 * pointing at localhost while a Vercel deployment host is available.
 */
export function resolveSiteUrl(
  env: Record<string, string | undefined> = process.env
): URL {
  const configured = normalizeCandidateUrl(env.NEXT_PUBLIC_APP_URL);
  const vercelProd = normalizeCandidateUrl(env.VERCEL_PROJECT_PRODUCTION_URL);
  const vercelPreview = normalizeCandidateUrl(env.VERCEL_URL);

  if (configured && configured.hostname !== "localhost" && configured.hostname !== "127.0.0.1") {
    return configured;
  }
  if (vercelProd) return vercelProd;
  if (vercelPreview) return vercelPreview;
  if (configured) return configured;
  return new URL("http://localhost:3000");
}

/**
 * Builds Schema.org JSON-LD graph for the public ResearchBridge landing page.
 */
export function buildLandingJsonLd(origin: string) {
  const orgId = `${origin}/#organization`;
  const websiteId = `${origin}/#website`;
  const appId = `${origin}/#application`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "EducationalOrganization",
        "@id": orgId,
        name: "Department of Computer Science & Engineering, Independent University, Bangladesh",
        url: origin,
        parentOrganization: {
          "@type": "CollegeOrUniversity",
          name: "Independent University, Bangladesh",
          url: "https://iub.edu.bd",
        },
        address: {
          "@type": "PostalAddress",
          streetAddress: "Bashundhara R/A",
          addressLocality: "Dhaka",
          addressRegion: "Dhaka",
          addressCountry: "BD",
        },
      },
      {
        "@type": "WebSite",
        "@id": websiteId,
        name: SITE_NAME,
        alternateName: SITE_SHORT_NAME,
        url: origin,
        description: DEFAULT_DESCRIPTION,
        inLanguage: "en",
        publisher: {
          "@id": orgId,
        },
      },
      {
        "@type": "WebApplication",
        "@id": appId,
        name: SITE_SHORT_NAME,
        url: origin,
        description: DEFAULT_DESCRIPTION,
        applicationCategory: "EducationalApplication",
        operatingSystem: "Web",
        inLanguage: "en",
        image: `${origin}/opengraph-image`,
        publisher: {
          "@id": orgId,
        },
      },
    ],
  };
}
