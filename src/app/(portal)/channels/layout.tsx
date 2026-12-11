import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SharedPortalShell } from "@/components/patterns/SharedPortalShell";

export const metadata: Metadata = {
  title: "Communication channel | ResearchBridge IUB CSE",
  description:
    "Faculty-student research communication thread, pinned HTTPS links, and quick meeting decisions.",
};

export default function ChannelsLayout({ children }: { children: ReactNode }) {
  return (
    <SharedPortalShell pageTitle="Communication channel">
      {children}
    </SharedPortalShell>
  );
}
