"use client";

import type { ReactNode } from "react";
import { PortalShellClient } from "@/components/patterns/PortalShellClient";
import { useDemoStore } from "@/lib/data/use-demo-store";

export interface SharedPortalShellProps {
  pageTitle: string;
  children: ReactNode;
}

/**
 * Portal shell wrapper for shared cross-role routes (/channels/[projectId], /notifications)
 * that dynamically binds to the active demo role.
 */
export function SharedPortalShell({
  pageTitle,
  children,
}: SharedPortalShellProps) {
  const { snapshot } = useDemoStore();
  return (
    <PortalShellClient role={snapshot.activeRole} pageTitle={pageTitle}>
      {children}
    </PortalShellClient>
  );
}
