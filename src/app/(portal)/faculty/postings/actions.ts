import { getRepository } from "@/lib/data";
import type {
  CreatePostingInput,
  ResearchBridgeRepository,
  UpdatePostingInput,
} from "@/lib/data/repository";
import type { CircularPdfAttachment, Posting } from "@/lib/types/domain";
import {
  validatePostingForm,
  type PostingFormInput,
} from "@/lib/validators/posting";

export interface PostingSubmissionActionInput extends PostingFormInput {
  actorId: string;
  postedByStaffId?: string;
  circularPdf?: CircularPdfAttachment | null;
  mode?: "faculty" | "staff";
}

/**
 * Shared posting lifecycle actions backed by ResearchBridgeRepository.
 * Client surfaces in Phase 3 pass the active browser repository so state
 * updates propagate immediately across faculty and student views; Phase 4
 * swaps getRepository() to DrizzleRepository on the server.
 */
export async function createPostingAction(
  input: PostingSubmissionActionInput,
  repository?: ResearchBridgeRepository
): Promise<Posting> {
  const repo = repository ?? (await getRepository());
  const validation = validatePostingForm(input, { mode: input.mode ?? "faculty" });
  if (!validation.ok) {
    throw new Error(validation.message);
  }

  const createPayload: CreatePostingInput = {
    actorId: input.actorId,
    facultyId: validation.data.facultyId,
    postedByStaffId: input.postedByStaffId,
    proxyChannel: validation.data.proxyChannel,
    proxyReference: validation.data.proxyReference,
    emailFacultyCopy: validation.data.emailFacultyCopy,
    title: validation.data.title,
    type: validation.data.type,
    stage: validation.data.stage,
    description: validation.data.description,
    responsibilities: validation.data.responsibilities,
    openings: validation.data.openings,
    hoursPerWeek: validation.data.hoursPerWeek,
    duration: validation.data.duration,
    fundingType: validation.data.fundingType,
    authorshipPlan: validation.data.authorshipPlan,
    requiredCourses: validation.data.requiredCourses,
    minCgpa: validation.data.minCgpa,
    requiredSkillIds: validation.data.requiredSkillIds,
    preferredSkillIds: validation.data.preferredSkillIds,
    applyBy: validation.data.applyBy,
    referenceUrl: validation.data.referenceUrl,
    circularPdf: input.circularPdf ?? undefined,
    status: validation.data.status === "draft" ? "draft" : "open",
  };

  return repo.createPosting(createPayload);
}

export async function updatePostingAction(
  postingId: string,
  input: PostingSubmissionActionInput,
  repository?: ResearchBridgeRepository
): Promise<Posting> {
  const repo = repository ?? (await getRepository());
  const validation = validatePostingForm(input, { mode: input.mode ?? "faculty" });
  if (!validation.ok) {
    throw new Error(validation.message);
  }

  const patch: UpdatePostingInput = {
    actorId: input.actorId,
    title: validation.data.title,
    type: validation.data.type,
    stage: validation.data.stage,
    description: validation.data.description,
    responsibilities: validation.data.responsibilities,
    openings: validation.data.openings,
    hoursPerWeek: validation.data.hoursPerWeek,
    duration: validation.data.duration,
    fundingType: validation.data.fundingType,
    authorshipPlan: validation.data.authorshipPlan,
    requiredCourses: validation.data.requiredCourses,
    minCgpa: validation.data.minCgpa ?? null,
    requiredSkillIds: validation.data.requiredSkillIds,
    preferredSkillIds: validation.data.preferredSkillIds,
    applyBy: validation.data.applyBy,
    referenceUrl: validation.data.referenceUrl ?? null,
    circularPdf: input.circularPdf === undefined ? undefined : input.circularPdf,
    status: validation.data.status,
  };

  return repo.updatePosting(postingId, patch);
}

export async function closePostingAction(
  postingId: string,
  actorId: string,
  repository?: ResearchBridgeRepository
): Promise<Posting> {
  const repo = repository ?? (await getRepository());
  return repo.closePosting(postingId, actorId);
}

export async function reopenPostingAction(
  postingId: string,
  actorId: string,
  repository?: ResearchBridgeRepository
): Promise<Posting> {
  const repo = repository ?? (await getRepository());
  return repo.updatePosting(postingId, { actorId, status: "open" });
}
