import {
  createDemoStoreRepository,
  getDefaultDemoSessionId,
} from "@/lib/data/demo-store";
import type { ResearchBridgeRepository } from "@/lib/data/repository";

/**
 * Resolves the active ResearchBridgeRepository:
 * - In the browser (`typeof window !== "undefined"`), always returns the isolated DemoStoreRepository.
 * - On the server in pilot mode (`DEMO_MODE=false`), returns production DrizzleRepository (`demoSessionId: null`).
 * - On the server in Demo Mode with PostgreSQL configured (`DATABASE_URL` present), returns isolated
 *   DrizzleRepository scoped strictly to the active `demoSessionId`.
 * - On the server in local Demo Mode without `DATABASE_URL`, returns DemoStoreRepository(sessionId).
 */
export async function getRepository(
  sessionId: string = getDefaultDemoSessionId(),
  activeUserId?: string | null
): Promise<ResearchBridgeRepository> {
  if (typeof window !== "undefined") {
    return createDemoStoreRepository(sessionId);
  }

  const { validateEnv } = await import("@/lib/env");
  const env = validateEnv(process.env);
  const { tryGetDb } = await import("@/db");
  const db = tryGetDb();

  if (!env.demoMode) {
    if (!db) {
      throw new Error(
        "DATABASE_URL is required when DEMO_MODE=false (pilot mode)."
      );
    }
    const { createDrizzleRepository } = await import(
      "@/lib/data/drizzle-repository"
    );
    return createDrizzleRepository({
      demoSessionId: sessionId.startsWith("admin-demo-") ? sessionId : null,
      activeUserId,
      db,
    });
  }

  if (db) {
    const { createDrizzleRepository } = await import(
      "@/lib/data/drizzle-repository"
    );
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
export type {
  FacultyAvailabilityPatch,
  ResearchBridgeRepository,
  StudentOnboardingPatch,
} from "@/lib/data/repository";
