import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { getDb, type AppDatabase } from "@/db";
import {
  notifications,
  savedPostings,
  studentCourses,
  studentProfiles,
  studentSkills,
  users,
} from "@/db/schema";
import { getRepository } from "@/lib/data";
import { demoScopedId, stripDemoScope } from "@/db/seed/demo-fixtures";
import type {
  CourseCatalogItem,
  DemoSessionSnapshot,
  FacultyProfile,
  SessionUser,
  SkillCatalogItem,
  StaffProfile,
  StudentProfile,
  UserProfile,
  UserRole,
} from "@/lib/types/domain";

let catalogCache: {
  skills: SkillCatalogItem[];
  courses: CourseCatalogItem[];
  expiresAt: number;
} | null = null;

let pilotFacultyCache: {
  faculty: FacultyProfile[];
  expiresAt: number;
} | null = null;

export function invalidatePilotFacultyCache(): void {
  pilotFacultyCache = null;
}

async function loadCachedCatalog(repo: {
  listSkills: () => Promise<SkillCatalogItem[]>;
  listCourses: () => Promise<CourseCatalogItem[]>;
}): Promise<{ skills: SkillCatalogItem[]; courses: CourseCatalogItem[] }> {
  if (catalogCache && Date.now() < catalogCache.expiresAt) {
    return { skills: catalogCache.skills, courses: catalogCache.courses };
  }
  const [skills, courses] = await Promise.all([
    repo.listSkills(),
    repo.listCourses(),
  ]);
  catalogCache = {
    skills,
    courses,
    expiresAt: Date.now() + 5 * 60_000,
  };
  return { skills, courses };
}

async function loadCachedPilotFaculty(repo: {
  listFaculty: () => Promise<FacultyProfile[]>;
}): Promise<FacultyProfile[]> {
  if (pilotFacultyCache && Date.now() < pilotFacultyCache.expiresAt) {
    return pilotFacultyCache.faculty;
  }
  const faculty = await repo.listFaculty();
  pilotFacultyCache = {
    faculty,
    expiresAt: Date.now() + 2 * 60_000,
  };
  return faculty;
}

