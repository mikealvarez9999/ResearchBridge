import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PortalShellClient } from "@/components/patterns/PortalShellClient";

export const metadata: Metadata = {
  title: "Staff portal | ResearchBridge IUB CSE",
  description:
    "Publish proxy postings for CSE faculty and monitor overdue applicant follow-ups.",
};

export default function StaffPortalLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <PortalShellClient role="staff" pageTitle="Staff home">
      {children}
    </PortalShellClient>
  );
}
