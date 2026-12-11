"use client";

import type { ReactNode } from "react";
import { PortalShellClient } from "@/components/patterns/PortalShellClient";
import { useDemoStore } from "@/lib/data/use-demo-store";
import type { DemoSessionSnapshot, SessionUser } from "@/lib/types/domain";

export interface SharedPortalShellProps {
  pageTitle: string;
  isDemoMode?: boolean;
  isAdminSandbox?: boolean;
  sessionUser?: SessionUser | null;
  initialSnapshot?: DemoSessionSnapshot | null;
  children: ReactNode;
}

/**
 * Portal shell wrapper for shared cross-role routes (/channels/[projectId], /notifications)
 * that binds to the authenticated Pilot user or active Demo role.
 */
export function SharedPortalShell({
  pageTitle,
  isDemoMode = true,
  isAdminSandbox = false,
  sessionUser = null,
  initialSnapshot = null,
  children,
}: SharedPortalShellProps) {
  const { snapshot } = useDemoStore();
  const effectiveRole =
    sessionUser && (!isDemoMode || isAdminSandbox)
      ? sessionUser.role
      : (initialSnapshot?.activeRole ?? snapshot.activeRole);

  return (
    <PortalShellClient
      role={effectiveRole}
      pageTitle={pageTitle}
      isDemoMode={isDemoMode}
      isAdminSandbox={isAdminSandbox}
      sessionUser={sessionUser}
      initialSnapshot={initialSnapshot}
    >
      {children}
    </PortalShellClient>
  );
}
