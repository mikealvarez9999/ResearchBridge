import type { Metadata } from "next";
import { AdminDemoClient } from "@/components/auth/AdminDemoClient";
import { PublicNavHeader } from "@/components/landing/PublicNavHeader";
import {
  getAdminDemoSandboxContext,
  isAdminEmail,
} from "@/lib/auth/admin-demo";
import { defaultSessionResolver } from "@/lib/auth/guards";
import { getEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Demo Sandbox | ResearchBridge IUB CSE",
  description:
    "Administrator-only isolated Demo Student and Demo Professor sandbox.",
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

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      <PublicNavHeader
        showAnchorLinks={false}
        sessionUser={realSession?.user ?? null}
      />
      <main id="main-content" className="px-5 py-12 sm:px-8 lg:py-16">
        <AdminDemoClient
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
