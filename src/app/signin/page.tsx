import type { Metadata } from "next";
import { SignInClient } from "@/components/auth/SignInClient";
import { PublicNavHeader } from "@/components/landing/PublicNavHeader";

export const metadata: Metadata = {
  title: "Sign in | ResearchBridge IUB CSE",
  description:
    "Sign in with your @iub.edu.bd Google account or explore the isolated Demo Mode.",
};

export default function SignInPage() {
  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      <PublicNavHeader showAnchorLinks={false} />
      <main id="main-content">
        <SignInClient />
      </main>
    </div>
  );
}
