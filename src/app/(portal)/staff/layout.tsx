import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PortalShellClient } from "@/components/patterns/PortalShellClient";
import { resolvePortalLayoutContext } from "@/lib/auth/portal-layout";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Staff portal | ResearchBridge IUB CSE",
  description:
    "Publish proxy postings for CSE faculty and monitor overdue applicant follow-ups.",
};

export default async function StaffPortalLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { isDemoMode, isAdminSandbox, sessionUser, initialSnapshot } =
    await resolvePortalLayoutContext("staff");

  return (
    <PortalShellClient
      role="staff"
      pageTitle="Staff home"
      isDemoMode={isDemoMode}
      isAdminSandbox={isAdminSandbox}
      sessionUser={sessionUser}
      initialSnapshot={initialSnapshot}
    >
      {children}
    </PortalShellClient>
  );
}
