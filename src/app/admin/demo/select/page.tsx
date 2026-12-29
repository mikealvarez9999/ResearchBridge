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
  title: "Select Demo Account | ResearchBridge IUB CSE",
  description:
    "Select an isolated Demo Student, Demo Professor, or Demo Staff sandbox account.",
  robots: NOINDEX_ROBOTS,
};

export default async function AdminDemoSelectPage() {
  const env = getEnv();
  const realSession = env.demoMode
    ? null
    : await defaultSessionResolver({ ignoreAdminSandbox: true });
  const sandbox = env.demoMode ? null : await getAdminDemoSandboxContext();
  const isAuthorizedByEmail = Boolean(
    realSession && isAdminEmail(realSession.user.email)
  );
  const hasSecretGate = Boolean(process.env.DEMO_ADMIN_SECRET?.trim());
  const passphraseVerified = env.demoMode
    ? false
    : await isAdminDemoPassphraseVerified();

  if (!env.demoMode) {
    const allowed = hasSecretGate
      ? passphraseVerified || Boolean(sandbox)
      : isAuthorizedByEmail || passphraseVerified || Boolean(sandbox);
    if (!allowed) {
      redirect("/admin/demo");
    }
  }

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      <PublicNavHeader
        showAnchorLinks={false}
        sessionUser={realSession?.user ?? null}
      />
      <main id="main-content" className="px-5 py-12 sm:px-8 lg:py-16">
        <AdminDemoClient
          step="select"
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
