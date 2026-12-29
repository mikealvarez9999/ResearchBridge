import type { Metadata } from "next";
import type { ReactNode } from "react";
import { NOINDEX_ROBOTS } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  title: "Design system audit | ResearchBridge IUB CSE",
  description: "Internal design system and accessibility verification surface.",
  robots: NOINDEX_ROBOTS,
};

export default function DesignSystemAuditLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
