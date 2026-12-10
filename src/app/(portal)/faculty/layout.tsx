import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PortalShellClient } from "@/components/patterns/PortalShellClient";

export const metadata: Metadata = {
  title: "Faculty portal | ResearchBridge IUB CSE",
  description:
    "Manage availability, review criteria-matched applicants, and supervise active and ongoing CSE research students.",
};

export default function FacultyPortalLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <PortalShellClient role="faculty" pageTitle="Faculty home">
      {children}
    </PortalShellClient>
  );
}
