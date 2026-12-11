import type { Metadata } from "next";
import { SignInClient } from "@/components/auth/SignInClient";
import { PublicNavHeader } from "@/components/landing/PublicNavHeader";
import { getEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in | ResearchBridge IUB CSE",
  description:
    "Sign in with your @iub.edu.bd Google account or explore the isolated Demo Mode.",
};

export default function SignInPage() {
  const env = getEnv();

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      <PublicNavHeader showAnchorLinks={false} />
      <main id="main-content">
        <SignInClient
          isDemoMode={env.demoMode}
          isGoogleOAuthEnabled={env.hasGoogleOAuth}
        />
      </main>
    </div>
  );
}
