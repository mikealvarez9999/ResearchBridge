"use client";

import type { ReactNode } from "react";
import { PortalShellClient } from "@/components/patterns/PortalShellClient";
import { useDemoStore } from "@/lib/data/use-demo-store";
import type { SessionUser } from "@/lib/types/domain";

export interface SharedPortalShellProps {
  pageTitle: string;
  isDemoMode?: boolean;
  sessionUser?: SessionUser | null;
  children: ReactNode;
}

/**
 * Portal shell wrapper for shared cross-role routes (/channels/[projectId], /notifications)
 * that binds to the authenticated Pilot user or active Demo role.
 */
export function SharedPortalShell({
  pageTitle,
  isDemoMode = true,
  sessionUser = null,
  children,
}: SharedPortalShellProps) {
  const { snapshot } = useDemoStore();
  const effectiveRole =
    !isDemoMode && sessionUser ? sessionUser.role : snapshot.activeRole;

  return (
    <PortalShellClient
      role={effectiveRole}
      pageTitle={pageTitle}
      isDemoMode={isDemoMode}
      sessionUser={sessionUser}
    >
      {children}
    </PortalShellClient>
  );
}
