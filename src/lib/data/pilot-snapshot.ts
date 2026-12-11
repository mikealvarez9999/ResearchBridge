import { and, eq, inArray, isNull } from "drizzle-orm";
import { getDb, type AppDatabase } from "@/db";
import { users } from "@/db/schema";
import { ensurePilotCatalogAndRoster } from "@/db/seed/pilot-roster";
import { getRepository } from "@/lib/data";
import { demoScopedId, stripDemoScope } from "@/db/seed/demo-fixtures";
import type {
  DemoSessionSnapshot,
  FacultyProfile,
  SessionUser,
  StaffProfile,
  StudentProfile,
  UserProfile,
  UserRole,
} from "@/lib/types/domain";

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
  if (!options?.skipRosterCheck) {
    await ensurePilotCatalogAndRoster(database);
  }

  const repo = await getRepository(undefined, sessionUser.id);
  const [
    skills,
    courses,
    facultyList,
    postings,
    applications,
    proposals,
    channels,
    notifications,
    savedPostingIds,
    auditEvents,
    staffProfile,
  ] = await Promise.all([
    repo.listSkills(),
    repo.listCourses(),
    repo.listFaculty(),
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
  ]);

  const studentIdsToLoad = new Set<string>();
  if (sessionUser.role === "student") {
    studentIdsToLoad.add(sessionUser.id);
  } else {
    for (const app of applications) studentIdsToLoad.add(app.studentId);
    for (const prop of proposals) studentIdsToLoad.add(prop.studentId);
    for (const chan of channels) studentIdsToLoad.add(chan.studentId);
  }

  const loadedStudentProfiles = await Promise.all(
    Array.from(studentIdsToLoad).map(async (sid) => ({
      sid,
      profile: await repo.getStudentProfile(sid),
    }))
  );

  const studentProfiles: Record<string, StudentProfile> = {};
  for (const item of loadedStudentProfiles) {
    if (item.profile) {
      studentProfiles[item.sid] = item.profile;
    }
  }

  const userIdsToLoad = new Set<string>([
    sessionUser.id,
    ...facultyList.map((f) => f.userId),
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
  const [
    skills,
    courses,
    facultyList,
    postings,
    applications,
    proposals,
    channels,
    auditEvents,
    demoEmails,
  ] = await Promise.all([
    repo.listSkills(),
    repo.listCourses(),
    repo.listFaculty(),
    repo.listPostings(),
    repo.listApplications(),
    repo.listProposals(),
    repo.listChannels(),
    repo.listAuditEvents(50),
    repo.listDemoEmails(),
  ]);

  const userRows = await database
    .select()
    .from(users)
    .where(eq(users.demoSessionId, demoSessionId));

  const mappedUsers = userRows.map((row) => mapDbUserRow(row, demoSessionId));

  const studentUsers = mappedUsers.filter((u) => u.role === "student");
  const staffUsers = mappedUsers.filter((u) => u.role === "staff");

  const [studentProfilesList, staffProfilesList, savedByStudentList, notifList] =
    await Promise.all([
      Promise.all(studentUsers.map((u) => repo.getStudentProfile(u.id))),
      Promise.all(staffUsers.map((u) => repo.getStaffProfile(u.id))),
      Promise.all(
        studentUsers.map(async (u) => ({
          id: u.id,
          ids: await repo.listSavedPostingIds(u.id),
        }))
      ),
      Promise.all(mappedUsers.map((u) => repo.listNotifications(u.id))),
    ]);

  const studentProfiles: Record<string, StudentProfile> = {};
  for (const p of studentProfilesList) {
    if (p) studentProfiles[p.userId] = p;
  }

  const facultyProfiles: Record<string, FacultyProfile> = {};
  for (const f of facultyList) {
    facultyProfiles[f.userId] = f;
  }

  const staffProfiles: Record<string, StaffProfile> = {};
  for (const s of staffProfilesList) {
    if (s) staffProfiles[s.userId] = s;
  }

  const savedPostingIdsByStudent: Record<string, string[]> = {};
  for (const entry of savedByStudentList) {
    savedPostingIdsByStudent[entry.id] = entry.ids;
  }

  // Ensure demoScopedId import is referenced cleanly if needed for future extensions
  void demoScopedId;

  return {
    sessionId: demoSessionId,
    activeRole,
    skills,
    courses,
    users: mappedUsers,
    studentProfiles,
    facultyProfiles,
    staffProfiles,
    postings,
    savedPostingIdsByStudent,
    applications,
    proposals,
    channels,
    notifications: notifList.flat(),
    demoEmails,
    auditEvents,
  };
}
