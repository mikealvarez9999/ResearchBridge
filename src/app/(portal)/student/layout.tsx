import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PortalShellClient } from "@/components/patterns/PortalShellClient";

export const metadata: Metadata = {
  title: "Student portal | ResearchBridge IUB CSE",
  description:
    "Discover CSE research postings, verify eligibility criteria, and coordinate with IUB faculty supervisors.",
};

export default function StudentPortalLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <PortalShellClient role="student" pageTitle="Student home">
      {children}
    </PortalShellClient>
  );
}
