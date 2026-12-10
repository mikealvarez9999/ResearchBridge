import type { Metadata } from "next";
import { OnboardingClient } from "@/components/auth/OnboardingClient";
import { PublicNavHeader } from "@/components/landing/PublicNavHeader";

export const metadata: Metadata = {
  title: "Student onboarding | ResearchBridge IUB CSE",
  description:
    "Confirm your verified IUB student ID, academic details, and research skills.",
};

export default function OnboardingPage() {
  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      <PublicNavHeader showAnchorLinks={false} />
      <main id="main-content">
        <OnboardingClient />
      </main>
    </div>
  );
}
