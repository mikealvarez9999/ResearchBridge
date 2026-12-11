import { tryGetDb } from "@/db";
import {
  createDemoStoreRepository,
  getDefaultDemoSessionId,
} from "@/lib/data/demo-store";
import { createDrizzleRepository } from "@/lib/data/drizzle-repository";
import type { ResearchBridgeRepository } from "@/lib/data/repository";
import { validateEnv } from "@/lib/env";

/**
 * Resolves the active ResearchBridgeRepository:
 * - In pilot mode (`DEMO_MODE=false`), always returns production DrizzleRepository (`demoSessionId: null`).
 * - In Demo Mode with PostgreSQL configured (`DATABASE_URL` present), returns isolated DrizzleRepository
 *   scoped strictly to the active `demoSessionId`.
 * - In local Demo Mode without `DATABASE_URL`, returns isolated in-memory/localStorage DemoStoreRepository.
 */
export async function getRepository(
  sessionId: string = getDefaultDemoSessionId(),
  activeUserId?: string | null
): Promise<ResearchBridgeRepository> {
  const env = validateEnv(process.env);
  const db = tryGetDb();

  if (!env.demoMode) {
    if (!db) {
      throw new Error(
        "DATABASE_URL is required when DEMO_MODE=false (pilot mode)."
      );
    }
    return createDrizzleRepository({
      demoSessionId: null,
      activeUserId,
      db,
    });
  }

  if (db && typeof window === "undefined") {
    return createDrizzleRepository({
      demoSessionId: sessionId,
      activeUserId,
      db,
    });
  }

  return createDemoStoreRepository(sessionId);
}

export {
  createDemoStoreRepository,
  getDefaultDemoSessionId,
  getDemoSnapshotSync,
  subscribeDemoStore,
} from "@/lib/data/demo-store";
export { createDrizzleRepository } from "@/lib/data/drizzle-repository";
export type {
  FacultyAvailabilityPatch,
  ResearchBridgeRepository,
  StudentOnboardingPatch,
} from "@/lib/data/repository";
