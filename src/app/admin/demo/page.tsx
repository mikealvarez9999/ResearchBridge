import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminDemoClient } from "@/components/auth/AdminDemoClient";
import { PublicNavHeader } from "@/components/landing/PublicNavHeader";
import {
  getAdminDemoSandboxContext,
  isAdminDemoPassphraseVerified,
  isAdminEmail,
} from "@/lib/auth/admin-demo";
import { defaultSessionResolver } from "@/lib/auth/guards";
import { getEnv } from "@/lib/env";
import { NOINDEX_ROBOTS } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Verify Demo Sandbox | ResearchBridge IUB CSE",
  description:
    "Verify administrator passphrase before selecting a Demo Sandbox account.",
  robots: NOINDEX_ROBOTS,
};

export default async function AdminDemoPage() {
  const env = getEnv();
  const realSession = env.demoMode
    ? null
    : await defaultSessionResolver({ ignoreAdminSandbox: true });
  const sandbox = env.demoMode ? null : await getAdminDemoSandboxContext();
  const isAuthorizedByEmail = Boolean(
    realSession && isAdminEmail(realSession.user.email)
  );
  const hasSecretGate = Boolean(process.env.DEMO_ADMIN_SECRET?.trim());
  const alreadyVerified = env.demoMode
    ? false
    : await isAdminDemoPassphraseVerified();

  // If already passphrase-verified (or authorized via ADMIN_EMAILS when no secret gate is set),
  // proceed directly to the separate account selection screen.
  if (!env.demoMode && (alreadyVerified || (!hasSecretGate && isAuthorizedByEmail))) {
    redirect("/admin/demo/select");
  }

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      <PublicNavHeader
        showAnchorLinks={false}
        sessionUser={realSession?.user ?? null}
      />
      <main id="main-content" className="px-5 py-12 sm:px-8 lg:py-16">
        <AdminDemoClient
          step="verify"
          isGlobalDemoMode={env.demoMode}
          isAuthorizedByEmail={isAuthorizedByEmail}
          hasSecretGate={hasSecretGate}
          activeSandboxRole={sandbox?.role ?? null}
          signedInEmail={realSession?.user.email ?? null}
        />
      </main>
    </div>
  );
}
