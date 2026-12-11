import crypto from "node:crypto";
import { and, inArray, isNull, sql } from "drizzle-orm";
import { getDb, type AppDatabase } from "@/db";
import { postings, projectMembers, skillsCatalog, users } from "@/db/schema";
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
 * Uses a fast single-query check + single batch INSERT so cold starts add minimal latency.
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
  const entries = rawRoster as RosterEntry[];
  const rosterEmails = entries.map((e) => e.email.trim().toLowerCase());

  const [skillsCountRows, existingRosterRows] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(skillsCatalog),
    db
      .select({
        id: users.id,
        email: users.email,
        status: users.status,
      })
      .from(users)
      .where(
        and(
          isNull(users.demoSessionId),
          inArray(users.email, [...rosterEmails, ...LEGACY_FAKE_ROSTER_EMAILS])
        )
      ),
  ]);

  const existingByEmail = new Map(
    existingRosterRows.map((row) => [row.email.toLowerCase(), row])
  );

  // Fast path: catalog and all real roster rows already exist, and no legacy fake rows remain.
  const hasAllRoster = rosterEmails.every((email) => existingByEmail.has(email));
  const hasLegacyFake = LEGACY_FAKE_ROSTER_EMAILS.some((email) => {
    const row = existingByEmail.get(email);
    return row && row.status === "invited";
  });
  const hasCatalog = (skillsCountRows[0]?.count ?? 0) >= 20;

  if (hasCatalog && hasAllRoster && !hasLegacyFake) {
    return;
  }

  if (!hasCatalog) {
    await seedCatalog(db);
  }

  if (hasLegacyFake) {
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
  }

  const missingValues = entries
    .filter((entry) => !existingByEmail.has(entry.email.trim().toLowerCase()))
    .map((entry) => {
      const email = entry.email.trim().toLowerCase();
      const isStaff = entry.role === "staff";
      return {
        id: `user-${entry.role}-${crypto.createHash("sha256").update(email).digest("hex").slice(0, 10)}`,
        demoSessionId: null,
        email,
        emailVerified: false,
        name: entry.name.trim(),
        primaryRole: entry.role,
        status: "invited" as const,
        isDemo: false,
        canProxyPost: isStaff,
        canReviewDeptApps: isStaff,
        acceptingStudents: !isStaff,
        acceptingProposals: !isStaff,
        department: entry.department || "CSE",
        designation: entry.designation ?? null,
        officeRoom: entry.officeRoom ?? null,
        researchAreas: entry.researchAreas ?? [],
      };
    });

  if (missingValues.length > 0) {
    await db.insert(users).values(missingValues).onConflictDoNothing();
  }
}

export function resetPilotRosterCacheForTests(): void {
  pilotSeedPromise = null;
}
