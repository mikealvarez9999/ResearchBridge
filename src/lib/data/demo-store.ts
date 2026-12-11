import {
  addChannelLinkDraft,
  cloneChannel,
  markChannelReadDraft,
  removeChannelLinkDraft,
  requireChannelMember,
  saveChannelScratchpadDraft,
  sendChannelMessageDraft,
} from "@/lib/data/channels";
import {
  acceptApplicationDraft,
  acceptProposalDraft,
  declineApplicationDraft,
  declineProposalDraft,
  markApplicationViewedDraft,
  scheduleProposalMeetingDraft,
  shortlistApplicationDraft,
} from "@/lib/data/faculty-review";
import {
  addOngoingStudentDraft,
  bindInvitedUserOnSignInDraft,
} from "@/lib/data/ongoing-students";
import type {
  AcceptApplicationOptions,
  AddChannelLinkInput,
  AddOngoingStudentInput,
  ClonedProposalDraft,
  ScheduleProposalInput,
  CreatePostingInput,
  FacultyAvailabilityPatch,
  FacultyProfilePatch,
  ResearchBridgeRepository,
  SendChannelMessageInput,
  StudentOnboardingPatch,
  SubmitApplicationInput,
  SubmitProposalInput,
  UpdatePostingInput,
} from "@/lib/data/repository";
import { validateSafeHttpsUrl } from "@/lib/validators/url";
import {
  createSeedDemoSnapshot,
  DEMO_ROLE_USER_IDS,
} from "@/lib/data/seed-fixtures";
import { evaluateEligibility } from "@/lib/eligibility/evaluate";
import type {
  Application,
  AppNotification,
  AuditEvent,
  ChannelLink,
  ChannelMessage,
  CourseCatalogItem,
  DemoEmail,
  DemoSessionSnapshot,
  FacultyProfile,
  IdeaProposal,
  Posting,
  ResearchChannel,
  SkillCatalogItem,
  StaffProfile,
  StudentProfile,
  UserProfile,
  UserRole,
} from "@/lib/types/domain";

const STORAGE_KEY_PREFIX = "researchbridge.demo.v1:";
const DEFAULT_BROWSER_SESSION_ID = "browser-local-demo";

type StoreListener = () => void;

const globalForDemo = globalThis as typeof globalThis & {
  __rbDemoSessionSnapshots?: Map<string, DemoSessionSnapshot>;
  __rbDemoSessionListeners?: Map<string, Set<StoreListener>>;
};

const sessionSnapshots =
  globalForDemo.__rbDemoSessionSnapshots ??
  (globalForDemo.__rbDemoSessionSnapshots = new Map<string, DemoSessionSnapshot>());
const sessionListeners =
  globalForDemo.__rbDemoSessionListeners ??
  (globalForDemo.__rbDemoSessionListeners = new Map<string, Set<StoreListener>>());

function cloneSnapshot(snapshot: DemoSessionSnapshot): DemoSessionSnapshot {
  return JSON.parse(JSON.stringify(snapshot)) as DemoSessionSnapshot;
}

function canUseLocalStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function loadFromLocalStorage(sessionId: string): DemoSessionSnapshot | null {
  if (!canUseLocalStorage()) return null;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_KEY_PREFIX}${sessionId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DemoSessionSnapshot;
    if (parsed && parsed.sessionId === sessionId && Array.isArray(parsed.postings)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function saveToLocalStorage(snapshot: DemoSessionSnapshot): void {
  if (!canUseLocalStorage()) return;
  try {
    window.localStorage.setItem(
      `${STORAGE_KEY_PREFIX}${snapshot.sessionId}`,
      JSON.stringify(snapshot)
    );
  } catch {
    // Ignore storage quota errors in restricted browsing contexts.
  }
}

function getOrCreateSnapshot(sessionId: string): DemoSessionSnapshot {
  const existing = sessionSnapshots.get(sessionId);
  if (existing) return existing;

  const persisted = loadFromLocalStorage(sessionId);
  const initial = persisted ?? createSeedDemoSnapshot(sessionId);
  sessionSnapshots.set(sessionId, initial);
  return initial;
}

function notifySessionListeners(sessionId: string): void {
  const listeners = sessionListeners.get(sessionId);
  if (!listeners) return;
  for (const listener of listeners) {
    listener();
  }
}

function commitSnapshot(sessionId: string, next: DemoSessionSnapshot): void {
  sessionSnapshots.set(sessionId, next);
  saveToLocalStorage(next);
  notifySessionListeners(sessionId);
}

export function subscribeDemoStore(
  sessionId: string,
  listener: StoreListener
): () => void {
  let listeners = sessionListeners.get(sessionId);
  if (!listeners) {
    listeners = new Set();
    sessionListeners.set(sessionId, listeners);
  }
  listeners.add(listener);
  return () => {
    listeners?.delete(listener);
  };
}

export function getDemoSnapshotSync(
  sessionId: string = DEFAULT_BROWSER_SESSION_ID
): DemoSessionSnapshot {
  return getOrCreateSnapshot(sessionId);
}

/**
 * Isolated, stateful DemoStoreRepository.
 * Every sessionId keeps its own state so concurrent tests and browser tabs never leak.
 */
export class DemoStoreRepository implements ResearchBridgeRepository {
  private readonly sessionId: string;

  constructor(sessionId: string = DEFAULT_BROWSER_SESSION_ID) {
    this.sessionId = sessionId;
    getOrCreateSnapshot(sessionId);
  }

  getSessionId(): string {
    return this.sessionId;
  }

  private read(): DemoSessionSnapshot {
    return getOrCreateSnapshot(this.sessionId);
  }

  private mutate(updater: (draft: DemoSessionSnapshot) => void): DemoSessionSnapshot {
    const draft = cloneSnapshot(this.read());
    updater(draft);
    commitSnapshot(this.sessionId, draft);
    return draft;
  }

  async getActiveUser(): Promise<UserProfile> {
    const state = this.read();
    const targetId = DEMO_ROLE_USER_IDS[state.activeRole];
    const found = state.users.find((u) => u.id === targetId) ?? state.users[0]!;
    return { ...found };
  }

  async switchDemoRole(role: UserRole): Promise<UserProfile> {
    const next = this.mutate((draft) => {
      draft.activeRole = role;
    });
    const targetId = DEMO_ROLE_USER_IDS[role];
    const found = next.users.find((u) => u.id === targetId) ?? next.users[0]!;
    return { ...found };
  }

  async resetDemoData(): Promise<void> {
    const fresh = createSeedDemoSnapshot(this.sessionId);
    commitSnapshot(this.sessionId, fresh);
  }

  async listSkills(): Promise<SkillCatalogItem[]> {
    return this.read().skills.map((s) => ({ ...s, aliases: [...s.aliases] }));
  }

  async listCourses(): Promise<CourseCatalogItem[]> {
    return this.read().courses.map((c) => ({ ...c }));
  }

  async getStudentProfile(userId: string): Promise<StudentProfile | null> {
    const profile = this.read().studentProfiles[userId];
    return profile
      ? {
          ...profile,
          skillIds: [...profile.skillIds],
          completedCourses: [...profile.completedCourses],
          researchInterests: [...profile.researchInterests],
        }
      : null;
  }

  async updateStudentOnboarding(
    userId: string,
    patch: StudentOnboardingPatch
  ): Promise<StudentProfile> {
    const next = this.mutate((draft) => {
      const existing = draft.studentProfiles[userId];
      const user = draft.users.find((u) => u.id === userId);
      const iubId = existing?.iubId ?? user?.iubId ?? "2111471";

      draft.studentProfiles[userId] = {
        userId,
        iubId,
        bio: patch.bio !== undefined ? patch.bio : (existing?.bio ?? ""),
        cgpa: patch.cgpa,
        semesterNumber: patch.semesterNumber,
        hoursPerWeek: patch.hoursPerWeek,
        skillIds: [...patch.skillIds],
        completedCourses: [...patch.completedCourses],
        researchInterests: [...patch.researchInterests],
        githubUrl: "githubUrl" in patch ? patch.githubUrl || undefined : existing?.githubUrl,
        linkedinUrl: "linkedinUrl" in patch ? patch.linkedinUrl || undefined : existing?.linkedinUrl,
        cvUrl: "cvUrl" in patch ? patch.cvUrl || undefined : existing?.cvUrl,
        emailNotificationsEnabled:
          patch.emailNotificationsEnabled ?? existing?.emailNotificationsEnabled ?? true,
      };
      if (user) {
        user.status = "active";
      }
    });

    return { ...next.studentProfiles[userId]! };
  }

  async getFacultyProfile(userId: string): Promise<FacultyProfile | null> {
    const profile = this.read().facultyProfiles[userId];
    return profile
      ? { ...profile, researchAreas: [...profile.researchAreas] }
      : null;
  }

  async listFaculty(): Promise<FacultyProfile[]> {
    return Object.values(this.read().facultyProfiles).map((f) => ({
      ...f,
      researchAreas: [...f.researchAreas],
    }));
  }

  async updateFacultyAvailability(
    facultyId: string,
    patch: FacultyAvailabilityPatch
  ): Promise<FacultyProfile> {
    const next = this.mutate((draft) => {
      const profile = draft.facultyProfiles[facultyId];
      if (!profile) {
        throw new Error("NOT_FOUND");
      }
      if (typeof patch.acceptingStudents === "boolean") {
        profile.acceptingStudents = patch.acceptingStudents;
      }
      if (typeof patch.acceptingProposals === "boolean") {
        profile.acceptingProposals = patch.acceptingProposals;
      }
    });
    return { ...next.facultyProfiles[facultyId]! };
  }

  async updateFacultyProfile(
    facultyId: string,
    patch: FacultyProfilePatch
  ): Promise<FacultyProfile> {
    const next = this.mutate((draft) => {
      const profile = draft.facultyProfiles[facultyId];
      if (!profile) throw new Error("NOT_FOUND");
      if (patch.name !== undefined && patch.name.trim()) {
        profile.name = patch.name.trim();
        const userRow = draft.users.find((u) => u.id === facultyId);
        if (userRow) userRow.name = profile.name;
      }
      if (patch.designation !== undefined) {
        profile.designation = patch.designation.trim() || "Faculty";
      }
      if (patch.officeRoom !== undefined) {
        profile.officeRoom = patch.officeRoom.trim() || "CSE Wing";
      }
      if (patch.education !== undefined) {
        profile.education = patch.education.trim() || undefined;
      }
      if (patch.researchAreas !== undefined) {
        profile.researchAreas = patch.researchAreas
          .map((a) => a.trim())
          .filter(Boolean);
      }
    });
    return { ...next.facultyProfiles[facultyId]! };
  }

  async getStaffProfile(userId: string): Promise<StaffProfile | null> {
    const profile = this.read().staffProfiles[userId];
    return profile ? { ...profile } : null;
  }

  async listPostings(filter?: {
    status?: Posting["status"];
    facultyId?: string;
  }): Promise<Posting[]> {
    return this.read()
      .postings.filter((p) => {
        if (filter?.status && p.status !== filter.status) return false;
        if (filter?.facultyId && p.facultyId !== filter.facultyId) return false;
        return true;
      })
      .map((p) => ({
        ...p,
        responsibilities: [...p.responsibilities],
        requiredCourses: [...p.requiredCourses],
        requiredSkillIds: [...p.requiredSkillIds],
        preferredSkillIds: [...p.preferredSkillIds],
        circularPdf: p.circularPdf ? { ...p.circularPdf } : undefined,
      }));
  }

  async getPostingById(postingId: string): Promise<Posting | null> {
    const found = this.read().postings.find((p) => p.id === postingId);
    return found
      ? {
          ...found,
          responsibilities: [...found.responsibilities],
          requiredCourses: [...found.requiredCourses],
          requiredSkillIds: [...found.requiredSkillIds],
          preferredSkillIds: [...found.preferredSkillIds],
          circularPdf: found.circularPdf ? { ...found.circularPdf } : undefined,
        }
      : null;
  }

  async createPosting(input: CreatePostingInput): Promise<Posting> {
    const nowIso = new Date().toISOString();
    let safeReferenceUrl: string | undefined;
    if (input.referenceUrl && input.referenceUrl.trim().length > 0) {
      const check = validateSafeHttpsUrl(input.referenceUrl);
      if (!check.ok) {
        throw new Error(check.message);
      }
      safeReferenceUrl = check.url;
    }

    let created: Posting | null = null;

    this.mutate((draft) => {
      const actor = draft.users.find((u) => u.id === input.actorId);
      const faculty = draft.facultyProfiles[input.facultyId];
      if (!actor || !faculty) {
        throw new Error("NOT_FOUND");
      }

      if (actor.role === "student") {
        throw new Error("FORBIDDEN");
      }
      if (actor.role === "faculty" && input.facultyId !== actor.id) {
        throw new Error("FORBIDDEN");
      }

      const isProxy = actor.role === "staff" || Boolean(input.postedByStaffId);
      const staffUser = isProxy
        ? draft.users.find(
            (u) => u.id === (input.postedByStaffId ?? actor.id)
          )
        : undefined;

      const posting: Posting = {
        id: `post-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        facultyId: faculty.userId,
        facultyName: faculty.name,
        facultyDesignation: faculty.designation,
        postedByStaffId: isProxy ? (staffUser?.id ?? actor.id) : undefined,
        postedByStaffName: isProxy ? (staffUser?.name ?? actor.name) : undefined,
        proxyChannel: isProxy ? input.proxyChannel : undefined,
        proxyReference: isProxy ? input.proxyReference?.trim() || undefined : undefined,
        title: input.title.trim(),
        type: input.type,
        stage: input.stage,
        description: input.description.trim(),
        responsibilities: input.responsibilities.map((r) => r.trim()).filter(Boolean),
        openings: input.openings,
        filledCount: 0,
        hoursPerWeek: input.hoursPerWeek,
        duration: input.duration.trim(),
        fundingType: input.fundingType,
        authorshipPlan: input.authorshipPlan.trim(),
        requiredCourses: [...input.requiredCourses],
        minCgpa: input.minCgpa,
        requiredSkillIds: [...input.requiredSkillIds],
        preferredSkillIds: [...input.preferredSkillIds],
        applyBy: input.applyBy.trim(),
        referenceUrl: safeReferenceUrl,
        status: input.status,
        circularPdf: input.circularPdf ? { ...input.circularPdf } : undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      draft.postings.unshift(posting);
      created = {
        ...posting,
        responsibilities: [...posting.responsibilities],
        requiredCourses: [...posting.requiredCourses],
        requiredSkillIds: [...posting.requiredSkillIds],
        preferredSkillIds: [...posting.preferredSkillIds],
        circularPdf: posting.circularPdf ? { ...posting.circularPdf } : undefined,
      };

      const auditAction = isProxy
        ? "proxy_posting.created"
        : posting.status === "open"
          ? "posting.published"
          : "posting.draft_saved";

      draft.auditEvents.unshift({
        id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: auditAction,
        summary: isProxy
          ? `Published ${posting.title} for ${faculty.name} (${posting.proxyChannel ?? "staff"} intake).`
          : posting.status === "open"
            ? `${actor.name} published research posting "${posting.title}".`
            : `${actor.name} saved draft posting "${posting.title}".`,
        targetType: "posting",
        targetId: posting.id,
        createdAt: nowIso,
      });

      if (isProxy && posting.status === "open" && input.emailFacultyCopy) {
        draft.notifications.unshift({
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          userId: faculty.userId,
          category: "postings",
          title: `Proxy posting published: ${posting.title}`,
          body: `${actor.name} (CSE Office) published a research posting on your behalf.`,
          actionUrl: "/faculty/postings",
          isRead: false,
          createdAt: nowIso,
        });

        draft.demoEmails.unshift({
          id: `mail-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          toEmail: faculty.email,
          toName: faculty.name,
          subject: `Proxy posting published on your behalf: ${posting.title}`,
          paragraphs: [
            `Dear ${faculty.name},`,
            `${actor.name} (CSE Office) published "${posting.title}" on your behalf.`,
            "You can edit details or review incoming applicants anytime in ResearchBridge.",
          ],
          htmlBody: `<p>Dear ${faculty.name},</p><p>${actor.name} (CSE Office) published <strong>${posting.title}</strong> on your behalf.</p><p>Manage it anytime in ResearchBridge.</p>`,
          textBody: `Dear ${faculty.name},\n\n${actor.name} (CSE Office) published "${posting.title}" on your behalf.\n\nManage it at /faculty/postings`,
          deepLinkUrl: "/faculty/postings",
          triggeredByEvent: "proxy_posting.created",
          createdAt: nowIso,
          isRead: false,
        });
      }
    });

    if (!created) {
      throw new Error("NOT_FOUND");
    }
    return created;
  }

  async updatePosting(
    postingId: string,
    patch: UpdatePostingInput
  ): Promise<Posting> {
    const nowIso = new Date().toISOString();
    let safeReferenceUrl: string | null | undefined = patch.referenceUrl;
    if (typeof patch.referenceUrl === "string" && patch.referenceUrl.trim().length > 0) {
      const check = validateSafeHttpsUrl(patch.referenceUrl);
      if (!check.ok) {
        throw new Error(check.message);
      }
      safeReferenceUrl = check.url;
    } else if (patch.referenceUrl === "") {
      safeReferenceUrl = null;
    }

    let updated: Posting | null = null;

    this.mutate((draft) => {
      const posting = draft.postings.find((p) => p.id === postingId);
      const actor = draft.users.find((u) => u.id === patch.actorId);
      if (!posting || !actor) {
        throw new Error("NOT_FOUND");
      }

      if (actor.role === "student") {
        throw new Error("FORBIDDEN");
      }
      if (actor.role === "faculty" && posting.facultyId !== actor.id) {
        throw new Error("FORBIDDEN");
      }
      if (actor.role === "staff" && posting.postedByStaffId !== actor.id) {
        throw new Error("FORBIDDEN");
      }

      const previousStatus = posting.status;

      if (patch.title !== undefined) posting.title = patch.title.trim();
      if (patch.type !== undefined) posting.type = patch.type;
      if (patch.stage !== undefined) posting.stage = patch.stage;
      if (patch.description !== undefined) posting.description = patch.description.trim();
      if (patch.responsibilities !== undefined) {
        posting.responsibilities = patch.responsibilities
          .map((r) => r.trim())
          .filter(Boolean);
      }
      if (patch.openings !== undefined) {
        posting.openings = Math.max(posting.filledCount, patch.openings);
      }
      if (patch.hoursPerWeek !== undefined) posting.hoursPerWeek = patch.hoursPerWeek;
      if (patch.duration !== undefined) posting.duration = patch.duration.trim();
      if (patch.fundingType !== undefined) posting.fundingType = patch.fundingType;
      if (patch.authorshipPlan !== undefined) {
        posting.authorshipPlan = patch.authorshipPlan.trim();
      }
      if (patch.requiredCourses !== undefined) {
        posting.requiredCourses = [...patch.requiredCourses];
      }
      if (patch.minCgpa !== undefined) {
        posting.minCgpa = patch.minCgpa === null ? undefined : patch.minCgpa;
      }
      if (patch.requiredSkillIds !== undefined) {
        posting.requiredSkillIds = [...patch.requiredSkillIds];
      }
      if (patch.preferredSkillIds !== undefined) {
        posting.preferredSkillIds = [...patch.preferredSkillIds];
      }
      if (patch.applyBy !== undefined) posting.applyBy = patch.applyBy.trim();
      if (safeReferenceUrl !== undefined) {
        posting.referenceUrl = safeReferenceUrl === null ? undefined : safeReferenceUrl;
      }
      if (patch.circularPdf !== undefined) {
        posting.circularPdf =
          patch.circularPdf === null ? undefined : { ...patch.circularPdf };
      }
      if (patch.status !== undefined) posting.status = patch.status;

      posting.updatedAt = nowIso;

      updated = {
        ...posting,
        responsibilities: [...posting.responsibilities],
        requiredCourses: [...posting.requiredCourses],
        requiredSkillIds: [...posting.requiredSkillIds],
        preferredSkillIds: [...posting.preferredSkillIds],
        circularPdf: posting.circularPdf ? { ...posting.circularPdf } : undefined,
      };

      const action =
        previousStatus === "draft" && posting.status === "open"
          ? "posting.published"
          : previousStatus === "closed" && posting.status === "open"
            ? "posting.reopened"
            : "posting.updated";

      draft.auditEvents.unshift({
        id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action,
        summary: `${actor.name} updated "${posting.title}" (${posting.status}).`,
        targetType: "posting",
        targetId: posting.id,
        createdAt: nowIso,
      });
    });

    if (!updated) {
      throw new Error("NOT_FOUND");
    }
    return updated;
  }

  async closePosting(postingId: string, actorId: string): Promise<Posting> {
    const nowIso = new Date().toISOString();
    let updated: Posting | null = null;

    this.mutate((draft) => {
      const posting = draft.postings.find((p) => p.id === postingId);
      const actor = draft.users.find((u) => u.id === actorId);
      if (!posting || !actor) {
        throw new Error("NOT_FOUND");
      }

      if (actor.role === "student") {
        throw new Error("FORBIDDEN");
      }
      if (actor.role === "faculty" && posting.facultyId !== actor.id) {
        throw new Error("FORBIDDEN");
      }
      if (actor.role === "staff" && posting.postedByStaffId !== actor.id) {
        throw new Error("FORBIDDEN");
      }

      posting.status = "closed";
      posting.updatedAt = nowIso;

      updated = {
        ...posting,
        responsibilities: [...posting.responsibilities],
        requiredCourses: [...posting.requiredCourses],
        requiredSkillIds: [...posting.requiredSkillIds],
        preferredSkillIds: [...posting.preferredSkillIds],
        circularPdf: posting.circularPdf ? { ...posting.circularPdf } : undefined,
      };

      draft.auditEvents.unshift({
        id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: "posting.closed",
        summary: `${actor.name} closed research posting "${posting.title}" to new applications.`,
        targetType: "posting",
        targetId: posting.id,
        createdAt: nowIso,
      });
    });

    if (!updated) {
      throw new Error("NOT_FOUND");
    }
    return updated;
  }

  async listSavedPostingIds(studentId: string): Promise<string[]> {
    return [...(this.read().savedPostingIdsByStudent[studentId] ?? [])];
  }

  async toggleSavedPosting(
    studentId: string,
    postingId: string
  ): Promise<boolean> {
    let isSaved = false;
    this.mutate((draft) => {
      const current = new Set(draft.savedPostingIdsByStudent[studentId] ?? []);
      if (current.has(postingId)) {
        current.delete(postingId);
        isSaved = false;
      } else {
        current.add(postingId);
        isSaved = true;
      }
      draft.savedPostingIdsByStudent[studentId] = Array.from(current);
    });
    return isSaved;
  }

  async listApplications(filter?: {
    studentId?: string;
    facultyId?: string;
    postingId?: string;
  }): Promise<Application[]> {
    return this.read()
      .applications.filter((a) => {
        if (filter?.studentId && a.studentId !== filter.studentId) return false;
        if (filter?.facultyId && a.facultyId !== filter.facultyId) return false;
        if (filter?.postingId && a.postingId !== filter.postingId) return false;
        return true;
      })
      .map((a) => ({ ...a }));
  }

  async submitApplication(input: SubmitApplicationInput): Promise<Application> {
    const nowIso = new Date().toISOString();
    const activeStatuses = new Set<Application["status"]>([
      "submitted",
      "under_review",
      "shortlisted",
      "accepted",
    ]);
    let createdApp: Application | null = null;

    this.mutate((draft) => {
      const posting = draft.postings.find((p) => p.id === input.postingId);
      const student = draft.users.find((u) => u.id === input.studentId);
      const profile = draft.studentProfiles[input.studentId];

      if (!posting || !student || !profile) {
        throw new Error("NOT_FOUND");
      }

      if (posting.status !== "open") {
        throw new Error("This posting is no longer open for applications.");
      }

      const hasDuplicate = draft.applications.some(
        (a) =>
          a.studentId === input.studentId &&
          a.postingId === input.postingId &&
          activeStatuses.has(a.status)
      );
      if (hasDuplicate) {
        throw new Error("DUPLICATE_APPLICATION");
      }

      const skillLabels = Object.fromEntries(
        draft.skills.map((s) => [s.id, s.label])
      );
      const eligibility = evaluateEligibility(
        {
          cgpa: profile.cgpa,
          hoursPerWeek: input.hoursPerWeek,
          completedCourses: profile.completedCourses,
          skillIds: profile.skillIds,
        },
        posting,
        skillLabels
      );

      const newId = `app-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const trimmedPortfolio = input.portfolioUrl?.trim();

      const application: Application = {
        id: newId,
        postingId: posting.id,
        postingTitle: posting.title,
        facultyId: posting.facultyId,
        facultyName: posting.facultyName,
        studentId: student.id,
        studentName: student.name,
        studentIubId: profile.iubId,
        studentCgpa: profile.cgpa,
        studentSemester: profile.semesterNumber,
        motivation: input.motivation.trim(),
        relevantExperience: input.relevantExperience.trim(),
        portfolioUrl: trimmedPortfolio ? trimmedPortfolio : undefined,
        hoursPerWeek: input.hoursPerWeek,
        status: "submitted",
        enrolmentType:
          eligibility.tier === "eligible" ? "standard" : "exceptional",
        waitingDays: 0,
        eligibilityTier: eligibility.tier,
        eligibilityScore: eligibility.score,
        matchedSkillsCount: eligibility.requiredSkillsMatched,
        requiredSkillsCount: eligibility.requiredSkillsTotal,
        createdAt: nowIso,
      };

      draft.applications.unshift(application);
      createdApp = { ...application };

      draft.auditEvents.unshift({
        id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        actorId: student.id,
        actorName: student.name,
        actorRole: "student",
        action: "application.submitted",
        summary: `${student.name} (${profile.iubId}) applied to ${posting.title}.`,
        targetType: "application",
        targetId: application.id,
        createdAt: nowIso,
      });

      draft.notifications.unshift({
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        userId: posting.facultyId,
        category: "applications",
        title: `New application from ${student.name}`,
        body: `${student.name} (${profile.iubId}) applied for ${posting.title} (${eligibility.score}% match).`,
        actionUrl: "/faculty/applicants",
        isRead: false,
        createdAt: nowIso,
      });

      const faculty = draft.facultyProfiles[posting.facultyId];
      if (faculty) {
        draft.demoEmails.unshift({
          id: `mail-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          toEmail: faculty.email,
          toName: faculty.name,
          subject: `New application: ${student.name} for ${posting.title}`,
          paragraphs: [
            `Dear ${faculty.name},`,
            `${student.name} (${profile.iubId}, CGPA ${profile.cgpa.toFixed(2)}) submitted an application for ${posting.title} (${eligibility.score}% match).`,
            "Open ResearchBridge to review the eligibility breakdown, motivation, and portfolio.",
          ],
          htmlBody: `<p>Dear ${faculty.name},</p><p><strong>${student.name} (${profile.iubId}, CGPA ${profile.cgpa.toFixed(2)})</strong> submitted an application for <strong>${posting.title}</strong> (${eligibility.score}% match).</p><p>Open ResearchBridge to review the eligibility breakdown, motivation, and portfolio.</p>`,
          textBody: `Dear ${faculty.name},\n\n${student.name} (${profile.iubId}, CGPA ${profile.cgpa.toFixed(2)}) applied for ${posting.title} (${eligibility.score}% match).\n\nReview at /faculty#faculty-queue`,
          deepLinkUrl: "/faculty#faculty-queue",
          triggeredByEvent: "application.submitted",
          createdAt: nowIso,
          isRead: false,
        });
      }
    });

    if (!createdApp) {
      throw new Error("NOT_FOUND");
    }
    return createdApp;
  }

  async withdrawApplication(
    applicationId: string,
    studentId: string
  ): Promise<Application> {
    const nowIso = new Date().toISOString();
    const pendingStatuses = new Set<Application["status"]>([
      "submitted",
      "under_review",
      "shortlisted",
    ]);
    let updatedApp: Application | null = null;

    this.mutate((draft) => {
      const app = draft.applications.find((a) => a.id === applicationId);
      if (!app) {
        throw new Error("NOT_FOUND");
      }
      if (app.studentId !== studentId) {
        throw new Error("FORBIDDEN");
      }
      if (!pendingStatuses.has(app.status)) {
        throw new Error("Only pending applications can be withdrawn.");
      }

      app.status = "withdrawn";
      app.decidedAt = nowIso;
      updatedApp = { ...app };

      const student = draft.users.find((u) => u.id === studentId);
      draft.auditEvents.unshift({
        id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        actorId: studentId,
        actorName: student?.name ?? app.studentName,
        actorRole: "student",
        action: "application.withdrawn",
        summary: `${app.studentName} withdrew their application for ${app.postingTitle}.`,
        targetType: "application",
        targetId: app.id,
        createdAt: nowIso,
      });
    });

    if (!updatedApp) {
      throw new Error("NOT_FOUND");
    }
    return updatedApp;
  }

  async markFacultyNotifiedByStaff(
    applicationId: string,
    staffUserId: string
  ): Promise<Application> {
    const nowIso = new Date().toISOString();
    let updatedApp: Application | null = null;

    this.mutate((draft) => {
      const app = draft.applications.find((a) => a.id === applicationId);
      const staff = draft.users.find((u) => u.id === staffUserId);
      const faculty = app
        ? draft.facultyProfiles[app.facultyId]
        : undefined;

      if (!app || !staff) {
        throw new Error("NOT_FOUND");
      }

      app.facultyNotifiedByStaffAt = nowIso;
      updatedApp = { ...app };

      draft.auditEvents.unshift({
        id: `audit-${Date.now()}`,
        actorId: staff.id,
        actorName: staff.name,
        actorRole: "staff",
        action: "staff.faculty_reminded",
        summary: `Marked ${app.facultyName} updated about ${app.studentName} (${app.studentIubId}) waiting ${app.waitingDays} days on ${app.postingTitle}.`,
        targetType: "application",
        targetId: app.id,
        createdAt: nowIso,
      });

      if (faculty) {
        draft.demoEmails.unshift({
          id: `mail-${Date.now()}`,
          toEmail: faculty.email,
          toName: faculty.name,
          subject: `Reminder: ${app.studentName} awaiting review (${app.waitingDays} days)`,
          paragraphs: [
            `Dear ${faculty.name},`,
            `${staff.name} (CSE Office) logged a friendly reminder that ${app.studentName} (${app.studentIubId}) has been waiting ${app.waitingDays} days on your posting ${app.postingTitle}.`,
            "Open ResearchBridge to review the applicant eligibility breakdown and respond.",
          ],
          htmlBody: `<p>Dear ${faculty.name},</p><p>${staff.name} (CSE Office) logged a friendly reminder that <strong>${app.studentName} (${app.studentIubId})</strong> has been waiting <strong>${app.waitingDays} days</strong> on your posting <strong>${app.postingTitle}</strong>.</p><p>Open ResearchBridge to review the applicant eligibility breakdown and respond.</p>`,
          textBody: `Dear ${faculty.name},\n\n${staff.name} (CSE Office) logged a reminder for ${app.studentName} (${app.studentIubId}) waiting ${app.waitingDays} days on ${app.postingTitle}.\n\nReview at /faculty#faculty-queue`,
          deepLinkUrl: "/faculty#faculty-queue",
          triggeredByEvent: "staff.faculty_reminded",
          createdAt: nowIso,
          isRead: false,
        });
      }
    });

    if (!updatedApp) {
      throw new Error("NOT_FOUND");
    }
    return updatedApp;
  }

  async markApplicationViewed(
    applicationId: string,
    actorId: string
  ): Promise<Application> {
    return this.runReview((draft, nowIso) =>
      markApplicationViewedDraft(draft, applicationId, actorId, nowIso)
    );
  }

  async shortlistApplication(
    applicationId: string,
    actorId: string
  ): Promise<Application> {
    return this.runReview((draft, nowIso) =>
      shortlistApplicationDraft(draft, applicationId, actorId, nowIso)
    );
  }

  async declineApplication(
    applicationId: string,
    actorId: string,
    reason?: string
  ): Promise<Application> {
    return this.runReview((draft, nowIso) =>
      declineApplicationDraft(draft, applicationId, actorId, reason, nowIso)
    );
  }

  async acceptApplication(
    applicationId: string,
    actorId: string,
    options: AcceptApplicationOptions
  ): Promise<Application> {
    return this.runReview((draft, nowIso) =>
      acceptApplicationDraft(draft, applicationId, actorId, options, nowIso)
    );
  }

  async scheduleProposalMeeting(
    proposalId: string,
    actorId: string,
    input: ScheduleProposalInput
  ): Promise<IdeaProposal> {
    return this.runReview((draft, nowIso) =>
      scheduleProposalMeetingDraft(draft, proposalId, actorId, input, nowIso)
    );
  }

  async acceptProposal(
    proposalId: string,
    actorId: string
  ): Promise<IdeaProposal> {
    return this.runReview((draft, nowIso) =>
      acceptProposalDraft(draft, proposalId, actorId, nowIso)
    );
  }

  async declineProposal(
    proposalId: string,
    actorId: string,
    reason?: string
  ): Promise<IdeaProposal> {
    return this.runReview((draft, nowIso) =>
      declineProposalDraft(draft, proposalId, actorId, reason, nowIso)
    );
  }

  private runReview<T>(
    action: (draft: DemoSessionSnapshot, nowIso: string) => T
  ): T {
    let result: T | undefined;
    this.mutate((draft) => {
      result = action(draft, new Date().toISOString());
    });
    return result as T;
  }

  async listProposals(filter?: {
    studentId?: string;
    facultyId?: string;
  }): Promise<IdeaProposal[]> {
    return this.read()
      .proposals.filter((p) => {
        if (filter?.studentId && p.studentId !== filter.studentId) return false;
        if (filter?.facultyId && p.facultyId !== filter.facultyId) return false;
        return true;
      })
      .map((p) => ({
        ...p,
        teammateIubIds: [...p.teammateIubIds],
        appointment: p.appointment ? { ...p.appointment } : undefined,
      }));
  }

  async submitIdeaProposal(input: SubmitProposalInput): Promise<IdeaProposal> {
    const nowIso = new Date().toISOString();
    const trimmedTitle = input.title.trim();
    const trimmedProblem = input.problem.trim();
    const trimmedApproach = input.approach.trim();
    const trimmedOutcome = input.expectedOutcome.trim();
    const trimmedAvailability = input.availabilitySummary.trim();

    if (
      !trimmedTitle ||
      !trimmedProblem ||
      !trimmedApproach ||
      !trimmedOutcome ||
      !trimmedAvailability
    ) {
      throw new Error(
        "Complete all required proposal sections and availability before sending."
      );
    }

    let safeSupportingUrl: string | undefined;
    if (input.supportingUrl && input.supportingUrl.trim().length > 0) {
      const urlCheck = validateSafeHttpsUrl(input.supportingUrl);
      if (!urlCheck.ok) {
        throw new Error(urlCheck.message);
      }
      safeSupportingUrl = urlCheck.url;
    }

    const cleanedTeammates = Array.from(
      new Set(input.teammateIubIds.map((id) => id.trim()).filter(Boolean))
    );
    for (const id of cleanedTeammates) {
      if (!/^\d{7}$/.test(id)) {
        throw new Error(
          "Teammate IUB IDs must be 7-digit numbers (for example, 2120843)."
        );
      }
    }

    let createdProposal: IdeaProposal | null = null;

    this.mutate((draft) => {
      const student = draft.users.find((u) => u.id === input.studentId);
      const profile = draft.studentProfiles[input.studentId];
      const faculty = draft.facultyProfiles[input.facultyId];

      if (!student || !profile || !faculty) {
        throw new Error("NOT_FOUND");
      }

      if (!faculty.acceptingProposals) {
        throw new Error(
          `${faculty.name} is not accepting new proposals right now.`
        );
      }

      const hasActiveDuplicate = draft.proposals.some(
        (p) => p.draftId === input.draftId && p.status !== "declined"
      );
      if (hasActiveDuplicate) {
        throw new Error("DUPLICATE_PROPOSAL");
      }

      const proposal: IdeaProposal = {
        id: `prop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        draftId: input.draftId,
        studentId: student.id,
        studentName: student.name,
        studentIubId: profile.iubId,
        facultyId: faculty.userId,
        facultyName: faculty.name,
        title: trimmedTitle,
        problem: trimmedProblem,
        approach: trimmedApproach,
        expectedOutcome: trimmedOutcome,
        supportingUrl: safeSupportingUrl,
        teammateIubIds: cleanedTeammates,
        availabilitySummary: trimmedAvailability,
        status: "sent",
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      draft.proposals.unshift(proposal);
      createdProposal = {
        ...proposal,
        teammateIubIds: [...proposal.teammateIubIds],
      };

      draft.auditEvents.unshift({
        id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        actorId: student.id,
        actorName: student.name,
        actorRole: "student",
        action: "proposal.sent",
        summary: `${student.name} (${profile.iubId}) sent idea proposal "${proposal.title}" privately to ${faculty.name}.`,
        targetType: "proposal",
        targetId: proposal.id,
        createdAt: nowIso,
      });

      draft.notifications.unshift({
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        userId: faculty.userId,
        category: "proposals",
        title: `New idea proposal from ${student.name}`,
        body: `"${proposal.title}" was sent privately to you (${trimmedAvailability}).`,
        actionUrl: "/faculty/proposals",
        isRead: false,
        createdAt: nowIso,
      });

      draft.demoEmails.unshift({
        id: `mail-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        toEmail: faculty.email,
        toName: faculty.name,
        subject: `New idea proposal: ${proposal.title}`,
        paragraphs: [
          `Dear ${faculty.name},`,
          `${student.name} (${profile.iubId}) sent you a private research idea proposal: "${proposal.title}".`,
          `Student availability: ${trimmedAvailability}.`,
          "Open ResearchBridge to review the problem statement and offer a 20-minute meeting if it fits your lab.",
        ],
        htmlBody: `<p>Dear ${faculty.name},</p><p><strong>${student.name} (${profile.iubId})</strong> sent you a private research idea proposal: <strong>${proposal.title}</strong>.</p><p>Student availability: ${trimmedAvailability}.</p>`,
        textBody: `Dear ${faculty.name},\n\n${student.name} (${profile.iubId}) sent you a private research idea proposal: "${proposal.title}".\n\nReview at /faculty#faculty-queue`,
        deepLinkUrl: "/faculty#faculty-queue",
        triggeredByEvent: "proposal.sent",
        createdAt: nowIso,
        isRead: false,
      });
    });

    if (!createdProposal) {
      throw new Error("NOT_FOUND");
    }
    return createdProposal;
  }

  async confirmProposalAppointment(proposalId: string): Promise<IdeaProposal> {
    const nowIso = new Date().toISOString();
    let updated: IdeaProposal | null = null;

    this.mutate((draft) => {
      const target = draft.proposals.find((p) => p.id === proposalId);
      if (!target || !target.appointment) {
        throw new Error("NOT_FOUND");
      }
      target.status = "appointment_confirmed";
      target.appointment.status = "confirmed";
      target.updatedAt = nowIso;
      updated = {
        ...target,
        teammateIubIds: [...target.teammateIubIds],
        appointment: { ...target.appointment },
      };

      draft.auditEvents.unshift({
        id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        actorId: target.studentId,
        actorName: target.studentName,
        actorRole: "student",
        action: "proposal.appointment_confirmed",
        summary: `${target.studentName} confirmed the meeting slot with ${target.facultyName} for "${target.title}".`,
        targetType: "proposal",
        targetId: target.id,
        createdAt: nowIso,
      });
    });

    if (!updated) {
      throw new Error("NOT_FOUND");
    }
    return updated;
  }

  async requestProposalReschedule(
    proposalId: string,
    studentId: string,
    note: string
  ): Promise<IdeaProposal> {
    const nowIso = new Date().toISOString();
    const trimmedNote = note.trim();
    if (trimmedNote.length < 5) {
      throw new Error(
        "Enter at least 5 characters explaining when you are available to meet."
      );
    }

    let updated: IdeaProposal | null = null;

    this.mutate((draft) => {
      const target = draft.proposals.find((p) => p.id === proposalId);
      if (!target || !target.appointment) {
        throw new Error("NOT_FOUND");
      }
      if (target.studentId !== studentId) {
        throw new Error("FORBIDDEN");
      }

      target.status = "reschedule_requested";
      target.appointment.status = "reschedule_requested";
      target.appointment.note = trimmedNote;
      target.updatedAt = nowIso;
      updated = {
        ...target,
        teammateIubIds: [...target.teammateIubIds],
        appointment: { ...target.appointment },
      };

      draft.auditEvents.unshift({
        id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        actorId: target.studentId,
        actorName: target.studentName,
        actorRole: "student",
        action: "proposal.reschedule_requested",
        summary: `${target.studentName} requested another meeting time with ${target.facultyName} for "${target.title}".`,
        targetType: "proposal",
        targetId: target.id,
        createdAt: nowIso,
      });

      draft.notifications.unshift({
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        userId: target.facultyId,
        category: "proposals",
        title: `Reschedule requested by ${target.studentName}`,
        body: `${target.studentName} asked for another time on "${target.title}": ${trimmedNote}`,
        actionUrl: "/faculty/proposals",
        isRead: false,
        createdAt: nowIso,
      });

      const faculty = draft.facultyProfiles[target.facultyId];
      if (faculty) {
        draft.demoEmails.unshift({
          id: `mail-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          toEmail: faculty.email,
          toName: faculty.name,
          subject: `Reschedule request: ${target.title}`,
          paragraphs: [
            `Dear ${faculty.name},`,
            `${target.studentName} (${target.studentIubId}) asked to reschedule the proposed meeting for "${target.title}".`,
            `Student note: "${trimmedNote}"`,
          ],
          htmlBody: `<p>Dear ${faculty.name},</p><p><strong>${target.studentName} (${target.studentIubId})</strong> asked to reschedule the meeting for <strong>${target.title}</strong>.</p><p>Note: ${trimmedNote}</p>`,
          textBody: `Dear ${faculty.name},\n\n${target.studentName} asked to reschedule the meeting for "${target.title}".\nNote: ${trimmedNote}`,
          deepLinkUrl: "/faculty#faculty-queue",
          triggeredByEvent: "proposal.reschedule_requested",
          createdAt: nowIso,
          isRead: false,
        });
      }
    });

    if (!updated) {
      throw new Error("NOT_FOUND");
    }
    return updated;
  }

  async cloneDeclinedProposal(
    proposalId: string,
    studentId: string
  ): Promise<ClonedProposalDraft> {
    const proposal = this.read().proposals.find((p) => p.id === proposalId);
    if (!proposal) {
      throw new Error("NOT_FOUND");
    }
    if (proposal.studentId !== studentId) {
      throw new Error("FORBIDDEN");
    }
    if (proposal.status !== "declined") {
      throw new Error(
        "Only declined proposals can be cloned and sent to another faculty member."
      );
    }

    return {
      draftId: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      clonedFromProposalId: proposal.id,
      previousFacultyId: proposal.facultyId,
      previousFacultyName: proposal.facultyName,
      title: proposal.title,
      problem: proposal.problem,
      approach: proposal.approach,
      expectedOutcome: proposal.expectedOutcome,
      supportingUrl: proposal.supportingUrl,
      teammateIubIds: [...proposal.teammateIubIds],
      availabilitySummary: proposal.availabilitySummary,
    };
  }

  async declineProposalForTest(
    proposalId: string,
    facultyMessage?: string
  ): Promise<IdeaProposal> {
    const nowIso = new Date().toISOString();
    let updated: IdeaProposal | null = null;

    this.mutate((draft) => {
      const target = draft.proposals.find((p) => p.id === proposalId);
      if (!target) {
        throw new Error("NOT_FOUND");
      }
      target.status = "declined";
      target.facultyMessage =
        facultyMessage ?? "Unable to supervise this topic this semester.";
      target.updatedAt = nowIso;
      updated = {
        ...target,
        teammateIubIds: [...target.teammateIubIds],
        appointment: target.appointment ? { ...target.appointment } : undefined,
      };
    });

    if (!updated) {
      throw new Error("NOT_FOUND");
    }
    return updated;
  }

  async listChannels(filter?: {
    userId?: string;
    role?: UserRole;
  }): Promise<ResearchChannel[]> {
    return this.read()
      .channels.filter((ch) => {
        if (!filter?.userId) return true;
        if (filter.role === "student") return ch.studentId === filter.userId;
        if (filter.role === "faculty") return ch.facultyId === filter.userId;
        return true;
      })
      .map((ch) => cloneChannel(ch));
  }

  async getChannel(
    channelId: string,
    actorId: string
  ): Promise<ResearchChannel | null> {
    const snap = this.read();
    const exists = snap.channels.find((c) => c.id === channelId);
    if (!exists) return null;
    const { channel } = requireChannelMember(snap, channelId, actorId);
    return cloneChannel(channel);
  }

  async listChannelMessages(
    channelId: string,
    actorId: string
  ): Promise<ChannelMessage[]> {
    const snap = this.read();
    const { channel } = requireChannelMember(snap, channelId, actorId);
    return cloneChannel(channel).messages;
  }

  async sendChannelMessage(
    input: SendChannelMessageInput
  ): Promise<ChannelMessage> {
    return this.runReview((draft, nowIso) =>
      sendChannelMessageDraft(draft, input, nowIso)
    );
  }

  async addChannelLink(input: AddChannelLinkInput): Promise<ChannelLink> {
    return this.runReview((draft, nowIso) =>
      addChannelLinkDraft(draft, input, nowIso)
    );
  }

  async removeChannelLink(
    channelId: string,
    linkId: string,
    actorId: string
  ): Promise<void> {
    this.runReview((draft, nowIso) => {
      removeChannelLinkDraft(draft, channelId, linkId, actorId, nowIso);
    });
  }

  async saveChannelScratchpad(
    channelId: string,
    actorId: string,
    scratchpad: string
  ): Promise<ResearchChannel> {
    return this.runReview((draft, nowIso) =>
      saveChannelScratchpadDraft(draft, channelId, actorId, scratchpad, nowIso)
    );
  }

  async markChannelRead(channelId: string, actorId: string): Promise<void> {
    this.mutate((draft) => {
      markChannelReadDraft(draft, channelId, actorId);
    });
  }

  async addOngoingStudent(
    input: AddOngoingStudentInput
  ): Promise<ResearchChannel> {
    return this.runReview((draft, nowIso) =>
      addOngoingStudentDraft(draft, input, nowIso)
    );
  }

  async bindInvitedUserOnSignIn(
    email: string,
    name?: string
  ): Promise<UserProfile> {
    let bound: UserProfile | undefined;
    this.mutate((draft) => {
      bound = bindInvitedUserOnSignInDraft(draft, email, name);
    });
    return bound!;
  }

  async listNotifications(userId: string): Promise<AppNotification[]> {
    return this.read()
      .notifications.filter((n) => n.userId === userId)
      .map((n) => ({ ...n }));
  }

  async markNotificationRead(notificationId: string): Promise<void> {
    this.mutate((draft) => {
      const target = draft.notifications.find((n) => n.id === notificationId);
      if (target) target.isRead = true;
    });
  }

  async markAllNotificationsRead(userId: string): Promise<void> {
    this.mutate((draft) => {
      for (const n of draft.notifications) {
        if (n.userId === userId) n.isRead = true;
      }
    });
  }

  async listAuditEvents(limit = 10): Promise<AuditEvent[]> {
    return this.read()
      .auditEvents.slice(0, limit)
      .map((event) => ({ ...event }));
  }

  async listDemoEmails(): Promise<DemoEmail[]> {
    return this.read().demoEmails.map((m) => ({ ...m }));
  }

  async markDemoEmailRead(emailId: string): Promise<void> {
    this.mutate((draft) => {
      const target = draft.demoEmails.find((m) => m.id === emailId);
      if (target) target.isRead = true;
    });
  }
}

const repoInstances = new Map<string, DemoStoreRepository>();

export function createDemoStoreRepository(
  sessionId: string = DEFAULT_BROWSER_SESSION_ID
): DemoStoreRepository {
  let instance = repoInstances.get(sessionId);
  if (!instance) {
    instance = new DemoStoreRepository(sessionId);
    repoInstances.set(sessionId, instance);
  }
  return instance;
}

export function getDefaultDemoSessionId(): string {
  return DEFAULT_BROWSER_SESSION_ID;
}