function mapDbUserRow(
  row: typeof users.$inferSelect,
  demoSessionId: string | null
): UserProfile {
  return {
    id: demoSessionId ? stripDemoScope(demoSessionId, row.id) : row.id,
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

/**
 * Loads an isolated, real-data Postgres snapshot for an authenticated Pilot Mode user.
 * Never returns Demo Mode fixtures (Tahsin Ahmed, DEMO PROFESSOR-*, etc.).
 */
export async function loadPilotSnapshot(
  sessionUser: SessionUser,
  database: AppDatabase = getDb(),
  options?: { skipRosterCheck?: boolean }
): Promise<DemoSessionSnapshot> {
  void options;

  const repo = await getRepository(undefined, sessionUser.id);
  const [{ skills, courses }, facultyList, postings, applications] =
    await Promise.all([
      loadCachedCatalog(repo),
      loadCachedPilotFaculty(repo),
      repo.listPostings(
        sessionUser.role === "student" ? { status: "open" } : undefined
      ),
      repo.listApplications(
        sessionUser.role === "student"
          ? { studentId: sessionUser.id }
          : sessionUser.role === "faculty"
            ? { facultyId: sessionUser.id }
            : undefined
      ),
    ]);

  const [
    proposals,
    channels,
    notifications,
    savedPostingIds,
    auditEvents,
    staffProfile,
    ownStudentProfile,
  ] = await Promise.all([
    repo.listProposals(
      sessionUser.role === "student"
        ? { studentId: sessionUser.id }
        : sessionUser.role === "faculty"
          ? { facultyId: sessionUser.id }
          : undefined
    ),
    repo.listChannels({ userId: sessionUser.id, role: sessionUser.role }),
    repo.listNotifications(sessionUser.id),
    sessionUser.role === "student"
      ? repo.listSavedPostingIds(sessionUser.id)
      : Promise.resolve([] as string[]),
    sessionUser.role === "staff"
      ? repo.listAuditEvents(50)
      : Promise.resolve([]),
    sessionUser.role === "staff"
      ? repo.getStaffProfile(sessionUser.id)
      : Promise.resolve(null),
    sessionUser.role === "student"
      ? repo.getStudentProfile(sessionUser.id)
      : Promise.resolve(null),
  ]);

  const studentIdsToLoad = new Set<string>();
  if (sessionUser.role !== "student") {
    for (const app of applications) studentIdsToLoad.add(app.studentId);
    for (const prop of proposals) studentIdsToLoad.add(prop.studentId);
    for (const chan of channels) studentIdsToLoad.add(chan.studentId);
  }

  const studentProfiles: Record<string, StudentProfile> = {};
  if (sessionUser.role === "student" && ownStudentProfile) {
    studentProfiles[sessionUser.id] = ownStudentProfile;
  } else if (studentIdsToLoad.size > 0) {
    const loadedStudentProfiles = await Promise.all(
      Array.from(studentIdsToLoad).map(async (sid) => ({
        sid,
        profile: await repo.getStudentProfile(sid),
      }))
    );
    for (const item of loadedStudentProfiles) {
      if (item.profile) {
        studentProfiles[item.sid] = item.profile;
      }
    }
  }

  const userIdsToLoad = new Set<string>([
    sessionUser.id,
    ...studentIdsToLoad,
  ]);
  const userRows =
    userIdsToLoad.size > 0
      ? await database
          .select()
          .from(users)
          .where(
            and(
              inArray(users.id, Array.from(userIdsToLoad)),
              isNull(users.demoSessionId)
            )
          )
      : [];

  const facultyProfiles: Record<string, FacultyProfile> = {};
  for (const f of facultyList) {
    facultyProfiles[f.userId] = f;
  }

  const staffProfiles: Record<string, StaffProfile> = {};
  if (staffProfile) {
    staffProfiles[staffProfile.userId] = staffProfile;
  }

  return {
    sessionId: "pilot",
    activeRole: sessionUser.role,
    skills,
    courses,
    users: userRows.map((row) => mapDbUserRow(row, null)),
    studentProfiles,
    facultyProfiles,
    staffProfiles,
    postings,
    savedPostingIdsByStudent:
      sessionUser.role === "student"
        ? { [sessionUser.id]: savedPostingIds }
        : {},
    applications,
    proposals,
    channels,
    notifications,
    demoEmails: [],
    auditEvents,
  };
}

/**
 * Loads an isolated Demo Mode snapshot from Postgres for a given `demoSessionId`
 * (used by Admin Demo Sandbox in Pilot deployment or DB-backed Demo Mode).
 */
export async function loadDemoDbSnapshot(
  demoSessionId: string,
  activeRole: UserRole,
  database: AppDatabase = getDb()
): Promise<DemoSessionSnapshot> {
  const repo = await getRepository(demoSessionId);
  const [{ skills, courses }, facultyList] = await Promise.all([
    loadCachedCatalog(repo),
    repo.listFaculty(),
  ]);
  const [postings, applications] = await Promise.all([
    repo.listPostings(),
    repo.listApplications(),
  ]);
  const [proposals, channels] = await Promise.all([
    repo.listProposals(),
    repo.listChannels(),
  ]);
  const [auditEvents, demoEmails, userRows] = await Promise.all([
    repo.listAuditEvents(50),
    repo.listDemoEmails(),
    database.select().from(users).where(eq(users.demoSessionId, demoSessionId)),
  ]);
  const scopedStudentIds = userRows
    .filter((u) => u.primaryRole === "student")
    .map((u) => u.id);

  const [profileRows, skillRows, courseRows] = await Promise.all([
    database
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.demoSessionId, demoSessionId)),
    scopedStudentIds.length > 0
      ? database
          .select()
          .from(studentSkills)
          .where(inArray(studentSkills.userId, scopedStudentIds))
      : Promise.resolve([]),
    scopedStudentIds.length > 0
      ? database
          .select()
          .from(studentCourses)
          .where(inArray(studentCourses.userId, scopedStudentIds))
      : Promise.resolve([]),
  ]);
  const [savedRows, notificationRows] = await Promise.all([
    scopedStudentIds.length > 0
      ? database
          .select()
          .from(savedPostings)
          .where(inArray(savedPostings.studentId, scopedStudentIds))
      : Promise.resolve([]),
    database
      .select()
      .from(notifications)
      .where(eq(notifications.demoSessionId, demoSessionId))
      .orderBy(desc(notifications.createdAt)),
  ]);

  const mappedUsers = userRows.map((row) => mapDbUserRow(row, demoSessionId));

  const skillsByStudent = new Map<string, string[]>();
  for (const row of skillRows) {
    const uid = stripDemoScope(demoSessionId, row.userId);
    const list = skillsByStudent.get(uid) ?? [];
    list.push(row.skillId);
    skillsByStudent.set(uid, list);
  }

  const coursesByStudent = new Map<string, string[]>();
  for (const row of courseRows) {
    const uid = stripDemoScope(demoSessionId, row.userId);
    const list = coursesByStudent.get(uid) ?? [];
    list.push(row.courseCode);
    coursesByStudent.set(uid, list);
  }

  const studentProfilesMap: Record<string, StudentProfile> = {};
  for (const p of profileRows) {
    const uid = stripDemoScope(demoSessionId, p.userId);
    studentProfilesMap[uid] = {
      userId: uid,
      iubId: p.iubId,
      bio: p.bio,
      cgpa: p.cgpa,
      semesterNumber: p.semesterNumber,
      hoursPerWeek: p.hoursPerWeek,
      researchInterests: p.researchInterests,
      skillIds: skillsByStudent.get(uid) ?? [],
      completedCourses: coursesByStudent.get(uid) ?? [],
      githubUrl: p.githubUrl ?? undefined,
      linkedinUrl: p.linkedinUrl ?? undefined,
      cvUrl: p.cvUrl ?? undefined,
      emailNotificationsEnabled: p.emailNotificationsEnabled,
    };
  }

  const facultyProfiles: Record<string, FacultyProfile> = {};
  for (const f of facultyList) {
    facultyProfiles[f.userId] = f;
  }

  const staffProfiles: Record<string, StaffProfile> = {};
  for (const row of userRows) {
    if (row.primaryRole === "staff") {
      const uid = stripDemoScope(demoSessionId, row.id);
      staffProfiles[uid] = {
        userId: uid,
        name: row.name,
        email: row.email,
        designation: row.designation ?? "Department Staff",
        officeRoom: row.officeRoom ?? "CSE Office",
      };
    }
  }

  const savedPostingIdsByStudent: Record<string, string[]> = {};
  for (const u of mappedUsers) {
    if (u.role === "student") {
      savedPostingIdsByStudent[u.id] = [];
    }
  }
  for (const row of savedRows) {
    const uid = stripDemoScope(demoSessionId, row.studentId);
    const pid = stripDemoScope(demoSessionId, row.postingId);
    const list = savedPostingIdsByStudent[uid] ?? [];
    list.push(pid);
    savedPostingIdsByStudent[uid] = list;
  }

  const mappedNotifications = notificationRows.map((n) => ({
    id: stripDemoScope(demoSessionId, n.id),
    userId: stripDemoScope(demoSessionId, n.userId),
    category: n.category,
    title: n.title,
    body: n.body,
    actionUrl: n.actionUrl,
    isRead: n.isRead,
    createdAt: n.createdAt.toISOString(),
  }));

  // Ensure demoScopedId import is referenced cleanly if needed for future extensions
  void demoScopedId;

  return {
    sessionId: demoSessionId,
    activeRole,
    skills,
    courses,
    users: mappedUsers,
    studentProfiles: studentProfilesMap,
    facultyProfiles,
    staffProfiles,
    postings,
    savedPostingIdsByStudent,
    applications,
    proposals,
    channels,
    notifications: mappedNotifications,
    demoEmails,
    auditEvents,
  };
}
