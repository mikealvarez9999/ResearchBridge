import type { Metadata } from "next";
import { SignInClient } from "@/components/auth/SignInClient";
import { PublicNavHeader } from "@/components/landing/PublicNavHeader";
import { isAdminEmail } from "@/lib/auth/admin-demo";
import { defaultSessionResolver } from "@/lib/auth/guards";
import { getEnv } from "@/lib/env";
import { INDEXABLE_ROBOTS, OG_IMAGE_ENTRY, SITE_NAME } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

const SIGNIN_TITLE = "Sign in with IUB Google Account | ResearchBridge IUB CSE";
const SIGNIN_DESCRIPTION =
  "Sign in to ResearchBridge with your official @iub.edu.bd Google account to browse CSE research postings, submit applications, or launch Demo Mode.";

export const metadata: Metadata = {
  title: SIGNIN_TITLE,
  description: SIGNIN_DESCRIPTION,
  alternates: {
    canonical: "/signin",
  },
  robots: INDEXABLE_ROBOTS,
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: SITE_NAME,
    url: "/signin",
    title: SIGNIN_TITLE,
    description: SIGNIN_DESCRIPTION,
    images: [OG_IMAGE_ENTRY],
  },
  twitter: {
    card: "summary_large_image",
    title: SIGNIN_TITLE,
    description: SIGNIN_DESCRIPTION,
    images: [OG_IMAGE_ENTRY],
  },
};

export default async function SignInPage() {
  const env = getEnv();
  const realSession = env.demoMode
    ? null
    : await defaultSessionResolver({ ignoreAdminSandbox: true });
  const canAccessAdminDemo = Boolean(
    !env.demoMode && realSession && isAdminEmail(realSession.user.email)
  );

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      <PublicNavHeader
        showAnchorLinks={false}
        sessionUser={realSession?.user ?? null}
      />
      <main id="main-content">
        <SignInClient
          isDemoMode={env.demoMode}
          isGoogleOAuthEnabled={env.hasGoogleOAuth}
          canAccessAdminDemo={canAccessAdminDemo}
        />
      </main>
    </div>
  );
}
