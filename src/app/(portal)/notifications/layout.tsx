import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SharedPortalShell } from "@/components/patterns/SharedPortalShell";
import { resolvePortalLayoutContext } from "@/lib/auth/portal-layout";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Notifications | ResearchBridge IUB CSE",
  description:
    "Shared notifications center for application, proposal, and communication channel updates.",
};

export default async function NotificationsLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { isDemoMode, isAdminSandbox, sessionUser, initialSnapshot } =
    await resolvePortalLayoutContext();

  return (
    <SharedPortalShell
      pageTitle="Notifications"
      isDemoMode={isDemoMode}
      isAdminSandbox={isAdminSandbox}
      sessionUser={sessionUser}
      initialSnapshot={initialSnapshot}
    >
      {children}
    </SharedPortalShell>
  );
}
