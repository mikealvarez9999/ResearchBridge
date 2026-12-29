import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SharedPortalShell } from "@/components/patterns/SharedPortalShell";
import { resolvePortalLayoutContext } from "@/lib/auth/portal-layout";
import { NOINDEX_ROBOTS } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Communication channel | ResearchBridge IUB CSE",
  description:
    "Faculty-student research communication thread, pinned HTTPS links, and quick meeting decisions.",
  robots: NOINDEX_ROBOTS,
};

export default async function ChannelsLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { isDemoMode, isAdminSandbox, sessionUser, initialSnapshot } =
    await resolvePortalLayoutContext();

  return (
    <SharedPortalShell
      pageTitle="Communication channel"
      isDemoMode={isDemoMode}
      isAdminSandbox={isAdminSandbox}
      sessionUser={sessionUser}
      initialSnapshot={initialSnapshot}
    >
      {children}
    </SharedPortalShell>
  );
}
