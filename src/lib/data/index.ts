import {
  createDemoStoreRepository,
  getDefaultDemoSessionId,
} from "@/lib/data/demo-store";
import type { ResearchBridgeRepository } from "@/lib/data/repository";

/**
 * Resolves the active ResearchBridgeRepository.
 * Uses DemoStoreRepository in Phases 1-3 and switches to DrizzleRepository in Phase 4.
 */
export async function getRepository(
  sessionId: string = getDefaultDemoSessionId()
): Promise<ResearchBridgeRepository> {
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
