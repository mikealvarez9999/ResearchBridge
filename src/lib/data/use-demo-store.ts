"use client";

import { createContext, useContext, useMemo, useSyncExternalStore } from "react";
import {
  createDemoStoreRepository,
  getDefaultDemoSessionId,
  getDemoSnapshotSync,
  subscribeDemoStore,
} from "@/lib/data/demo-store";
import type { ResearchBridgeRepository } from "@/lib/data/repository";
import {
  createSeedDemoSnapshot,
  DEMO_ROLE_USER_IDS,
} from "@/lib/data/seed-fixtures";
import type {
  DemoSessionSnapshot,
  SessionUser,
  UserRole,
} from "@/lib/types/domain";

const SSR_SNAPSHOT: DemoSessionSnapshot = createSeedDemoSnapshot(
  getDefaultDemoSessionId()
);

export interface PortalDataContextValue {
  snapshot: DemoSessionSnapshot;
  repository: ResearchBridgeRepository;
  isDemoMode: boolean;
  isAdminSandbox: boolean;
  sessionUser: SessionUser | null;
  activeUserId: string;
  resolveRoleUserId: (role: UserRole) => string;
}

export const PortalDataContext = createContext<PortalDataContextValue | null>(
  null
);

/**
 * Reactive client store hook.
 * - Inside `PortalDataProvider` in Pilot Mode or DB-backed Admin Demo Sandbox,
 *   returns the hydrated Postgres snapshot and `/api/portal/action` repository.
 * - In local Demo Mode (or standalone unit tests), returns the isolated DemoStoreRepository.
 */
export function useDemoStore(
  sessionId: string = getDefaultDemoSessionId()
): PortalDataContextValue {
  const portalCtx = useContext(PortalDataContext);

  const repository = useMemo(
    () => createDemoStoreRepository(sessionId),
    [sessionId]
  );

  const snapshot = useSyncExternalStore(
    (onStoreChange) => subscribeDemoStore(sessionId, onStoreChange),
    () => getDemoSnapshotSync(sessionId),
    () => SSR_SNAPSHOT
  );

  if (portalCtx) {
    return portalCtx;
  }

  return {
    snapshot,
    repository,
    isDemoMode: true,
    isAdminSandbox: false,
    sessionUser: null,
    activeUserId: DEMO_ROLE_USER_IDS[snapshot.activeRole],
    resolveRoleUserId: (role: UserRole) => DEMO_ROLE_USER_IDS[role],
  };
}
