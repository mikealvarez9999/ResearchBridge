"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { createPilotClientRepository } from "@/lib/data/pilot-client-repository";
import { DEMO_ROLE_USER_IDS } from "@/lib/data/seed-fixtures";
import {
  PortalDataContext,
  useDemoStore,
  type PortalDataContextValue,
} from "@/lib/data/use-demo-store";
import type {
  DemoSessionSnapshot,
  SessionUser,
  UserRole,
} from "@/lib/types/domain";

export interface PortalDataProviderProps {
  isDemoMode: boolean;
  isAdminSandbox?: boolean;
  sessionUser: SessionUser | null;
  initialSnapshot: DemoSessionSnapshot | null;
  children: ReactNode;
}

/**
 * Bridges server-hydrated Postgres snapshots into `useDemoStore()` for Pilot Mode
 * and Admin Demo Sandbox sessions, while preserving DemoStoreRepository in local Demo Mode.
 */
export function PortalDataProvider({
  isDemoMode,
  isAdminSandbox = false,
  sessionUser,
  initialSnapshot,
  children,
}: PortalDataProviderProps) {
  const fallbackDemo = useDemoStore();
  const useServerBackedStore = Boolean(
    initialSnapshot && (!isDemoMode || isAdminSandbox)
  );

  const [overrideSnapshot, setOverrideSnapshot] = useState<{
    base: DemoSessionSnapshot | null;
    next: DemoSessionSnapshot;
  } | null>(null);

  const serverSnapshot =
    overrideSnapshot && overrideSnapshot.base === initialSnapshot
      ? overrideSnapshot.next
      : initialSnapshot;

  const handleSnapshotUpdate = useCallback(
    (next: DemoSessionSnapshot) => {
      setOverrideSnapshot({ base: initialSnapshot, next });
    },
    [initialSnapshot]
  );

  const activeUserId = useMemo(() => {
    if (!isDemoMode && sessionUser) {
      return sessionUser.id;
    }
    if (isAdminSandbox && serverSnapshot) {
      return DEMO_ROLE_USER_IDS[serverSnapshot.activeRole];
    }
    return DEMO_ROLE_USER_IDS[fallbackDemo.snapshot.activeRole];
  }, [
    fallbackDemo.snapshot.activeRole,
    isAdminSandbox,
    isDemoMode,
    serverSnapshot,
    sessionUser,
  ]);

  const serverRepository = useMemo(() => {
    if (!useServerBackedStore || !serverSnapshot) return null;
    const currentSnapshot = serverSnapshot;
    return createPilotClientRepository({
      getSnapshot: () => currentSnapshot,
      onSnapshotUpdate: handleSnapshotUpdate,
      activeUserId,
    });
  }, [
    activeUserId,
    handleSnapshotUpdate,
    serverSnapshot,
    useServerBackedStore,
  ]);

  const value = useMemo<PortalDataContextValue>(() => {
    if (useServerBackedStore && serverSnapshot && serverRepository) {
      return {
        snapshot: serverSnapshot,
        repository: serverRepository,
        isDemoMode,
        isAdminSandbox,
        sessionUser,
        activeUserId,
        resolveRoleUserId: (role: UserRole) =>
          !isDemoMode && sessionUser
            ? sessionUser.id
            : DEMO_ROLE_USER_IDS[role],
      };
    }

    return {
      snapshot: fallbackDemo.snapshot,
      repository: fallbackDemo.repository,
      isDemoMode: true,
      isAdminSandbox: false,
      sessionUser: null,
      activeUserId: DEMO_ROLE_USER_IDS[fallbackDemo.snapshot.activeRole],
      resolveRoleUserId: (role: UserRole) => DEMO_ROLE_USER_IDS[role],
    };
  }, [
    activeUserId,
    fallbackDemo.repository,
    fallbackDemo.snapshot,
    isAdminSandbox,
    isDemoMode,
    serverRepository,
    serverSnapshot,
    sessionUser,
    useServerBackedStore,
  ]);

  return (
    <PortalDataContext.Provider value={value}>
      {children}
    </PortalDataContext.Provider>
  );
}
