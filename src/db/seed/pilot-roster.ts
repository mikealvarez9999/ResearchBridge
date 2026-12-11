import crypto from "node:crypto";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { getDb, type AppDatabase } from "@/db";
import { postings, projectMembers, users } from "@/db/schema";
import { seedCatalog } from "@/db/seed/catalog";
import rawRoster from "@/db/seed/iub-cse-roster.json";

interface RosterEntry {
  name: string;
  email: string;
  role: "faculty" | "staff";
  designation: string | null;
  officeRoom: string | null;
  department: string;
  researchAreas: string[];
}

const LEGACY_FAKE_ROSTER_EMAILS = [
  "farhana.hossain@iub.edu.bd",
  "nusrat.jahan@iub.edu.bd",
  "mahbub.alam@iub.edu.bd",
  "nabila.islam@iub.edu.bd",
];

let pilotSeedPromise: Promise<void> | null = null;

/**
 * Ensures the canonical IUB CSE skills/courses catalog and real faculty/staff
 * directory (`iub-cse-roster.json`) are present in Pilot Postgres (`demoSessionId IS NULL`).
 * Never modifies already-active or onboarding users.
 */
export async function ensurePilotCatalogAndRoster(
  db: AppDatabase = getDb()
): Promise<void> {
  if (!pilotSeedPromise) {
    pilotSeedPromise = runPilotCatalogAndRosterSeed(db).catch((err) => {
      pilotSeedPromise = null;
      throw err;
    });
  }
  return pilotSeedPromise;
}

async function runPilotCatalogAndRosterSeed(db: AppDatabase): Promise<void> {
  await seedCatalog(db);

  const entries = rawRoster as RosterEntry[];
  const existingRows = await db
    .select({
      id: users.id,
      email: users.email,
      status: users.status,
    })
    .from(users)
    .where(isNull(users.demoSessionId));

  const existingByEmail = new Map(
    existingRows.map((row) => [row.email.toLowerCase(), row])
  );

  // Clean up legacy unactivated fake placeholder rows if unreferenced.
  const legacyCandidateIds = LEGACY_FAKE_ROSTER_EMAILS.map((email) =>
    existingByEmail.get(email)
  )
    .filter((row): row is NonNullable<typeof row> => Boolean(row && row.status === "invited"))
    .map((row) => row.id);

  if (legacyCandidateIds.length > 0) {
    const [referencedPostings, referencedMembers] = await Promise.all([
      db
        .select({ facultyId: postings.facultyId })
        .from(postings)
        .where(inArray(postings.facultyId, legacyCandidateIds)),
      db
        .select({ userId: projectMembers.userId })
        .from(projectMembers)
        .where(inArray(projectMembers.userId, legacyCandidateIds)),
    ]);
    const referencedSet = new Set([
      ...referencedPostings.map((p) => p.facultyId),
      ...referencedMembers.map((m) => m.userId),
    ]);
    const deletableIds = legacyCandidateIds.filter((id) => !referencedSet.has(id));
    if (deletableIds.length > 0) {
      await db
        .delete(users)
        .where(and(inArray(users.id, deletableIds), isNull(users.demoSessionId)));
    }
  }

  for (const entry of entries) {
    const email = entry.email.trim().toLowerCase();
    const existing = existingByEmail.get(email);
    const isStaff = entry.role === "staff";

    if (!existing) {
      await db
        .insert(users)
        .values({
          id: `user-${entry.role}-${crypto.createHash("sha256").update(email).digest("hex").slice(0, 10)}`,
          demoSessionId: null,
          email,
          emailVerified: false,
          name: entry.name.trim(),
          primaryRole: entry.role,
          status: "invited",
          isDemo: false,
          canProxyPost: isStaff,
          canReviewDeptApps: isStaff,
          acceptingStudents: !isStaff,
          acceptingProposals: !isStaff,
          department: entry.department || "CSE",
          designation: entry.designation ?? null,
          officeRoom: entry.officeRoom ?? null,
          researchAreas: entry.researchAreas ?? [],
        })
        .onConflictDoNothing();
    } else if (existing.status === "invited") {
      await db
        .update(users)
        .set({
          name: entry.name.trim(),
          primaryRole: entry.role,
          designation: entry.designation ?? null,
          officeRoom: entry.officeRoom ?? null,
          researchAreas: entry.researchAreas ?? [],
          canProxyPost: isStaff,
          canReviewDeptApps: isStaff,
          updatedAt: new Date(),
        })
        .where(eq(users.id, existing.id));
    }
  }
}

export function resetPilotRosterCacheForTests(): void {
  pilotSeedPromise = null;
}
