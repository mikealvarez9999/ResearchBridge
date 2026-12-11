import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SharedPortalShell } from "@/components/patterns/SharedPortalShell";

export const metadata: Metadata = {
  title: "Notifications | ResearchBridge IUB CSE",
  description:
    "Shared notifications center for application, proposal, and communication channel updates.",
};

export default function NotificationsLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <SharedPortalShell pageTitle="Notifications">{children}</SharedPortalShell>
  );
}
