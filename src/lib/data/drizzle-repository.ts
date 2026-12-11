import { and, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { getDb, type AppDatabase } from "@/db";
import {
  applications,
  auditEvents,
  channelLinks,
  channelMessages,
  coursesCatalog,
  demoEmails,
  demoSessions,
  ideaDrafts,
  ideaTeamMembers,
  notifications,
  postingSkills,
  postings,
  projectMembers,
  projects,
  proposalAppointments,
  proposalSubmissions,
  savedPostings,
  skillsCatalog,
  studentCourses,
  studentProfiles,
  studentSkills,
  users,
} from "@/db/schema";
import {
  demoScopedId,
  seedDemoSessionInDb,
  stripDemoScope,
} from "@/db/seed/demo-fixtures";
import { assertNoSelfApproval } from "@/lib/auth/invariants";
import {
  extractIubStudentId,
  resolveUserLifecycleOnSignIn,
} from "@/lib/auth/onboarding";
import { DEMO_ROLE_USER_IDS } from "@/lib/data/seed-fixtures";
import type {
  AcceptApplicationOptions,
  AddChannelLinkInput,
  AddOngoingStudentInput,
  ClonedProposalDraft,
  CreatePostingInput,
  FacultyAvailabilityPatch,
  FacultyProfilePatch,
  ResearchBridgeRepository,
  ScheduleProposalInput,
  SendChannelMessageInput,
  StudentOnboardingPatch,
  SubmitApplicationInput,
  SubmitProposalInput,
  UpdatePostingInput,
} from "@/lib/data/repository";
import { purgeExpiredDemoSessionsFromDb } from "@/lib/demo/session";
import { evaluateEligibility } from "@/lib/eligibility/evaluate";
import { dispatchNotificationAndEmail } from "@/lib/notifications/dispatch";
import type {
  Application,
  AppNotification,
  AuditEvent,
  ChannelLink,
  ChannelMessage,
  CourseCatalogItem,
  DemoEmail,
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
import {
  validateGitHubUrl,
  validateLinkedInUrl,
  validateSafeHttpsUrl,
} from "@/lib/validators/url";

function scopeEq(
  col: Parameters<typeof eq>[0] & Parameters<typeof isNull>[0],
  demoSessionId: string | null
) {
  return demoSessionId ? eq(col, demoSessionId) : isNull(col);
}

function toId(demoSessionId: string | null, rawId: string): string {
  return demoSessionId ? demoScopedId(demoSessionId, rawId) : rawId;
}

function fromId(demoSessionId: string | null, scopedId: string): string {
  return demoSessionId ? stripDemoScope(demoSessionId, scopedId) : scopedId;
}

function computeWaitingDays(createdAt: Date): number {
  return Math.max(
    0,
    Math.floor((Date.now() - createdAt.getTime()) / (24 * 60 * 60 * 1000))
  );
}

function normalizeStudentIdentifier(
  raw: string
): { email: string; iubId?: string } {
  const trimmed = raw.trim().toLowerCase();
  if (/^\d{7}$/.test(trimmed)) {
    return { email: `${trimmed}@iub.edu.bd`, iubId: trimmed };
  }
  const match = /^(\d{7})@iub\.edu\.bd$/.exec(trimmed);
  if (match) {
    return { email: trimmed, iubId: match[1] };
  }
  return { email: trimmed };
}

export async function acceptApplicationInTransaction(
  tx: AppDatabase,
  params: {
    applicationId: string;
    actorId: string;
    demoSessionId: string | null;
    options: AcceptApplicationOptions;
  }
): Promise<Application> {
  const scopedAppId = toId(params.demoSessionId, params.applicationId);
  const scopedActorId = toId(params.demoSessionId, params.actorId);

  const appRows = await tx
    .select()
    .from(applications)
    .where(
      and(
        eq(applications.id, scopedAppId),
        scopeEq(applications.demoSessionId, params.demoSessionId)
      )
    )
    .limit(1);

  const appRow = appRows[0];
  if (!appRow) {
    throw new Error("APPLICATION_NOT_FOUND");
  }

  // Acquire exclusive row lock on the posting to serialize concurrent final-seat accepts.
  const postingRows = await tx
    .select()
    .from(postings)
    .where(eq(postings.id, appRow.postingId))
    .for("update")
    .limit(1);

  const postingRow = postingRows[0];
  if (!postingRow) {
    throw new Error("POSTING_NOT_FOUND");
  }

  assertNoSelfApproval(fromId(params.demoSessionId, scopedActorId), {
    studentIds: [fromId(params.demoSessionId, appRow.studentId)],
  });

  if (appRow.status === "accepted") {
    throw new Error("ALREADY_ACCEPTED");
  }
  if (appRow.status === "withdrawn" || appRow.status === "declined") {
    throw new Error("APPLICATION_NOT_REVIEWABLE");
  }

  if (
    appRow.eligibilityTier !== "eligible" &&
    params.options.enrolmentType !== "exceptional"
  ) {
    throw new Error("EXCEPTIONAL_ENROLMENT_REQUIRED");
  }

  const trimmedReason = params.options.exceptionalReason?.trim();
  if (params.options.enrolmentType === "exceptional" && !trimmedReason) {
    throw new Error("EXCEPTIONAL_REASON_REQUIRED");
  }

  if (
    postingRow.filledCount >= postingRow.openings &&
    !params.options.allowOverCapacity
  ) {
    throw new Error("OVER_CAPACITY");
  }

  const studentRows = await tx
    .select()
    .from(users)
    .where(eq(users.id, appRow.studentId))
    .limit(1);
  const facultyRows = await tx
    .select()
    .from(users)
    .where(eq(users.id, postingRow.facultyId))
    .limit(1);

  const studentRow = studentRows[0];
  const facultyRow = facultyRows[0];
  if (!studentRow || !facultyRow) {
    throw new Error("PARTICIPANT_NOT_FOUND");
  }

  const now = new Date();
  const nextFilledCount = postingRow.filledCount + 1;
  const nextPostingStatus =
    nextFilledCount >= postingRow.openings ? "filled" : postingRow.status;

  await tx
    .update(postings)
    .set({
      filledCount: nextFilledCount,
      status: nextPostingStatus,
      updatedAt: now,
    })
    .where(eq(postings.id, postingRow.id));

  let channelId: string | null = null;
  if (postingRow.workspaceMode === "shared_per_posting") {
    const existingChannelRows = await tx
      .select()
      .from(projects)
      .where(
        and(
          eq(projects.postingId, postingRow.id),
          scopeEq(projects.demoSessionId, params.demoSessionId)
        )
      )
      .limit(1);
    if (existingChannelRows[0]) {
      channelId = existingChannelRows[0].id;
    }
  }

  const isExceptional = params.options.enrolmentType === "exceptional";
  if (!channelId) {
    const rawChanId = `chan-${crypto.randomUUID().slice(0, 8)}`;
    channelId = toId(params.demoSessionId, rawChanId);

    await tx.insert(projects).values({
      id: channelId,
      demoSessionId: params.demoSessionId,
      postingId: postingRow.id,
      title: postingRow.title,
      type: postingRow.type,
      semester: postingRow.semester,
      origin: isExceptional ? "exceptional_enrolment" : "accepted_application",
      exceptionalReason: isExceptional ? trimmedReason ?? null : null,
      stage: postingRow.stage,
      status: "active",
      pinnedDecisions: [
        isExceptional
          ? `Admitted via Exceptional Enrolment: ${trimmedReason}`
          : "Channel opened upon application acceptance.",
      ],
      scratchpad: "",
      unreadByUserId: {
        [studentRow.id]: 1,
        [facultyRow.id]: 0,
      },
      createdAt: now,
      updatedAt: now,
    });

    await tx.insert(projectMembers).values([
      {
        projectId: channelId,
        userId: facultyRow.id,
        role: "supervisor",
        addedBy: scopedActorId,
      },
      {
        projectId: channelId,
        userId: studentRow.id,
        role: "student",
        addedBy: scopedActorId,
      },
    ]);

    await tx.insert(channelMessages).values({
      id: toId(params.demoSessionId, `msg-${crypto.randomUUID().slice(0, 8)}`),
      demoSessionId: params.demoSessionId,
      projectId: channelId,
      senderId: facultyRow.id,
      body: isExceptional
        ? `Welcome ${studentRow.name}. I have admitted you via Exceptional Enrolment (${trimmedReason}). Let us coordinate our kickoff here.`
        : `Welcome ${studentRow.name}. Your application for ${postingRow.title} has been accepted. Let us coordinate our next steps here.`,
      createdAt: now,
    });
  } else {
    await tx
      .insert(projectMembers)
      .values({
        projectId: channelId,
        userId: studentRow.id,
        role: "student",
        addedBy: scopedActorId,
      })
      .onConflictDoNothing();
  }

  await tx
    .update(applications)
    .set({
      status: "accepted",
      enrolmentType: params.options.enrolmentType,
      exceptionalReason: isExceptional ? trimmedReason ?? null : null,
      channelId,
      decidedAt: now,
      updatedAt: now,
    })
    .where(eq(applications.id, appRow.id));

  const cleanChannelId = fromId(params.demoSessionId, channelId);
  await dispatchNotificationAndEmail(tx, {
    demoSessionId: params.demoSessionId,
    userId: studentRow.id,
    category: "applications",
    title: isExceptional
      ? `Exceptional Enrolment accepted: ${postingRow.title}`
      : `Application accepted: ${postingRow.title}`,
    body: `${facultyRow.name} accepted your application and opened a communication channel.`,
    actionUrl: `/channels/${cleanChannelId}`,
    email: {
      toEmail: studentRow.email,
      toName: studentRow.name,
      subject: `Accepted: ${postingRow.title}`,
      paragraphs: [
        `Dear ${studentRow.name},`,
        `${facultyRow.name} accepted your application for ${postingRow.title}${
          isExceptional ? " via Exceptional Enrolment" : ""
        }.`,
        "Your Faculty-Student Communication Channel is now open.",
      ],
      triggeredByEvent: isExceptional
        ? "application.exceptional_accepted"
        : "application.accepted",
    },
  });

  await tx.insert(auditEvents).values({
    id: toId(params.demoSessionId, `audit-${crypto.randomUUID().slice(0, 8)}`),
    demoSessionId: params.demoSessionId,
    actorId: scopedActorId,
    action: isExceptional
      ? "application.exceptional_accepted"
      : "application.accepted",
    summary: isExceptional
      ? `Accepted ${studentRow.name} (${studentRow.iubId ?? studentRow.email}) via Exceptional Enrolment: ${trimmedReason}`
      : `Accepted ${studentRow.name} (${studentRow.iubId ?? studentRow.email}) for ${postingRow.title}.`,
    targetType: "application",
    targetId: appRow.id,
    metadata: {
      enrolmentType: params.options.enrolmentType,
      exceptionalReason: trimmedReason ?? null,
    },
    createdAt: now,
  });

  return {
    id: fromId(params.demoSessionId, appRow.id),
    postingId: fromId(params.demoSessionId, postingRow.id),
    postingTitle: postingRow.title,
    facultyId: fromId(params.demoSessionId, facultyRow.id),
    facultyName: facultyRow.name,
    studentId: fromId(params.demoSessionId, studentRow.id),
    studentName: studentRow.name,
    studentIubId: studentRow.iubId ?? "",
    studentCgpa: 0,
    studentSemester: 0,
    motivation: appRow.motivation,
    relevantExperience: appRow.relevantExperience,
    portfolioUrl: appRow.portfolioUrl ?? undefined,
    hoursPerWeek: appRow.hoursPerWeek,
    status: "accepted",
    enrolmentType: params.options.enrolmentType,
    exceptionalReason: isExceptional ? trimmedReason : undefined,
    facultyMessage: appRow.facultyMessage ?? undefined,
    firstViewedByFacultyAt: appRow.firstViewedByFacultyAt?.toISOString(),
    facultyNotifiedByStaffAt: appRow.facultyNotifiedByStaffAt?.toISOString(),
    waitingDays: 0,
    eligibilityTier: appRow.eligibilityTier,
    eligibilityScore: appRow.eligibilityScore,
    matchedSkillsCount: appRow.matchedSkillsCount,
    requiredSkillsCount: appRow.requiredSkillsCount,
    channelId: cleanChannelId,
    createdAt: appRow.createdAt instanceof Date ? appRow.createdAt.toISOString() : new Date().toISOString(),
    decidedAt: now.toISOString(),
  };
}

export interface DrizzleRepositoryOptions {
  demoSessionId: string | null;
  activeUserId?: string | null;
  db?: AppDatabase;
}

export function createDrizzleRepository(
  options: DrizzleRepositoryOptions
): ResearchBridgeRepository {
  const demoSessionId = options.demoSessionId;

  function db(): AppDatabase {
    return options.db ?? getDb();
  }

  let seededPromise: Promise<void> | null = null;

  async function ensureSeeded(): Promise<void> {
    if (!demoSessionId) return;
    if (!seededPromise) {
      seededPromise = (async () => {
        const database = db();
        const existing = await database
          .select({
            id: demoSessions.id,
            lastActiveAt: demoSessions.lastActiveAt,
          })
          .from(demoSessions)
          .where(eq(demoSessions.id, demoSessionId))
          .limit(1);

        if (existing[0]) {
          const ageMs = Date.now() - existing[0].lastActiveAt.getTime();
          if (ageMs > 5 * 60_000) {
            await database
              .update(demoSessions)
              .set({ lastActiveAt: new Date() })
              .where(eq(demoSessions.id, demoSessionId));
          }
          return;
        }

        await purgeExpiredDemoSessionsFromDb(database).catch(() => undefined);
        await seedDemoSessionInDb(demoSessionId, database);
      })().catch((err) => {
        seededPromise = null;
        throw err;
      });
    }
    return seededPromise;
  }

  function mapUser(row: typeof users.$inferSelect): UserProfile {
    return {
      id: fromId(demoSessionId, row.id),
      email: row.email,
      name: row.name,
      role: row.primaryRole,
      status: row.status,
      department: row.department,
      iubId: row.iubId ?? undefined,
      title: row.designation ?? undefined,
      officeRoom: row.officeRoom ?? undefined,
      isDemo: row.isDemo,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async function loadPosting(
    row: typeof postings.$inferSelect
  ): Promise<Posting> {
    const database = db();
    const [facultyRows, staffRows, skillRows] = await Promise.all([
      database.select().from(users).where(eq(users.id, row.facultyId)).limit(1),
      row.postedByStaffId
        ? database
            .select()
            .from(users)
            .where(eq(users.id, row.postedByStaffId))
            .limit(1)
        : Promise.resolve([]),
      database
        .select()
        .from(postingSkills)
        .where(eq(postingSkills.postingId, row.id)),
    ]);

    const faculty = facultyRows[0];
    const staff = staffRows[0];
    return {
      id: fromId(demoSessionId, row.id),
      facultyId: fromId(demoSessionId, row.facultyId),
      facultyName: faculty?.name ?? "IUB Faculty",
      facultyDesignation: faculty?.designation ?? "Faculty",
      postedByStaffId: row.postedByStaffId
        ? fromId(demoSessionId, row.postedByStaffId)
        : undefined,
      postedByStaffName: staff?.name,
      proxyChannel: row.proxyChannel ?? undefined,
      proxyReference: row.proxyReference ?? undefined,
      title: row.title,
      type: row.type,
      stage: row.stage,
      description: row.description,
      responsibilities: row.responsibilities,
      openings: row.openings,
      filledCount: row.filledCount,
      hoursPerWeek: row.hoursPerWeek,
      duration: row.duration,
      fundingType: row.fundingType,
      authorshipPlan: row.authorshipPlan,
      requiredCourses: row.requiredCourses,
      minCgpa: row.minCgpa ?? undefined,
      requiredSkillIds: skillRows
        .filter((s) => s.requirementLevel === "required")
        .map((s) => s.skillId),
      preferredSkillIds: skillRows
        .filter((s) => s.requirementLevel === "preferred")
        .map((s) => s.skillId),
      applyBy: row.applyBy,
      referenceUrl: row.referenceUrl ?? undefined,
      status: row.status,
      circularPdf:
        row.circularPdfPath && row.circularPdfName
          ? {
              path: row.circularPdfPath,
              name: row.circularPdfName,
              sizeBytes: row.circularPdfSizeBytes ?? 0,
              uploadedAt: (row.circularPdfUploadedAt ?? row.updatedAt).toISOString(),
            }
          : undefined,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async function buildChannel(
    proj: typeof projects.$inferSelect,
    actorId?: string
  ): Promise<ResearchChannel> {
    const database = db();
    const [members, msgs, links] = await Promise.all([
      database
        .select()
        .from(projectMembers)
        .where(eq(projectMembers.projectId, proj.id)),
      database
        .select()
        .from(channelMessages)
        .where(eq(channelMessages.projectId, proj.id))
        .orderBy(channelMessages.createdAt),
      database
        .select()
        .from(channelLinks)
        .where(eq(channelLinks.projectId, proj.id))
        .orderBy(channelLinks.createdAt),
    ]);

    const memberUserIds = Array.from(
      new Set([
        ...members.map((m) => m.userId),
        ...msgs.map((m) => m.senderId),
        ...links.map((l) => l.addedById),
      ])
    );

    const userRows =
      memberUserIds.length > 0
        ? await database.select().from(users).where(inArray(users.id, memberUserIds))
        : [];
    const userMap = new Map(userRows.map((u) => [u.id, u]));

    const supMember =
      members.find((m) => m.role === "supervisor") ?? members[0];
    const stuMember =
      members.find((m) => m.role === "student") ?? members[1] ?? members[0];
    const supUser = supMember ? userMap.get(supMember.userId) : undefined;
    const stuUser = stuMember ? userMap.get(stuMember.userId) : undefined;

    const cleanUnreadByUserId: Record<string, number> = {};
    for (const [uid, count] of Object.entries(proj.unreadByUserId ?? {})) {
      cleanUnreadByUserId[fromId(demoSessionId, uid)] = count;
    }

    const activeActorClean = actorId ? fromId(demoSessionId, actorId) : null;
    const unreadCount = activeActorClean
      ? cleanUnreadByUserId[activeActorClean] ?? 0
      : Object.values(cleanUnreadByUserId).reduce((max, n) => Math.max(max, n), 0);

    return {
      id: fromId(demoSessionId, proj.id),
      title: proj.title,
      type: proj.type,
      semester: proj.semester,
      origin: proj.origin,
      exceptionalReason: proj.exceptionalReason ?? undefined,
      stage: proj.stage,
      status: proj.status,
      facultyId: supUser ? fromId(demoSessionId, supUser.id) : "",
      facultyName: supUser?.name ?? "Faculty Supervisor",
      studentId: stuUser ? fromId(demoSessionId, stuUser.id) : "",
      studentName: stuUser?.name ?? "Student",
      studentIubId: stuUser?.iubId ?? "",
      studentAccountStatus: stuUser?.status ?? "active",
      nextMeetingLabel: proj.nextMeetingLabel ?? undefined,
      pinnedDecisions: proj.pinnedDecisions,
      scratchpad: proj.scratchpad || undefined,
      links: links.map((l) => ({
        id: fromId(demoSessionId, l.id),
        label: l.label,
        url: l.url,
        hostDomain: l.hostDomain,
        category: l.category,
        addedByName: userMap.get(l.addedById)?.name ?? "Member",
        createdAt: l.createdAt.toISOString(),
      })),
      messages: msgs.map((m) => {
        const sender = userMap.get(m.senderId);
        return {
          id: fromId(demoSessionId, m.id),
          channelId: fromId(demoSessionId, proj.id),
          senderId: fromId(demoSessionId, m.senderId),
          senderName: sender?.name ?? "Member",
          senderRole: sender?.primaryRole ?? "student",
          body: m.body,
          createdAt: m.createdAt.toISOString(),
        };
      }),
      unreadCount,
      unreadByUserId: cleanUnreadByUserId,
      updatedAt: proj.updatedAt.toISOString(),
    };
  }

  return {
    getSessionId() {
      return demoSessionId ?? "pilot";
    },

    async getActiveUser() {
      await ensureSeeded();
      const database = db();
      if (demoSessionId) {
        const sess = await database
          .select()
          .from(demoSessions)
          .where(eq(demoSessions.id, demoSessionId))
          .limit(1);
        const role = sess[0]?.activeRole ?? "student";
        const rawUserId = DEMO_ROLE_USER_IDS[role];
        const rows = await database
          .select()
          .from(users)
          .where(eq(users.id, toId(demoSessionId, rawUserId)))
          .limit(1);
        if (rows[0]) return mapUser(rows[0]);
      }

      if (options.activeUserId) {
        const rows = await database
          .select()
          .from(users)
          .where(eq(users.id, toId(demoSessionId, options.activeUserId)))
          .limit(1);
        if (rows[0]) return mapUser(rows[0]);
      }

      throw new Error("ACTIVE_USER_NOT_FOUND");
    },

    async switchDemoRole(role: UserRole) {
      if (!demoSessionId) {
        throw new Error("DEMO_MODE_REQUIRED");
      }
      await ensureSeeded();
      const database = db();
      await database
        .update(demoSessions)
        .set({ activeRole: role, lastActiveAt: new Date() })
        .where(eq(demoSessions.id, demoSessionId));

      const rawUserId = DEMO_ROLE_USER_IDS[role];
      const rows = await database
        .select()
        .from(users)
        .where(eq(users.id, toId(demoSessionId, rawUserId)))
        .limit(1);
      if (!rows[0]) {
        throw new Error("DEMO_PERSONA_NOT_FOUND");
      }
      return mapUser(rows[0]);
    },

    async resetDemoData() {
      if (!demoSessionId) {
        throw new Error("DEMO_MODE_REQUIRED");
      }
      await seedDemoSessionInDb(demoSessionId, db());
    },

    async listSkills(): Promise<SkillCatalogItem[]> {
      const rows = await db().select().from(skillsCatalog);
      return rows.map((r) => ({
        id: r.id,
        slug: r.slug,
        label: r.label,
        category: r.category,
        aliases: r.aliases,
        isCurated: r.isCurated,
      }));
    },

    async listCourses(): Promise<CourseCatalogItem[]> {
      return db().select().from(coursesCatalog);
    },

    async getStudentProfile(userId: string): Promise<StudentProfile | null> {
      await ensureSeeded();
      const scopedId = toId(demoSessionId, userId);
      const database = db();
      const [profiles, skills, courses] = await Promise.all([
        database
          .select()
          .from(studentProfiles)
          .where(eq(studentProfiles.userId, scopedId))
          .limit(1),
        database
          .select({ skillId: studentSkills.skillId })
          .from(studentSkills)
          .where(eq(studentSkills.userId, scopedId)),
        database
          .select({ courseCode: studentCourses.courseCode })
          .from(studentCourses)
          .where(eq(studentCourses.userId, scopedId)),
      ]);
      const p = profiles[0];
      if (!p) return null;
      return {
        userId: fromId(demoSessionId, p.userId),
        iubId: p.iubId,
        bio: p.bio,
        cgpa: p.cgpa,
        semesterNumber: p.semesterNumber,
        hoursPerWeek: p.hoursPerWeek,
        researchInterests: p.researchInterests,
        skillIds: skills.map((s) => s.skillId),
        completedCourses: courses.map((c) => c.courseCode),
        githubUrl: p.githubUrl ?? undefined,
        linkedinUrl: p.linkedinUrl ?? undefined,
        cvUrl: p.cvUrl ?? undefined,
        emailNotificationsEnabled: p.emailNotificationsEnabled,
      };
    },

    async updateStudentOnboarding(userId: string, patch: StudentOnboardingPatch) {
      await ensureSeeded();
      const scopedId = toId(demoSessionId, userId);
      const database = db();

      const validateOptionalDomainUrl = (
        raw: string | undefined,
        validator: (value: string) => ReturnType<typeof validateSafeHttpsUrl>
      ): string | null => {
        if (!raw || !raw.trim()) return null;
        const checked = validator(raw);
        if (!checked.ok) throw new Error(checked.message);
        return checked.url;
      };

      const githubUrl = validateOptionalDomainUrl(patch.githubUrl, validateGitHubUrl);
      const linkedinUrl = validateOptionalDomainUrl(patch.linkedinUrl, validateLinkedInUrl);
      const cvUrl = patch.cvUrl?.trim() ? patch.cvUrl.trim() : null;

      let resolvedIubId = "0000000";
      await database.transaction(async (tx) => {
        const userRows = await tx
          .select()
          .from(users)
          .where(eq(users.id, scopedId))
          .limit(1);
        const userRow = userRows[0];
        if (!userRow) throw new Error("USER_NOT_FOUND");

        const iubId =
          userRow.iubId ?? extractIubStudentId(userRow.email) ?? "0000000";
        resolvedIubId = iubId;

        await Promise.all([
          tx
            .insert(studentProfiles)
            .values({
              userId: scopedId,
              demoSessionId,
              iubId,
              bio: patch.bio?.trim() ?? "",
              cgpa: patch.cgpa,
              semesterNumber: patch.semesterNumber,
              hoursPerWeek: patch.hoursPerWeek,
              researchInterests: patch.researchInterests,
              githubUrl,
              linkedinUrl,
              cvUrl,
              emailNotificationsEnabled: patch.emailNotificationsEnabled ?? true,
              updatedAt: new Date(),
            })
            .onConflictDoUpdate({
              target: studentProfiles.userId,
              set: {
                bio: patch.bio?.trim() ?? "",
                cgpa: patch.cgpa,
                semesterNumber: patch.semesterNumber,
                hoursPerWeek: patch.hoursPerWeek,
                researchInterests: patch.researchInterests,
                githubUrl,
                linkedinUrl,
                cvUrl,
                emailNotificationsEnabled: patch.emailNotificationsEnabled ?? true,
                updatedAt: new Date(),
              },
            }),
          tx.delete(studentSkills).where(eq(studentSkills.userId, scopedId)),
          tx.delete(studentCourses).where(eq(studentCourses.userId, scopedId)),
          ...(userRow.status === "onboarding"
            ? [
                tx
                  .update(users)
                  .set({ status: "active", iubId, updatedAt: new Date() })
                  .where(eq(users.id, scopedId)),
              ]
            : []),
        ]);

        await Promise.all([
          ...(patch.skillIds.length > 0
            ? [
                tx
                  .insert(studentSkills)
                  .values(patch.skillIds.map((skillId) => ({ userId: scopedId, skillId })))
                  .onConflictDoNothing(),
              ]
            : []),
          ...(patch.completedCourses.length > 0
            ? [
                tx
                  .insert(studentCourses)
                  .values(
                    patch.completedCourses.map((courseCode) => ({
                      userId: scopedId,
                      courseCode,
                    }))
                  )
                  .onConflictDoNothing(),
              ]
            : []),
        ]);
      });

      return {
        userId: fromId(demoSessionId, scopedId),
        iubId: resolvedIubId,
        bio: patch.bio?.trim() ?? "",
        cgpa: patch.cgpa,
        semesterNumber: patch.semesterNumber,
        hoursPerWeek: patch.hoursPerWeek,
        researchInterests: [...patch.researchInterests],
        skillIds: [...patch.skillIds],
        completedCourses: [...patch.completedCourses],
        githubUrl: githubUrl ?? undefined,
        linkedinUrl: linkedinUrl ?? undefined,
        cvUrl: cvUrl ?? undefined,
        emailNotificationsEnabled: patch.emailNotificationsEnabled ?? true,
      };
    },

    async getFacultyProfile(userId: string): Promise<FacultyProfile | null> {
      await ensureSeeded();
      const rows = await db()
        .select()
        .from(users)
        .where(
          and(
            eq(users.id, toId(demoSessionId, userId)),
            eq(users.primaryRole, "faculty"),
            scopeEq(users.demoSessionId, demoSessionId)
          )
        )
        .limit(1);
      const u = rows[0];
      if (!u) return null;
      return {
        userId: fromId(demoSessionId, u.id),
        name: u.name,
        email: u.email,
        designation: u.designation ?? "Faculty",
        officeRoom: u.officeRoom ?? "CSE Wing",
        education: u.education ?? undefined,
        researchAreas: u.researchAreas,
        acceptingStudents: u.acceptingStudents,
        acceptingProposals: u.acceptingProposals,
        typicalReplyWindow: u.typicalReplyWindow,
      };
    },

    async listFaculty(): Promise<FacultyProfile[]> {
      await ensureSeeded();
      const rows = await db()
        .select()
        .from(users)
        .where(
          and(
            eq(users.primaryRole, "faculty"),
            scopeEq(users.demoSessionId, demoSessionId)
          )
        );
      return rows.map((u) => ({
        userId: fromId(demoSessionId, u.id),
        name: u.name,
        email: u.email,
        designation: u.designation ?? "Faculty",
        officeRoom: u.officeRoom ?? "CSE Wing",
        education: u.education ?? undefined,
        researchAreas: u.researchAreas,
        acceptingStudents: u.acceptingStudents,
        acceptingProposals: u.acceptingProposals,
        typicalReplyWindow: u.typicalReplyWindow,
      }));
    },

    async updateFacultyAvailability(
      facultyId: string,
      patch: FacultyAvailabilityPatch
    ): Promise<FacultyProfile> {
      await ensureSeeded();
      const scopedId = toId(demoSessionId, facultyId);
      await db()
        .update(users)
        .set({
          ...(patch.acceptingStudents !== undefined
            ? { acceptingStudents: patch.acceptingStudents }
            : {}),
          ...(patch.acceptingProposals !== undefined
            ? { acceptingProposals: patch.acceptingProposals }
            : {}),
          updatedAt: new Date(),
        })
        .where(eq(users.id, scopedId));

      const updated = await this.getFacultyProfile(facultyId);
      if (!updated) throw new Error("FACULTY_NOT_FOUND");
      return updated;
    },

    async updateFacultyProfile(
      facultyId: string,
      patch: FacultyProfilePatch
    ): Promise<FacultyProfile> {
      await ensureSeeded();
      const scopedId = toId(demoSessionId, facultyId);
      await db()
        .update(users)
        .set({
          ...(patch.name !== undefined && patch.name.trim()
            ? { name: patch.name.trim() }
            : {}),
          ...(patch.designation !== undefined
            ? { designation: patch.designation.trim() || null }
            : {}),
          ...(patch.officeRoom !== undefined
            ? { officeRoom: patch.officeRoom.trim() || null }
            : {}),
          ...(patch.education !== undefined
            ? { education: patch.education.trim() || null }
            : {}),
          ...(patch.researchAreas !== undefined
            ? {
                researchAreas: patch.researchAreas
                  .map((a) => a.trim())
                  .filter(Boolean),
              }
            : {}),
          updatedAt: new Date(),
        })
        .where(eq(users.id, scopedId));

      const updated = await this.getFacultyProfile(facultyId);
      if (!updated) throw new Error("FACULTY_NOT_FOUND");
      return updated;
    },

    async getStaffProfile(userId: string): Promise<StaffProfile | null> {
      await ensureSeeded();
      const rows = await db()
        .select()
        .from(users)
        .where(
          and(
            eq(users.id, toId(demoSessionId, userId)),
            eq(users.primaryRole, "staff"),
            scopeEq(users.demoSessionId, demoSessionId)
          )
        )
        .limit(1);
      const u = rows[0];
      if (!u) return null;
      return {
        userId: fromId(demoSessionId, u.id),
        name: u.name,
        email: u.email,
        designation: u.designation ?? "Department Staff",
        officeRoom: u.officeRoom ?? "CSE Office",
      };
    },

    async listPostings(filter) {
      await ensureSeeded();
      const database = db();
      const conditions = [scopeEq(postings.demoSessionId, demoSessionId)];
      if (filter?.status) conditions.push(eq(postings.status, filter.status));
      if (filter?.facultyId) {
        conditions.push(eq(postings.facultyId, toId(demoSessionId, filter.facultyId)));
      }
      const rows = await database
        .select()
        .from(postings)
        .where(and(...conditions))
        .orderBy(desc(postings.createdAt));

      if (rows.length === 0) return [];

      const userIds = Array.from(
        new Set(
          rows.flatMap((r) =>
            r.postedByStaffId ? [r.facultyId, r.postedByStaffId] : [r.facultyId]
          )
        )
      );
      const postingIds = rows.map((r) => r.id);

      const [userRows, skillRows] = await Promise.all([
        userIds.length > 0
          ? database.select().from(users).where(inArray(users.id, userIds))
          : Promise.resolve([]),
        database
          .select()
          .from(postingSkills)
          .where(inArray(postingSkills.postingId, postingIds)),
      ]);

      const userMap = new Map(userRows.map((u) => [u.id, u]));
      const skillsByPosting = new Map<string, typeof skillRows>();
      for (const s of skillRows) {
        const list = skillsByPosting.get(s.postingId) ?? [];
        list.push(s);
        skillsByPosting.set(s.postingId, list);
      }

      return rows.map((row) => {
        const faculty = userMap.get(row.facultyId);
        const staff = row.postedByStaffId ? userMap.get(row.postedByStaffId) : undefined;
        const pSkills = skillsByPosting.get(row.id) ?? [];
        return {
          id: fromId(demoSessionId, row.id),
          facultyId: fromId(demoSessionId, row.facultyId),
          facultyName: faculty?.name ?? "IUB Faculty",
          facultyDesignation: faculty?.designation ?? "Faculty",
          postedByStaffId: row.postedByStaffId
            ? fromId(demoSessionId, row.postedByStaffId)
            : undefined,
          postedByStaffName: staff?.name,
          proxyChannel: row.proxyChannel ?? undefined,
          proxyReference: row.proxyReference ?? undefined,
          title: row.title,
          type: row.type,
          stage: row.stage,
          description: row.description,
          responsibilities: row.responsibilities,
          openings: row.openings,
          filledCount: row.filledCount,
          hoursPerWeek: row.hoursPerWeek,
          duration: row.duration,
          fundingType: row.fundingType,
          authorshipPlan: row.authorshipPlan,
          requiredCourses: row.requiredCourses,
          minCgpa: row.minCgpa ?? undefined,
          requiredSkillIds: pSkills
            .filter((s) => s.requirementLevel === "required")
            .map((s) => s.skillId),
          preferredSkillIds: pSkills
            .filter((s) => s.requirementLevel === "preferred")
            .map((s) => s.skillId),
          applyBy: row.applyBy,
          referenceUrl: row.referenceUrl ?? undefined,
          status: row.status,
          circularPdf:
            row.circularPdfPath && row.circularPdfName
              ? {
                  path: row.circularPdfPath,
                  name: row.circularPdfName,
                  sizeBytes: row.circularPdfSizeBytes ?? 0,
                  uploadedAt: (row.circularPdfUploadedAt ?? row.updatedAt).toISOString(),
                }
              : undefined,
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
        };
      });
    },

    async getPostingById(postingId: string) {
      await ensureSeeded();
      const rows = await db()
        .select()
        .from(postings)
        .where(
          and(
            eq(postings.id, toId(demoSessionId, postingId)),
            scopeEq(postings.demoSessionId, demoSessionId)
          )
        )
        .limit(1);
      if (!rows[0]) return null;
      return loadPosting(rows[0]);
    },

    async createPosting(input: CreatePostingInput) {
      await ensureSeeded();
      const database = db();
      const rawId = `post-${crypto.randomUUID().slice(0, 8)}`;
      const scopedId = toId(demoSessionId, rawId);
      const scopedFacultyId = toId(demoSessionId, input.facultyId);
      const scopedStaffId = input.postedByStaffId
        ? toId(demoSessionId, input.postedByStaffId)
        : null;
      const scopedActorId = toId(demoSessionId, input.actorId);
      const now = new Date();

      await database.transaction(async (tx) => {
        await tx.insert(postings).values({
          id: scopedId,
          demoSessionId,
          facultyId: scopedFacultyId,
          postedByStaffId: scopedStaffId,
          proxyChannel: input.proxyChannel ?? null,
          proxyReference: input.proxyReference ?? null,
          semester: "Spring 2027",
          title: input.title.trim(),
          type: input.type,
          stage: input.stage,
          description: input.description.trim(),
          responsibilities: input.responsibilities,
          openings: input.openings,
          filledCount: 0,
          hoursPerWeek: input.hoursPerWeek,
          duration: input.duration,
          fundingType: input.fundingType,
          authorshipPlan: input.authorshipPlan,
          requiredCourses: input.requiredCourses,
          minCgpa: input.minCgpa ?? null,
          applyBy: input.applyBy,
          referenceUrl: input.referenceUrl ?? null,
          status: input.status,
          circularPdfPath: input.circularPdf?.path ?? null,
          circularPdfName: input.circularPdf?.name ?? null,
          circularPdfSizeBytes: input.circularPdf?.sizeBytes ?? null,
          circularPdfUploadedAt: input.circularPdf
            ? new Date(input.circularPdf.uploadedAt)
            : null,
          createdAt: now,
          updatedAt: now,
        });

        const skillEntries = [
          ...input.requiredSkillIds.map((skillId) => ({
            postingId: scopedId,
            skillId,
            requirementLevel: "required" as const,
          })),
          ...input.preferredSkillIds.map((skillId) => ({
            postingId: scopedId,
            skillId,
            requirementLevel: "preferred" as const,
          })),
        ];
        if (skillEntries.length > 0) {
          await tx.insert(postingSkills).values(skillEntries).onConflictDoNothing();
        }

        if (scopedStaffId && input.status === "open") {
          const facultyRows = await tx
            .select()
            .from(users)
            .where(eq(users.id, scopedFacultyId))
            .limit(1);
          const staffRows = await tx
            .select()
            .from(users)
            .where(eq(users.id, scopedStaffId))
            .limit(1);
          const faculty = facultyRows[0];
          const staff = staffRows[0];
          if (faculty && staff) {
            await dispatchNotificationAndEmail(tx, {
              demoSessionId,
              userId: faculty.id,
              category: "postings",
              title: `Proxy posting published: ${input.title}`,
              body: `${staff.name} published this posting on your behalf.`,
              actionUrl: "/faculty/postings",
              email: input.emailFacultyCopy
                ? {
                    toEmail: faculty.email,
                    toName: faculty.name,
                    subject: `Proxy posting published on your behalf: ${input.title}`,
                    paragraphs: [
                      `Dear ${faculty.name},`,
                      `${staff.name} published "${input.title}" on your behalf.`,
                      "You can edit details or review incoming applicants anytime in ResearchBridge.",
                    ],
                    triggeredByEvent: "proxy_posting.created",
                  }
                : undefined,
            });
          }

          await tx.insert(auditEvents).values({
            id: toId(demoSessionId, `audit-${crypto.randomUUID().slice(0, 8)}`),
            demoSessionId,
            actorId: scopedActorId,
            action: "proxy_posting.created",
            summary: `Published ${input.title} on behalf of faculty (${input.proxyChannel ?? "email"}).`,
            targetType: "posting",
            targetId: scopedId,
            metadata: { emailFacultyCopy: Boolean(input.emailFacultyCopy) },
            createdAt: now,
          });
        }
      });

      const created = await this.getPostingById(rawId);
      if (!created) throw new Error("POSTING_CREATE_FAILED");
      return created;
    },

    async updatePosting(postingId: string, patch: UpdatePostingInput) {
      await ensureSeeded();
      const scopedId = toId(demoSessionId, postingId);
      const database = db();

      await database.transaction(async (tx) => {
        await tx
          .update(postings)
          .set({
            ...(patch.title !== undefined ? { title: patch.title } : {}),
            ...(patch.type !== undefined ? { type: patch.type } : {}),
            ...(patch.stage !== undefined ? { stage: patch.stage } : {}),
            ...(patch.description !== undefined ? { description: patch.description } : {}),
            ...(patch.responsibilities !== undefined
              ? { responsibilities: patch.responsibilities }
              : {}),
            ...(patch.openings !== undefined ? { openings: patch.openings } : {}),
            ...(patch.hoursPerWeek !== undefined
              ? { hoursPerWeek: patch.hoursPerWeek }
              : {}),
            ...(patch.duration !== undefined ? { duration: patch.duration } : {}),
            ...(patch.fundingType !== undefined ? { fundingType: patch.fundingType } : {}),
            ...(patch.authorshipPlan !== undefined
              ? { authorshipPlan: patch.authorshipPlan }
              : {}),
            ...(patch.requiredCourses !== undefined
              ? { requiredCourses: patch.requiredCourses }
              : {}),
            ...(patch.minCgpa !== undefined ? { minCgpa: patch.minCgpa } : {}),
            ...(patch.applyBy !== undefined ? { applyBy: patch.applyBy } : {}),
            ...(patch.referenceUrl !== undefined ? { referenceUrl: patch.referenceUrl } : {}),
            ...(patch.status !== undefined ? { status: patch.status } : {}),
            ...(patch.circularPdf !== undefined
              ? patch.circularPdf === null
                ? {
                    circularPdfPath: null,
                    circularPdfName: null,
                    circularPdfSizeBytes: null,
                    circularPdfUploadedAt: null,
                  }
                : {
                    circularPdfPath: patch.circularPdf.path,
                    circularPdfName: patch.circularPdf.name,
                    circularPdfSizeBytes: patch.circularPdf.sizeBytes,
                    circularPdfUploadedAt: new Date(patch.circularPdf.uploadedAt),
                  }
              : {}),
            updatedAt: new Date(),
          })
          .where(eq(postings.id, scopedId));

        if (patch.requiredSkillIds || patch.preferredSkillIds) {
          await tx.delete(postingSkills).where(eq(postingSkills.postingId, scopedId));
          const skillEntries = [
            ...(patch.requiredSkillIds ?? []).map((skillId) => ({
              postingId: scopedId,
              skillId,
              requirementLevel: "required" as const,
            })),
            ...(patch.preferredSkillIds ?? []).map((skillId) => ({
              postingId: scopedId,
              skillId,
              requirementLevel: "preferred" as const,
            })),
          ];
          if (skillEntries.length > 0) {
            await tx.insert(postingSkills).values(skillEntries).onConflictDoNothing();
          }
        }
      });

      const updated = await this.getPostingById(postingId);
      if (!updated) throw new Error("POSTING_NOT_FOUND");
      return updated;
    },

    async closePosting(postingId: string, actorId: string) {
      return this.updatePosting(postingId, { actorId, status: "closed" });
    },

    async listSavedPostingIds(studentId: string) {
      await ensureSeeded();
      const rows = await db()
        .select({ postingId: savedPostings.postingId })
        .from(savedPostings)
        .where(eq(savedPostings.studentId, toId(demoSessionId, studentId)));
      return rows.map((r) => fromId(demoSessionId, r.postingId));
    },

    async toggleSavedPosting(studentId: string, postingId: string) {
      await ensureSeeded();
      const scopedStudentId = toId(demoSessionId, studentId);
      const scopedPostingId = toId(demoSessionId, postingId);
      const database = db();

      const existing = await database
        .select()
        .from(savedPostings)
        .where(
          and(
            eq(savedPostings.studentId, scopedStudentId),
            eq(savedPostings.postingId, scopedPostingId)
          )
        )
        .limit(1);

      if (existing[0]) {
        await database
          .delete(savedPostings)
          .where(
            and(
              eq(savedPostings.studentId, scopedStudentId),
              eq(savedPostings.postingId, scopedPostingId)
            )
          );
        return false;
      }

      await database.insert(savedPostings).values({
        studentId: scopedStudentId,
        postingId: scopedPostingId,
      });
      return true;
    },

    async listApplications(filter): Promise<Application[]> {
      await ensureSeeded();
      const database = db();
      const conditions = [scopeEq(applications.demoSessionId, demoSessionId)];
      if (filter?.studentId) {
        conditions.push(eq(applications.studentId, toId(demoSessionId, filter.studentId)));
      }
      if (filter?.postingId) {
        conditions.push(eq(applications.postingId, toId(demoSessionId, filter.postingId)));
      }

      const appRows = await database
        .select()
        .from(applications)
        .where(and(...conditions))
        .orderBy(desc(applications.createdAt));

      const postingIds = Array.from(new Set(appRows.map((a) => a.postingId)));
      const studentIds = Array.from(new Set(appRows.map((a) => a.studentId)));

      const [postingRows, studentUserRows, profileRows] = await Promise.all([
        postingIds.length > 0
          ? database.select().from(postings).where(inArray(postings.id, postingIds))
          : Promise.resolve([]),
        studentIds.length > 0
          ? database.select().from(users).where(inArray(users.id, studentIds))
          : Promise.resolve([]),
        studentIds.length > 0
          ? database
              .select()
              .from(studentProfiles)
              .where(inArray(studentProfiles.userId, studentIds))
          : Promise.resolve([]),
      ]);

      const facultyIds = Array.from(new Set(postingRows.map((p) => p.facultyId)));
      const facultyRows =
        facultyIds.length > 0
          ? await database.select().from(users).where(inArray(users.id, facultyIds))
          : [];

      const postingMap = new Map(postingRows.map((p) => [p.id, p]));
      const studentMap = new Map(studentUserRows.map((u) => [u.id, u]));
      const profileMap = new Map(profileRows.map((p) => [p.userId, p]));
      const facultyMap = new Map(facultyRows.map((f) => [f.id, f]));

      const mapped = appRows
        .map((a): Application | null => {
          const p = postingMap.get(a.postingId);
          if (!p) return null;
          if (
            filter?.facultyId &&
            p.facultyId !== toId(demoSessionId, filter.facultyId)
          ) {
            return null;
          }
          const stu = studentMap.get(a.studentId);
          const prof = profileMap.get(a.studentId);
          const fac = facultyMap.get(p.facultyId);

          return {
            id: fromId(demoSessionId, a.id),
            postingId: fromId(demoSessionId, a.postingId),
            postingTitle: p.title,
            facultyId: fromId(demoSessionId, p.facultyId),
            facultyName: fac?.name ?? "Faculty Supervisor",
            studentId: fromId(demoSessionId, a.studentId),
            studentName: stu?.name ?? "Student",
            studentIubId: stu?.iubId ?? prof?.iubId ?? "",
            studentCgpa: prof?.cgpa ?? 0,
            studentSemester: prof?.semesterNumber ?? 0,
            motivation: a.motivation,
            relevantExperience: a.relevantExperience,
            portfolioUrl: a.portfolioUrl ?? undefined,
            hoursPerWeek: a.hoursPerWeek,
            status: a.status,
            enrolmentType: a.enrolmentType ?? undefined,
            exceptionalReason: a.exceptionalReason ?? undefined,
            facultyMessage: a.facultyMessage ?? undefined,
            firstViewedByFacultyAt: a.firstViewedByFacultyAt?.toISOString(),
            facultyNotifiedByStaffAt: a.facultyNotifiedByStaffAt?.toISOString(),
            waitingDays: computeWaitingDays(a.createdAt),
            eligibilityTier: a.eligibilityTier,
            eligibilityScore: a.eligibilityScore,
            matchedSkillsCount: a.matchedSkillsCount,
            requiredSkillsCount: a.requiredSkillsCount,
            channelId: a.channelId ? fromId(demoSessionId, a.channelId) : undefined,
            createdAt: a.createdAt.toISOString(),
            decidedAt: a.decidedAt?.toISOString(),
          };
        })
        .filter((x): x is Application => x !== null);

      return mapped;
    },

    async submitApplication(input: SubmitApplicationInput) {
      await ensureSeeded();
      const database = db();
      const posting = await this.getPostingById(input.postingId);
      if (!posting) throw new Error("POSTING_NOT_FOUND");
      const profile = await this.getStudentProfile(input.studentId);
      if (!profile) throw new Error("STUDENT_PROFILE_REQUIRED");

      if (input.portfolioUrl) {
        const checked = validateSafeHttpsUrl(input.portfolioUrl);
        if (!checked.ok) throw new Error(checked.message);
      }

      const eligibility = evaluateEligibility(
        {
          cgpa: profile.cgpa,
          hoursPerWeek: input.hoursPerWeek,
          completedCourses: profile.completedCourses,
          skillIds: profile.skillIds,
        },
        posting
      );

      const rawId = `app-${crypto.randomUUID().slice(0, 8)}`;
      const scopedId = toId(demoSessionId, rawId);

      await database.transaction(async (tx) => {
        await tx.insert(applications).values({
          id: scopedId,
          demoSessionId,
          postingId: toId(demoSessionId, input.postingId),
          studentId: toId(demoSessionId, input.studentId),
          motivation: input.motivation.trim(),
          relevantExperience: input.relevantExperience.trim(),
          portfolioUrl: input.portfolioUrl?.trim() || null,
          hoursPerWeek: input.hoursPerWeek,
          status: "submitted",
          eligibilityTier: eligibility.tier,
          eligibilityScore: eligibility.score,
          matchedSkillsCount: eligibility.requiredSkillsMatched,
          requiredSkillsCount: eligibility.requiredSkillsTotal,
          createdAt: new Date(),
          updatedAt: new Date(),
        });

        await tx.insert(notifications).values({
          id: toId(demoSessionId, `notif-${crypto.randomUUID().slice(0, 8)}`),
          demoSessionId,
          userId: toId(demoSessionId, posting.facultyId),
          category: "applications",
          title: `New applicant for ${posting.title}`,
          body: `${profile.iubId} submitted an application (${eligibility.score}% criteria match).`,
          actionUrl: `/faculty/applicants/${rawId}`,
          isRead: false,
          createdAt: new Date(),
        });
      });

      const list = await this.listApplications({ studentId: input.studentId });
      const created = list.find((a) => a.id === rawId);
      if (!created) throw new Error("APPLICATION_CREATE_FAILED");
      return created;
    },

    async withdrawApplication(applicationId: string, studentId: string) {
      await ensureSeeded();
      const scopedId = toId(demoSessionId, applicationId);
      await db()
        .update(applications)
        .set({ status: "withdrawn", decidedAt: new Date(), updatedAt: new Date() })
        .where(
          and(
            eq(applications.id, scopedId),
            eq(applications.studentId, toId(demoSessionId, studentId))
          )
        );
      const list = await this.listApplications({ studentId });
      const found = list.find((a) => a.id === applicationId);
      if (!found) throw new Error("APPLICATION_NOT_FOUND");
      return found;
    },

    async markFacultyNotifiedByStaff(applicationId: string, staffUserId: string) {
      await ensureSeeded();
      const database = db();
      const scopedAppId = toId(demoSessionId, applicationId);
      const scopedStaffId = toId(demoSessionId, staffUserId);
      const now = new Date();

      await database.transaction(async (tx) => {
        const appRows = await tx
          .select()
          .from(applications)
          .where(eq(applications.id, scopedAppId))
          .limit(1);
        const appRow = appRows[0];
        if (!appRow) throw new Error("APPLICATION_NOT_FOUND");

        const postingRows = await tx
          .select()
          .from(postings)
          .where(eq(postings.id, appRow.postingId))
          .limit(1);
        const postingRow = postingRows[0];
        if (!postingRow) throw new Error("POSTING_NOT_FOUND");

        assertNoSelfApproval(scopedStaffId, {
          studentIds: [appRow.studentId],
          supervisorIds: [postingRow.facultyId],
        });

        await tx
          .update(applications)
          .set({ facultyNotifiedByStaffAt: now, updatedAt: now })
          .where(eq(applications.id, scopedAppId));

        const facultyRows = await tx
          .select()
          .from(users)
          .where(eq(users.id, postingRow.facultyId))
          .limit(1);
        const faculty = facultyRows[0];
        if (faculty) {
          await dispatchNotificationAndEmail(tx, {
            demoSessionId,
            userId: faculty.id,
            category: "applications",
            title: `Reminder: applicant waiting on ${postingRow.title}`,
            body: "CSE Office flagged an unread applicant awaiting review.",
            actionUrl: `/faculty/applicants/${applicationId}`,
            email: {
              toEmail: faculty.email,
              toName: faculty.name,
              subject: `Gentle reminder: applicant awaiting review for ${postingRow.title}`,
              paragraphs: [
                `Dear ${faculty.name},`,
                `The CSE Office flagged an application for ${postingRow.title} that has been waiting for your review.`,
                "Open the applicant checklist directly using the link below.",
              ],
              triggeredByEvent: "staff.faculty_reminded",
            },
          });
        }

        await tx.insert(auditEvents).values({
          id: toId(demoSessionId, `audit-${crypto.randomUUID().slice(0, 8)}`),
          demoSessionId,
          actorId: scopedStaffId,
          action: "admin.marked_faculty_informed",
          summary: `Reminded faculty regarding waiting applicant on ${postingRow.title}.`,
          targetType: "application",
          targetId: scopedAppId,
          metadata: {},
          createdAt: now,
        });
      });

      const all = await this.listApplications();
      const updated = all.find((a) => a.id === applicationId);
      if (!updated) throw new Error("APPLICATION_NOT_FOUND");
      return updated;
    },

    async markApplicationViewed(applicationId: string, actorId: string) {
      await ensureSeeded();
      const scopedId = toId(demoSessionId, applicationId);
      const rows = await db()
        .select()
        .from(applications)
        .where(eq(applications.id, scopedId))
        .limit(1);
      const row = rows[0];
      if (!row) throw new Error("APPLICATION_NOT_FOUND");
      assertNoSelfApproval(toId(demoSessionId, actorId), {
        studentIds: [row.studentId],
      });

      if (!row.firstViewedByFacultyAt) {
        await db()
          .update(applications)
          .set({
            firstViewedByFacultyAt: new Date(),
            status: row.status === "submitted" ? "under_review" : row.status,
            updatedAt: new Date(),
          })
          .where(eq(applications.id, scopedId));
      }

      const list = await this.listApplications();
      const updated = list.find((a) => a.id === applicationId);
      if (!updated) throw new Error("APPLICATION_NOT_FOUND");
      return updated;
    },

    async shortlistApplication(applicationId: string, actorId: string) {
      await ensureSeeded();
      const scopedId = toId(demoSessionId, applicationId);
      const rows = await db()
        .select()
        .from(applications)
        .where(eq(applications.id, scopedId))
        .limit(1);
      if (!rows[0]) throw new Error("APPLICATION_NOT_FOUND");
      assertNoSelfApproval(toId(demoSessionId, actorId), {
        studentIds: [rows[0].studentId],
      });

      await db()
        .update(applications)
        .set({ status: "shortlisted", updatedAt: new Date() })
        .where(eq(applications.id, scopedId));

      const list = await this.listApplications();
      const updated = list.find((a) => a.id === applicationId);
      if (!updated) throw new Error("APPLICATION_NOT_FOUND");
      return updated;
    },

    async declineApplication(applicationId: string, actorId: string, reason?: string) {
      await ensureSeeded();
      const scopedId = toId(demoSessionId, applicationId);
      const scopedActor = toId(demoSessionId, actorId);
      const database = db();

      await database.transaction(async (tx) => {
        const rows = await tx
          .select()
          .from(applications)
          .where(eq(applications.id, scopedId))
          .limit(1);
        const appRow = rows[0];
        if (!appRow) throw new Error("APPLICATION_NOT_FOUND");
        assertNoSelfApproval(scopedActor, { studentIds: [appRow.studentId] });

        await tx
          .update(applications)
          .set({
            status: "declined",
            facultyMessage: reason?.trim() || null,
            decidedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(applications.id, scopedId));

        const stuRows = await tx
          .select()
          .from(users)
          .where(eq(users.id, appRow.studentId))
          .limit(1);
        const postingRows = await tx
          .select()
          .from(postings)
          .where(eq(postings.id, appRow.postingId))
          .limit(1);
        if (stuRows[0] && postingRows[0]) {
          await dispatchNotificationAndEmail(tx, {
            demoSessionId,
            userId: stuRows[0].id,
            category: "applications",
            title: `Update on your application: ${postingRows[0].title}`,
            body: reason?.trim() || "The faculty supervisor has updated your application status.",
            actionUrl: "/student/applications",
            email: {
              toEmail: stuRows[0].email,
              toName: stuRows[0].name,
              subject: `Application update: ${postingRows[0].title}`,
              paragraphs: [
                `Dear ${stuRows[0].name},`,
                `Thank you for applying to ${postingRows[0].title}. The faculty supervisor did not select your application for this round.`,
                ...(reason?.trim() ? [`Note from supervisor: ${reason.trim()}`] : []),
              ],
              triggeredByEvent: "application.declined",
            },
          });
        }
      });

      const list = await this.listApplications();
      const updated = list.find((a) => a.id === applicationId);
      if (!updated) throw new Error("APPLICATION_NOT_FOUND");
      return updated;
    },

    async acceptApplication(applicationId, actorId, acceptOptions) {
      await ensureSeeded();
      return db().transaction(async (tx) =>
        acceptApplicationInTransaction(tx as unknown as AppDatabase, {
          applicationId,
          actorId,
          demoSessionId,
          options: acceptOptions,
        })
      );
    },

    async listProposals(filter): Promise<IdeaProposal[]> {
      await ensureSeeded();
      const database = db();
      const conditions = [scopeEq(proposalSubmissions.demoSessionId, demoSessionId)];
      if (filter?.studentId) {
        conditions.push(
          eq(proposalSubmissions.studentId, toId(demoSessionId, filter.studentId))
        );
      }
      if (filter?.facultyId) {
        conditions.push(
          eq(proposalSubmissions.facultyId, toId(demoSessionId, filter.facultyId))
        );
      }

      const subRows = await database
        .select()
        .from(proposalSubmissions)
        .where(and(...conditions))
        .orderBy(desc(proposalSubmissions.createdAt));

      const userIds = Array.from(
        new Set(subRows.flatMap((s) => [s.studentId, s.facultyId]))
      );
      const subIds = subRows.map((s) => s.id);

      const [userRows, apptRows] = await Promise.all([
        userIds.length > 0
          ? database.select().from(users).where(inArray(users.id, userIds))
          : Promise.resolve([]),
        subIds.length > 0
          ? database
              .select()
              .from(proposalAppointments)
              .where(inArray(proposalAppointments.submissionId, subIds))
          : Promise.resolve([]),
      ]);

      const userMap = new Map(userRows.map((u) => [u.id, u]));
      const apptMap = new Map(apptRows.map((a) => [a.submissionId, a]));

      return subRows.map((s) => {
        const stu = userMap.get(s.studentId);
        const fac = userMap.get(s.facultyId);
        const appt = apptMap.get(s.id);
        return {
          id: fromId(demoSessionId, s.id),
          draftId: fromId(demoSessionId, s.ideaDraftId),
          studentId: fromId(demoSessionId, s.studentId),
          studentName: stu?.name ?? "Student",
          studentIubId: stu?.iubId ?? "",
          facultyId: fromId(demoSessionId, s.facultyId),
          facultyName: fac?.name ?? "Faculty",
          title: s.title,
          problem: s.problem,
          approach: s.approach,
          expectedOutcome: s.expectedOutcome,
          supportingUrl: s.supportingUrl ?? undefined,
          teammateIubIds: s.teammateIubIds,
          availabilitySummary: s.availabilitySummary,
          status: s.status,
          facultyMessage: s.facultyMessage ?? undefined,
          appointment: appt
            ? {
                id: fromId(demoSessionId, appt.id),
                proposedDate: appt.proposedDate,
                proposedTime: appt.proposedTime,
                durationMinutes: appt.durationMinutes,
                meetingType: appt.meetingType,
                locationOrUrl: appt.locationOrUrl,
                note: appt.note ?? undefined,
                status: appt.status,
              }
            : undefined,
          channelId: s.channelId ? fromId(demoSessionId, s.channelId) : undefined,
          createdAt: s.createdAt.toISOString(),
          updatedAt: s.updatedAt.toISOString(),
        };
      });
    },

    async submitIdeaProposal(input: SubmitProposalInput) {
      await ensureSeeded();
      const database = db();
      const scopedDraftId = toId(demoSessionId, input.draftId);
      const scopedStudentId = toId(demoSessionId, input.studentId);
      const scopedFacultyId = toId(demoSessionId, input.facultyId);
      const rawId = `prop-${crypto.randomUUID().slice(0, 8)}`;
      const scopedId = toId(demoSessionId, rawId);
      const now = new Date();

      let facultyName = "Faculty";
      let studentName = "Student";
      let studentIubId = "";

      await database.transaction(async (tx) => {
        const [userRows, activeRows] = await Promise.all([
          tx
            .select()
            .from(users)
            .where(inArray(users.id, [scopedFacultyId, scopedStudentId])),
          tx
            .select()
            .from(proposalSubmissions)
            .where(
              and(
                eq(proposalSubmissions.ideaDraftId, scopedDraftId),
                ne(proposalSubmissions.status, "accepted"),
                ne(proposalSubmissions.status, "declined")
              )
            )
            .limit(1),
        ]);

        const faculty = userRows.find((u) => u.id === scopedFacultyId);
        const student = userRows.find((u) => u.id === scopedStudentId);
        if (!faculty || !faculty.acceptingProposals) {
          throw new Error("FACULTY_NOT_ACCEPTING_PROPOSALS");
        }
        if (activeRows[0]) {
          throw new Error("PROPOSAL_ALREADY_ACTIVE");
        }

        facultyName = faculty.name;
        studentName = student?.name ?? "Student";
        studentIubId = student?.iubId ?? "";

        await tx
          .insert(ideaDrafts)
          .values({
            id: scopedDraftId,
            demoSessionId,
            authorStudentId: scopedStudentId,
            title: input.title.trim(),
            problem: input.problem.trim(),
            approach: input.approach.trim(),
            expectedOutcome: input.expectedOutcome.trim(),
            supportingUrl: input.supportingUrl?.trim() || null,
            teammateIubIds: input.teammateIubIds,
            availabilitySummary: input.availabilitySummary.trim(),
            availabilitySlots: [],
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: ideaDrafts.id,
            set: {
              title: input.title.trim(),
              problem: input.problem.trim(),
              approach: input.approach.trim(),
              expectedOutcome: input.expectedOutcome.trim(),
              supportingUrl: input.supportingUrl?.trim() || null,
              teammateIubIds: input.teammateIubIds,
              availabilitySummary: input.availabilitySummary.trim(),
              updatedAt: now,
            },
          });

        await Promise.all([
          ...(input.teammateIubIds.length > 0
            ? [
                tx
                  .insert(ideaTeamMembers)
                  .values(
                    input.teammateIubIds.map((id) => ({
                      ideaDraftId: scopedDraftId,
                      invitedEmail: `${id}@iub.edu.bd`,
                      inviteStatus: "pending" as const,
                    }))
                  )
                  .onConflictDoNothing(),
              ]
            : []),
          tx.insert(proposalSubmissions).values({
            id: scopedId,
            demoSessionId,
            ideaDraftId: scopedDraftId,
            studentId: scopedStudentId,
            facultyId: scopedFacultyId,
            title: input.title.trim(),
            problem: input.problem.trim(),
            approach: input.approach.trim(),
            expectedOutcome: input.expectedOutcome.trim(),
            supportingUrl: input.supportingUrl?.trim() || null,
            teammateIubIds: input.teammateIubIds,
            availabilitySummary: input.availabilitySummary.trim(),
            status: "sent",
            createdAt: now,
            updatedAt: now,
          }),
          dispatchNotificationAndEmail(tx, {
            demoSessionId,
            userId: faculty.id,
            category: "proposals",
            title: `New idea proposal: ${input.title}`,
            body: "A student pitched a new research idea privately to you.",
            actionUrl: "/faculty/proposals",
            email: {
              toEmail: faculty.email,
              toName: faculty.name,
              subject: `New research idea proposal: ${input.title}`,
              paragraphs: [
                `Dear ${faculty.name},`,
                `A student sent a private research idea proposal titled "${input.title}" for your review.`,
              ],
              triggeredByEvent: "proposal.submitted",
            },
          }),
        ]);
      });

      return {
        id: rawId,
        draftId: input.draftId,
        studentId: input.studentId,
        studentName,
        studentIubId,
        facultyId: input.facultyId,
        facultyName,
        title: input.title.trim(),
        problem: input.problem.trim(),
        approach: input.approach.trim(),
        expectedOutcome: input.expectedOutcome.trim(),
        supportingUrl: input.supportingUrl?.trim() || undefined,
        teammateIubIds: [...input.teammateIubIds],
        availabilitySummary: input.availabilitySummary.trim(),
        status: "sent",
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };
    },

    async confirmProposalAppointment(proposalId: string) {
      await ensureSeeded();
      const scopedId = toId(demoSessionId, proposalId);
      const now = new Date();
      await db().transaction(async (tx) => {
        await tx
          .update(proposalSubmissions)
          .set({ status: "appointment_confirmed", updatedAt: now })
          .where(eq(proposalSubmissions.id, scopedId));
        await tx
          .update(proposalAppointments)
          .set({ status: "confirmed", updatedAt: now })
          .where(eq(proposalAppointments.submissionId, scopedId));
      });
      const list = await this.listProposals();
      const found = list.find((p) => p.id === proposalId);
      if (!found) throw new Error("PROPOSAL_NOT_FOUND");
      return found;
    },

    async requestProposalReschedule(
      proposalId: string,
      studentId: string,
      note: string
    ) {
      await ensureSeeded();
      const scopedId = toId(demoSessionId, proposalId);
      const now = new Date();
      await db().transaction(async (tx) => {
        await tx
          .update(proposalSubmissions)
          .set({ status: "reschedule_requested", updatedAt: now })
          .where(
            and(
              eq(proposalSubmissions.id, scopedId),
              eq(proposalSubmissions.studentId, toId(demoSessionId, studentId))
            )
          );
        await tx
          .update(proposalAppointments)
          .set({ status: "reschedule_requested", note: note.trim(), updatedAt: now })
          .where(eq(proposalAppointments.submissionId, scopedId));
      });
      const list = await this.listProposals();
      const found = list.find((p) => p.id === proposalId);
      if (!found) throw new Error("PROPOSAL_NOT_FOUND");
      return found;
    },

    async scheduleProposalMeeting(
      proposalId: string,
      actorId: string,
      input: ScheduleProposalInput
    ) {
      await ensureSeeded();
      const scopedId = toId(demoSessionId, proposalId);
      const scopedActor = toId(demoSessionId, actorId);
      const now = new Date();

      await db().transaction(async (tx) => {
        const subRows = await tx
          .select()
          .from(proposalSubmissions)
          .where(eq(proposalSubmissions.id, scopedId))
          .limit(1);
        const sub = subRows[0];
        if (!sub) throw new Error("PROPOSAL_NOT_FOUND");
        assertNoSelfApproval(scopedActor, { studentIds: [sub.studentId] });

        await tx
          .update(proposalSubmissions)
          .set({
            status: "appointment_offered",
            facultyMessage: input.message?.trim() || sub.facultyMessage,
            updatedAt: now,
          })
          .where(eq(proposalSubmissions.id, scopedId));

        await tx
          .delete(proposalAppointments)
          .where(eq(proposalAppointments.submissionId, scopedId));

        await tx.insert(proposalAppointments).values({
          id: toId(demoSessionId, `appt-${crypto.randomUUID().slice(0, 8)}`),
          submissionId: scopedId,
          proposedDate: input.date,
          proposedTime: input.time,
          durationMinutes: input.durationMinutes,
          meetingType: input.meetingType,
          locationOrUrl: input.locationOrUrl.trim(),
          note: input.message?.trim() || null,
          status: "offered",
          createdAt: now,
          updatedAt: now,
        });

        const stuRows = await tx
          .select()
          .from(users)
          .where(eq(users.id, sub.studentId))
          .limit(1);
        if (stuRows[0]) {
          await dispatchNotificationAndEmail(tx, {
            demoSessionId,
            userId: stuRows[0].id,
            category: "proposals",
            title: `Meeting slot offered for ${sub.title}`,
            body: `${input.date} at ${input.time} (${input.locationOrUrl})`,
            actionUrl: "/student/proposals",
            email: {
              toEmail: stuRows[0].email,
              toName: stuRows[0].name,
              subject: `Appointment offered: ${sub.title}`,
              paragraphs: [
                `Dear ${stuRows[0].name},`,
                `A meeting slot has been offered on ${input.date} at ${input.time} (${input.locationOrUrl}).`,
              ],
              triggeredByEvent: "proposal.appointment_offered",
            },
          });
        }
      });

      const list = await this.listProposals();
      const updated = list.find((p) => p.id === proposalId);
      if (!updated) throw new Error("PROPOSAL_NOT_FOUND");
      return updated;
    },

    async acceptProposal(proposalId: string, actorId: string) {
      await ensureSeeded();
      const scopedId = toId(demoSessionId, proposalId);
      const scopedActor = toId(demoSessionId, actorId);
      const now = new Date();

      await db().transaction(async (tx) => {
        const subRows = await tx
          .select()
          .from(proposalSubmissions)
          .where(eq(proposalSubmissions.id, scopedId))
          .limit(1);
        const sub = subRows[0];
        if (!sub) throw new Error("PROPOSAL_NOT_FOUND");
        assertNoSelfApproval(scopedActor, { studentIds: [sub.studentId] });

        const rawChanId = `chan-${crypto.randomUUID().slice(0, 8)}`;
        const scopedChanId = toId(demoSessionId, rawChanId);

        await tx.insert(projects).values({
          id: scopedChanId,
          demoSessionId,
          proposalSubmissionId: sub.id,
          title: sub.title,
          type: "thesis",
          semester: "Spring 2027",
          origin: "accepted_proposal",
          stage: "just_starting",
          status: "active",
          pinnedDecisions: ["Channel opened upon idea proposal acceptance."],
          scratchpad: "",
          unreadByUserId: {
            [sub.studentId]: 1,
            [sub.facultyId]: 0,
          },
          createdAt: now,
          updatedAt: now,
        });

        await tx.insert(projectMembers).values([
          {
            projectId: scopedChanId,
            userId: sub.facultyId,
            role: "supervisor",
            addedBy: scopedActor,
          },
          {
            projectId: scopedChanId,
            userId: sub.studentId,
            role: "student",
            addedBy: scopedActor,
          },
        ]);

        await tx
          .update(proposalSubmissions)
          .set({
            status: "accepted",
            channelId: scopedChanId,
            updatedAt: now,
          })
          .where(eq(proposalSubmissions.id, scopedId));

        const stuRows = await tx
          .select()
          .from(users)
          .where(eq(users.id, sub.studentId))
          .limit(1);
        if (stuRows[0]) {
          await dispatchNotificationAndEmail(tx, {
            demoSessionId,
            userId: stuRows[0].id,
            category: "proposals",
            title: `Idea proposal accepted: ${sub.title}`,
            body: "Your supervisor accepted your proposal and opened a communication channel.",
            actionUrl: `/channels/${rawChanId}`,
            email: {
              toEmail: stuRows[0].email,
              toName: stuRows[0].name,
              subject: `Proposal accepted: ${sub.title}`,
              paragraphs: [
                `Dear ${stuRows[0].name},`,
                `Your idea proposal "${sub.title}" has been accepted. Your communication channel is now ready.`,
              ],
              triggeredByEvent: "proposal.accepted",
            },
          });
        }
      });

      const list = await this.listProposals();
      const updated = list.find((p) => p.id === proposalId);
      if (!updated) throw new Error("PROPOSAL_NOT_FOUND");
      return updated;
    },

    async declineProposal(proposalId: string, actorId: string, reason?: string) {
      await ensureSeeded();
      const scopedId = toId(demoSessionId, proposalId);
      const scopedActor = toId(demoSessionId, actorId);
      const rows = await db()
        .select()
        .from(proposalSubmissions)
        .where(eq(proposalSubmissions.id, scopedId))
        .limit(1);
      if (!rows[0]) throw new Error("PROPOSAL_NOT_FOUND");
      assertNoSelfApproval(scopedActor, { studentIds: [rows[0].studentId] });

      await db()
        .update(proposalSubmissions)
        .set({
          status: "declined",
          facultyMessage: reason?.trim() || null,
          updatedAt: new Date(),
        })
        .where(eq(proposalSubmissions.id, scopedId));

      const list = await this.listProposals();
      const updated = list.find((p) => p.id === proposalId);
      if (!updated) throw new Error("PROPOSAL_NOT_FOUND");
      return updated;
    },

    async cloneDeclinedProposal(
      proposalId: string,
      studentId: string
    ): Promise<ClonedProposalDraft> {
      const list = await this.listProposals({ studentId });
      const found = list.find((p) => p.id === proposalId);
      if (!found || found.status !== "declined") {
        throw new Error("ONLY_DECLINED_PROPOSAL_CAN_CLONE");
      }
      return {
        draftId: found.draftId,
        clonedFromProposalId: found.id,
        previousFacultyId: found.facultyId,
        previousFacultyName: found.facultyName,
        title: found.title,
        problem: found.problem,
        approach: found.approach,
        expectedOutcome: found.expectedOutcome,
        supportingUrl: found.supportingUrl,
        teammateIubIds: found.teammateIubIds,
        availabilitySummary: found.availabilitySummary,
      };
    },

    async listChannels(filter): Promise<ResearchChannel[]> {
      await ensureSeeded();
      const database = db();
      let scopedProjIds: string[] | null = null;
      if (filter?.userId) {
        const memberRows = await database
          .select({ projectId: projectMembers.projectId })
          .from(projectMembers)
          .where(eq(projectMembers.userId, toId(demoSessionId, filter.userId)));
        scopedProjIds = memberRows.map((m) => m.projectId);
        if (scopedProjIds.length === 0) return [];
      }

      const conditions = [scopeEq(projects.demoSessionId, demoSessionId)];
      if (scopedProjIds) {
        conditions.push(inArray(projects.id, scopedProjIds));
      }

      const rows = await database
        .select()
        .from(projects)
        .where(and(...conditions))
        .orderBy(desc(projects.updatedAt));

      if (rows.length === 0) return [];

      const projIds = rows.map((p) => p.id);
      const [allMembers, allMsgs, allLinks] = await Promise.all([
        database
          .select()
          .from(projectMembers)
          .where(inArray(projectMembers.projectId, projIds)),
        database
          .select()
          .from(channelMessages)
          .where(inArray(channelMessages.projectId, projIds))
          .orderBy(channelMessages.createdAt),
        database
          .select()
          .from(channelLinks)
          .where(inArray(channelLinks.projectId, projIds))
          .orderBy(channelLinks.createdAt),
      ]);

      const memberUserIds = Array.from(
        new Set([
          ...allMembers.map((m) => m.userId),
          ...allMsgs.map((m) => m.senderId),
          ...allLinks.map((l) => l.addedById),
        ])
      );
      const userRows =
        memberUserIds.length > 0
          ? await database.select().from(users).where(inArray(users.id, memberUserIds))
          : [];
      const userMap = new Map(userRows.map((u) => [u.id, u]));

      const membersByProj = new Map<string, typeof allMembers>();
      for (const m of allMembers) {
        const arr = membersByProj.get(m.projectId) ?? [];
        arr.push(m);
        membersByProj.set(m.projectId, arr);
      }
      const msgsByProj = new Map<string, typeof allMsgs>();
      for (const m of allMsgs) {
        const arr = msgsByProj.get(m.projectId) ?? [];
        arr.push(m);
        msgsByProj.set(m.projectId, arr);
      }
      const linksByProj = new Map<string, typeof allLinks>();
      for (const l of allLinks) {
        const arr = linksByProj.get(l.projectId) ?? [];
        arr.push(l);
        linksByProj.set(l.projectId, arr);
      }

      const activeActorClean = filter?.userId
        ? fromId(demoSessionId, filter.userId)
        : null;

      return rows.map((proj) => {
        const members = membersByProj.get(proj.id) ?? [];
        const msgs = msgsByProj.get(proj.id) ?? [];
        const links = linksByProj.get(proj.id) ?? [];

        const supMember =
          members.find((m) => m.role === "supervisor") ?? members[0];
        const stuMember =
          members.find((m) => m.role === "student") ?? members[1] ?? members[0];
        const supUser = supMember ? userMap.get(supMember.userId) : undefined;
        const stuUser = stuMember ? userMap.get(stuMember.userId) : undefined;

        const cleanUnreadByUserId: Record<string, number> = {};
        for (const [uid, count] of Object.entries(proj.unreadByUserId ?? {})) {
          cleanUnreadByUserId[fromId(demoSessionId, uid)] = count;
        }

        const unreadCount = activeActorClean
          ? cleanUnreadByUserId[activeActorClean] ?? 0
          : Object.values(cleanUnreadByUserId).reduce((max, n) => Math.max(max, n), 0);

        return {
          id: fromId(demoSessionId, proj.id),
          title: proj.title,
          type: proj.type,
          semester: proj.semester,
          origin: proj.origin,
          exceptionalReason: proj.exceptionalReason ?? undefined,
          stage: proj.stage,
          status: proj.status,
          facultyId: supUser ? fromId(demoSessionId, supUser.id) : "",
          facultyName: supUser?.name ?? "Faculty Supervisor",
          studentId: stuUser ? fromId(demoSessionId, stuUser.id) : "",
          studentName: stuUser?.name ?? "Student",
          studentIubId: stuUser?.iubId ?? "",
          studentAccountStatus: stuUser?.status ?? "active",
          nextMeetingLabel: proj.nextMeetingLabel ?? undefined,
          pinnedDecisions: proj.pinnedDecisions,
          scratchpad: proj.scratchpad || undefined,
          links: links.map((l) => ({
            id: fromId(demoSessionId, l.id),
            label: l.label,
            url: l.url,
            hostDomain: l.hostDomain,
            category: l.category,
            addedByName: userMap.get(l.addedById)?.name ?? "Member",
            createdAt: l.createdAt.toISOString(),
          })),
          messages: msgs.map((m) => {
            const sender = userMap.get(m.senderId);
            return {
              id: fromId(demoSessionId, m.id),
              channelId: fromId(demoSessionId, proj.id),
              senderId: fromId(demoSessionId, m.senderId),
              senderName: sender?.name ?? "Member",
              senderRole: sender?.primaryRole ?? "student",
              body: m.body,
              createdAt: m.createdAt.toISOString(),
            };
          }),
          unreadCount,
          unreadByUserId: cleanUnreadByUserId,
          updatedAt: proj.updatedAt.toISOString(),
        };
      });
    },

    async getChannel(channelId: string, actorId: string) {
      await ensureSeeded();
      const database = db();
      const scopedChanId = toId(demoSessionId, channelId);
      const scopedActorId = toId(demoSessionId, actorId);

      const member = await database
        .select()
        .from(projectMembers)
        .where(
          and(
            eq(projectMembers.projectId, scopedChanId),
            eq(projectMembers.userId, scopedActorId)
          )
        )
        .limit(1);
      if (!member[0]) return null;

      const projRows = await database
        .select()
        .from(projects)
        .where(eq(projects.id, scopedChanId))
        .limit(1);
      if (!projRows[0]) return null;
      return buildChannel(projRows[0], actorId);
    },

    async listChannelMessages(
      channelId: string,
      actorId: string
    ): Promise<ChannelMessage[]> {
      const channel = await this.getChannel(channelId, actorId);
      if (!channel) throw new Error("FORBIDDEN_CHANNEL_ACCESS");
      return channel.messages;
    },

    async sendChannelMessage(input: SendChannelMessageInput) {
      await ensureSeeded();
      const database = db();
      const scopedChanId = toId(demoSessionId, input.channelId);
      const scopedSenderId = toId(demoSessionId, input.senderId);
      const now = new Date();
      const rawMsgId = `msg-${crypto.randomUUID().slice(0, 8)}`;

      const memberRows = await database
        .select()
        .from(projectMembers)
        .where(eq(projectMembers.projectId, scopedChanId));

      if (!memberRows.some((m) => m.userId === scopedSenderId)) {
        throw new Error("FORBIDDEN_CHANNEL_ACCESS");
      }

      const projRows = await database
        .select()
        .from(projects)
        .where(eq(projects.id, scopedChanId))
        .limit(1);
      const proj = projRows[0];
      if (!proj) throw new Error("CHANNEL_NOT_FOUND");

      const nextUnread = { ...(proj.unreadByUserId ?? {}) };
      for (const m of memberRows) {
        if (m.userId === scopedSenderId) {
          nextUnread[m.userId] = 0;
        } else {
          nextUnread[m.userId] = (nextUnread[m.userId] ?? 0) + 1;
        }
      }

      await database.transaction(async (tx) => {
        await tx.insert(channelMessages).values({
          id: toId(demoSessionId, rawMsgId),
          demoSessionId,
          projectId: scopedChanId,
          senderId: scopedSenderId,
          body: input.body.trim(),
          createdAt: now,
        });

        await tx
          .update(projects)
          .set({ unreadByUserId: nextUnread, updatedAt: now })
          .where(eq(projects.id, scopedChanId));
      });

      const senderRows = await database
        .select()
        .from(users)
        .where(eq(users.id, scopedSenderId))
        .limit(1);
      const sender = senderRows[0];
      return {
        id: rawMsgId,
        channelId: input.channelId,
        senderId: input.senderId,
        senderName: sender?.name ?? "Member",
        senderRole: sender?.primaryRole ?? "student",
        body: input.body.trim(),
        createdAt: now.toISOString(),
      };
    },

    async addChannelLink(input: AddChannelLinkInput): Promise<ChannelLink> {
      await ensureSeeded();
      const checked = validateSafeHttpsUrl(input.url);
      if (!checked.ok) throw new Error(checked.message);

      const database = db();
      const scopedChanId = toId(demoSessionId, input.channelId);
      const scopedActorId = toId(demoSessionId, input.actorId);
      const rawId = `link-${crypto.randomUUID().slice(0, 8)}`;
      const now = new Date();

      await database.insert(channelLinks).values({
        id: toId(demoSessionId, rawId),
        demoSessionId,
        projectId: scopedChanId,
        addedById: scopedActorId,
        label: input.label.trim(),
        url: checked.url,
        hostDomain: checked.host,
        category: input.category,
        createdAt: now,
      });

      const actorRows = await database
        .select()
        .from(users)
        .where(eq(users.id, scopedActorId))
        .limit(1);

      return {
        id: rawId,
        label: input.label.trim(),
        url: checked.url,
        hostDomain: checked.host,
        category: input.category,
        addedByName: actorRows[0]?.name ?? "Member",
        createdAt: now.toISOString(),
      };
    },

    async removeChannelLink(channelId: string, linkId: string, actorId: string) {
      await ensureSeeded();
      const channel = await this.getChannel(channelId, actorId);
      if (!channel) throw new Error("FORBIDDEN_CHANNEL_ACCESS");
      await db()
        .delete(channelLinks)
        .where(eq(channelLinks.id, toId(demoSessionId, linkId)));
    },

    async saveChannelScratchpad(
      channelId: string,
      actorId: string,
      scratchpad: string
    ) {
      await ensureSeeded();
      const channel = await this.getChannel(channelId, actorId);
      if (!channel) throw new Error("FORBIDDEN_CHANNEL_ACCESS");
      await db()
        .update(projects)
        .set({ scratchpad, updatedAt: new Date() })
        .where(eq(projects.id, toId(demoSessionId, channelId)));

      const updated = await this.getChannel(channelId, actorId);
      if (!updated) throw new Error("CHANNEL_NOT_FOUND");
      return updated;
    },

    async markChannelRead(channelId: string, actorId: string) {
      await ensureSeeded();
      const scopedChanId = toId(demoSessionId, channelId);
      const scopedActorId = toId(demoSessionId, actorId);
      const rows = await db()
        .select()
        .from(projects)
        .where(eq(projects.id, scopedChanId))
        .limit(1);
      if (!rows[0]) return;
      const nextUnread = {
        ...(rows[0].unreadByUserId ?? {}),
        [scopedActorId]: 0,
      };
      await db()
        .update(projects)
        .set({ unreadByUserId: nextUnread })
        .where(eq(projects.id, scopedChanId));
    },

    async addOngoingStudent(input: AddOngoingStudentInput) {
      await ensureSeeded();
      const database = db();
      const { email, iubId } = normalizeStudentIdentifier(input.studentIdentifier);
      const scopedActorId = toId(demoSessionId, input.actorId);
      const now = new Date();
      const rawChanId = `chan-${crypto.randomUUID().slice(0, 8)}`;
      const scopedChanId = toId(demoSessionId, rawChanId);

      await database.transaction(async (tx) => {
        const existingStuRows = await tx
          .select()
          .from(users)
          .where(
            and(
              eq(users.email, email),
              scopeEq(users.demoSessionId, demoSessionId)
            )
          )
          .limit(1);

        let scopedStudentId: string;
        if (existingStuRows[0]) {
          scopedStudentId = existingStuRows[0].id;
        } else {
          const rawStuId = `user-student-${crypto.randomUUID().slice(0, 8)}`;
          scopedStudentId = toId(demoSessionId, rawStuId);
          await tx.insert(users).values({
            id: scopedStudentId,
            demoSessionId,
            email,
            emailVerified: false,
            name: input.studentName?.trim() || (iubId ? `Student ${iubId}` : email),
            iubId: iubId ?? null,
            primaryRole: "student",
            status: "invited",
            isDemo: Boolean(demoSessionId),
            department: "CSE",
            createdAt: now,
            updatedAt: now,
          });
        }

        await tx.insert(projects).values({
          id: scopedChanId,
          demoSessionId,
          title: input.projectTitle.trim(),
          type: input.type,
          semester: input.startSemester.trim(),
          origin: "ongoing_research",
          stage: input.stage,
          status: "active",
          pinnedDecisions: input.notes?.trim() ? [input.notes.trim()] : [],
          scratchpad: "",
          unreadByUserId: { [scopedStudentId]: 1, [scopedActorId]: 0 },
          createdAt: now,
          updatedAt: now,
        });

        await tx.insert(projectMembers).values([
          {
            projectId: scopedChanId,
            userId: scopedActorId,
            role: "supervisor",
            addedBy: scopedActorId,
          },
          {
            projectId: scopedChanId,
            userId: scopedStudentId,
            role: "student",
            addedBy: scopedActorId,
          },
        ]);

        await tx.insert(channelMessages).values({
          id: toId(demoSessionId, `msg-${crypto.randomUUID().slice(0, 8)}`),
          demoSessionId,
          projectId: scopedChanId,
          senderId: scopedActorId,
          body: `Added ongoing research project "${input.projectTitle.trim()}". Sign in with ${email} to view pinned links and coordinate updates here.`,
          createdAt: now,
        });
      });

      const created = await this.getChannel(rawChanId, input.actorId);
      if (!created) throw new Error("ONGOING_CHANNEL_CREATE_FAILED");
      return created;
    },

    async bindInvitedUserOnSignIn(email: string, name?: string) {
      await ensureSeeded();
      const database = db();
      const normalized = email.trim().toLowerCase();
      const rows = await database
        .select()
        .from(users)
        .where(
          and(
            eq(users.email, normalized),
            scopeEq(users.demoSessionId, demoSessionId)
          )
        )
        .limit(1);

      const resolution = resolveUserLifecycleOnSignIn({
        email: normalized,
        name,
        existingUser: rows[0]
          ? {
              id: rows[0].id,
              email: rows[0].email,
              name: rows[0].name,
              primaryRole: rows[0].primaryRole,
              status: rows[0].status,
              iubId: rows[0].iubId,
            }
          : null,
      });

      if (rows[0]) {
        const [updated] = await database
          .update(users)
          .set({
            name: name?.trim() || rows[0].name,
            emailVerified: true,
            status: resolution.nextStatus,
            iubId: resolution.iubId,
            updatedAt: new Date(),
          })
          .where(eq(users.id, rows[0].id))
          .returning();
        return mapUser(updated!);
      }

      const rawId = `user-${resolution.primaryRole}-${crypto.randomUUID().slice(0, 8)}`;
      const [created] = await database
        .insert(users)
        .values({
          id: toId(demoSessionId, rawId),
          demoSessionId,
          email: normalized,
          emailVerified: true,
          name: name?.trim() || normalized.split("@")[0] || "IUB Member",
          iubId: resolution.iubId,
          primaryRole: resolution.primaryRole,
          status: resolution.nextStatus,
          isDemo: Boolean(demoSessionId),
          department: "CSE",
        })
        .returning();
      return mapUser(created!);
    },

    async listNotifications(userId: string): Promise<AppNotification[]> {
      await ensureSeeded();
      const rows = await db()
        .select()
        .from(notifications)
        .where(
          and(
            eq(notifications.userId, toId(demoSessionId, userId)),
            scopeEq(notifications.demoSessionId, demoSessionId)
          )
        )
        .orderBy(desc(notifications.createdAt));

      return rows.map((n) => ({
        id: fromId(demoSessionId, n.id),
        userId: fromId(demoSessionId, n.userId),
        category: n.category,
        title: n.title,
        body: n.body,
        actionUrl: n.actionUrl,
        isRead: n.isRead,
        createdAt: n.createdAt.toISOString(),
      }));
    },

    async markNotificationRead(notificationId: string) {
      await ensureSeeded();
      await db()
        .update(notifications)
        .set({ isRead: true })
        .where(eq(notifications.id, toId(demoSessionId, notificationId)));
    },

    async markAllNotificationsRead(userId: string) {
      await ensureSeeded();
      await db()
        .update(notifications)
        .set({ isRead: true })
        .where(
          and(
            eq(notifications.userId, toId(demoSessionId, userId)),
            scopeEq(notifications.demoSessionId, demoSessionId)
          )
        );
    },

    async listAuditEvents(limit = 50): Promise<AuditEvent[]> {
      await ensureSeeded();
      const database = db();
      const rows = await database
        .select()
        .from(auditEvents)
        .where(scopeEq(auditEvents.demoSessionId, demoSessionId))
        .orderBy(desc(auditEvents.createdAt))
        .limit(limit);

      const actorIds = Array.from(new Set(rows.map((r) => r.actorId)));
      const actorRows =
        actorIds.length > 0
          ? await database.select().from(users).where(inArray(users.id, actorIds))
          : [];
      const actorMap = new Map(actorRows.map((u) => [u.id, u]));

      return rows.map((e) => {
        const actor = actorMap.get(e.actorId);
        return {
          id: fromId(demoSessionId, e.id),
          actorId: fromId(demoSessionId, e.actorId),
          actorName: actor?.name ?? "System",
          actorRole: actor?.primaryRole ?? "staff",
          action: e.action,
          summary: e.summary,
          targetType: e.targetType,
          targetId: fromId(demoSessionId, e.targetId),
          createdAt: e.createdAt.toISOString(),
        };
      });
    },

    async listDemoEmails(): Promise<DemoEmail[]> {
      if (!demoSessionId) return [];
      await ensureSeeded();
      const rows = await db()
        .select()
        .from(demoEmails)
        .where(eq(demoEmails.demoSessionId, demoSessionId))
        .orderBy(desc(demoEmails.createdAt));

      return rows.map((m) => ({
        id: m.id,
        toEmail: m.toEmail,
        toName: m.toName,
        subject: m.subject,
        paragraphs: m.paragraphs,
        htmlBody: m.htmlBody,
        textBody: m.textBody,
        deepLinkUrl: m.deepLinkUrl,
        triggeredByEvent: m.triggeredByEvent,
        createdAt: m.createdAt.toISOString(),
        isRead: m.isRead,
      }));
    },

    async markDemoEmailRead(emailId: string) {
      if (!demoSessionId) return;
      await db()
        .update(demoEmails)
        .set({ isRead: true })
        .where(
          and(
            eq(demoEmails.id, emailId),
            eq(demoEmails.demoSessionId, demoSessionId)
          )
        );
    },
  };
}

// Keep unused import guard satisfied for sql template utilities if needed.
export { sql };
