"use client";

import { useMemo, useSyncExternalStore } from "react";
import {
  createDemoStoreRepository,
  getDefaultDemoSessionId,
  getDemoSnapshotSync,
  subscribeDemoStore,
} from "@/lib/data/demo-store";
import { createSeedDemoSnapshot } from "@/lib/data/seed-fixtures";
import type { DemoSessionSnapshot } from "@/lib/types/domain";

const SSR_SNAPSHOT: DemoSessionSnapshot = createSeedDemoSnapshot(
  getDefaultDemoSessionId()
);

/**
 * Reactive client hook subscribed to the isolated DemoStoreRepository.
 * Returns both the current immutable snapshot and the typed async repository.
 */
export function useDemoStore(sessionId: string = getDefaultDemoSessionId()) {
  const repository = useMemo(
    () => createDemoStoreRepository(sessionId),
    [sessionId]
  );

  const snapshot = useSyncExternalStore(
    (onStoreChange) => subscribeDemoStore(sessionId, onStoreChange),
    () => getDemoSnapshotSync(sessionId),
    () => SSR_SNAPSHOT
  );

  return { snapshot, repository };
}
