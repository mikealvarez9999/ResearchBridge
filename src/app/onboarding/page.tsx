import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OnboardingClient } from "@/components/auth/OnboardingClient";
import { PublicNavHeader } from "@/components/landing/PublicNavHeader";
import { defaultSessionResolver } from "@/lib/auth/guards";
import { getEnv } from "@/lib/env";
import { NOINDEX_ROBOTS } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Student onboarding | ResearchBridge IUB CSE",
  description:
    "Confirm your verified IUB student ID, academic details, and research skills.",
  robots: NOINDEX_ROBOTS,
};

export default async function OnboardingPage() {
  const env = getEnv();
  const session = env.demoMode ? null : await defaultSessionResolver();

  if (!env.demoMode) {
    if (!session) {
      redirect("/signin");
    }
    if (session.user.status === "pending_verification") {
      redirect("/pending-verification");
    }
    if (session.user.status === "active") {
      redirect("/auth/redirect");
    }
  }

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      <PublicNavHeader
        showAnchorLinks={false}
        sessionUser={session?.user ?? null}
      />
      <main id="main-content">
        <OnboardingClient
          isDemoMode={env.demoMode}
          sessionUser={session?.user ?? null}
        />
      </main>
    </div>
  );
}
