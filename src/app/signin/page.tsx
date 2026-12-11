import type { Metadata } from "next";
import { SignInClient } from "@/components/auth/SignInClient";
import { PublicNavHeader } from "@/components/landing/PublicNavHeader";
import { isAdminEmail } from "@/lib/auth/admin-demo";
import { defaultSessionResolver } from "@/lib/auth/guards";
import { getEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in | ResearchBridge IUB CSE",
  description:
    "Sign in with your @iub.edu.bd Google account or explore the isolated Demo Mode.",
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
