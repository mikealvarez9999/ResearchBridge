import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PortalShellClient } from "@/components/patterns/PortalShellClient";
import { resolvePortalLayoutContext } from "@/lib/auth/portal-layout";
import { NOINDEX_ROBOTS } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Student portal | ResearchBridge IUB CSE",
  description:
    "Discover CSE research postings, verify eligibility criteria, and coordinate with IUB faculty supervisors.",
  robots: NOINDEX_ROBOTS,
};

export default async function StudentPortalLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { isDemoMode, isAdminSandbox, sessionUser, initialSnapshot } =
    await resolvePortalLayoutContext("student");

  return (
    <PortalShellClient
      role="student"
      pageTitle="Student home"
      isDemoMode={isDemoMode}
      isAdminSandbox={isAdminSandbox}
      sessionUser={sessionUser}
      initialSnapshot={initialSnapshot}
    >
      {children}
    </PortalShellClient>
  );
}
