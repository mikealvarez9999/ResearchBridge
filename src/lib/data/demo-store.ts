import type {
  FacultyAvailabilityPatch,
  ResearchBridgeRepository,
  StudentOnboardingPatch,
  SubmitApplicationInput,
} from "@/lib/data/repository";
import {
  createSeedDemoSnapshot,
  DEMO_ROLE_USER_IDS,
} from "@/lib/data/seed-fixtures";
import { evaluateEligibility } from "@/lib/eligibility/evaluate";
import type {
  Application,
  AppNotification,
  AuditEvent,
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

const sessionSnapshots = new Map<string, DemoSessionSnapshot>();
const sessionListeners = new Map<string, Set<StoreListener>>();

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
      }));
  }

  async getPostingById(postingId: string): Promise<Posting | null> {
    const found = this.read().postings.find((p) => p.id === postingId);
    return found ? { ...found } : null;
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
        actionUrl: "/faculty#faculty-queue",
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
      .map((ch) => ({
        ...ch,
        pinnedDecisions: [...ch.pinnedDecisions],
        links: ch.links.map((l) => ({ ...l })),
        messages: ch.messages.map((m) => ({ ...m })),
      }));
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
