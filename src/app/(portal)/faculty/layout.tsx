import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PortalShellClient } from "@/components/patterns/PortalShellClient";
import { resolvePortalLayoutContext } from "@/lib/auth/portal-layout";
import { NOINDEX_ROBOTS } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Faculty portal | ResearchBridge IUB CSE",
  description:
    "Manage availability, review criteria-matched applicants, and supervise active and ongoing CSE research students.",
  robots: NOINDEX_ROBOTS,
};

export default async function FacultyPortalLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { isDemoMode, isAdminSandbox, sessionUser, initialSnapshot } =
    await resolvePortalLayoutContext("faculty");

  return (
    <PortalShellClient
      role="faculty"
      pageTitle="Faculty home"
      isDemoMode={isDemoMode}
      isAdminSandbox={isAdminSandbox}
      sessionUser={sessionUser}
      initialSnapshot={initialSnapshot}
    >
      {children}
    </PortalShellClient>
  );
}
