import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb, type AppDatabase } from "@/db";
import { users } from "@/db/schema";
import { seedCatalog } from "@/db/seed/catalog";
import { parseAllowedDomains, parseAllowedEmails } from "@/lib/env";

export const StaffRosterEntrySchema = z.object({
  email: z.string().trim().email().transform((v) => v.toLowerCase()),
  name: z.string().trim().min(2),
  role: z.enum(["faculty", "staff"]),
  designation: z.string().trim().min(2).nullish(),
  officeRoom: z.string().trim().min(2).nullish(),
  department: z.string().trim().min(2).default("CSE"),
  researchAreas: z.array(z.string().trim().min(1)).default([]),
  canProxyPost: z.boolean().optional(),
  canReviewDeptApps: z.boolean().optional(),
});

export type StaffRosterEntry = z.infer<typeof StaffRosterEntrySchema>;

export const DEFAULT_PILOT_STAFF_ROSTER: StaffRosterEntry[] = [
  {
    email: "farhana.hossain@iub.edu.bd",
    name: "Dr. Farhana Hossain",
    role: "faculty",
    designation: "Associate Professor",
    officeRoom: "BC 5014",
    department: "CSE",
    researchAreas: ["Medical Computer Vision", "Explainable Deep Learning"],
  },
  {
    email: "nusrat.jahan@iub.edu.bd",
    name: "Dr. Nusrat Jahan",
    role: "faculty",
    designation: "Assistant Professor",
    officeRoom: "BC 5022",
    department: "CSE",
    researchAreas: ["Bangla NLP", "Accessibility & HCI"],
  },
  {
    email: "mahbub.alam@iub.edu.bd",
    name: "Dr. Mahbub Alam",
    role: "faculty",
    designation: "Professor",
    officeRoom: "BC 5008",
    department: "CSE",
    researchAreas: ["Smart Campus IoT", "Embedded Systems"],
  },
  {
    email: "nabila.islam@iub.edu.bd",
    name: "Nabila Islam",
    role: "staff",
    designation: "Program Officer, CSE Office",
    officeRoom: "BC 5002",
    department: "CSE",
    researchAreas: [],
    canProxyPost: true,
    canReviewDeptApps: true,
  },
];

export function isEmailAllowedForProvisioning(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const domain = normalized.split("@")[1] ?? "";
  const allowedDomains = parseAllowedDomains(process.env.AUTH_ALLOWED_DOMAINS);
  const allowedEmails = parseAllowedEmails(process.env.AUTH_ALLOWED_EMAILS);
  return allowedDomains.includes(domain) || allowedEmails.includes(normalized);
}

export function parseRosterContent(raw: string, ext: ".json" | ".csv"): StaffRosterEntry[] {
  if (ext === ".json") {
    const parsed = JSON.parse(raw) as unknown;
    return z.array(StaffRosterEntrySchema).parse(parsed);
  }

  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length <= 1) return [];

  const headers = lines[0]!.split(",").map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cells = line.split(",").map((c) => c.trim());
    const row: Record<string, string> = {};
    headers.forEach((header, idx) => {
      row[header] = cells[idx] ?? "";
    });
    return StaffRosterEntrySchema.parse({
      email: row.email,
      name: row.name,
      role: row.role,
      designation: row.designation || undefined,
      officeRoom: row.officeRoom || undefined,
      department: row.department || "CSE",
      researchAreas: row.researchAreas
        ? row.researchAreas.split(";").map((s) => s.trim()).filter(Boolean)
        : [],
      canProxyPost: row.canProxyPost === "true",
      canReviewDeptApps: row.canReviewDeptApps === "true",
    });
  });
}

export async function provisionStaffRoster(
  entries: StaffRosterEntry[],
  db: AppDatabase = getDb()
): Promise<{ inserted: number; updated: number }> {
  let inserted = 0;
  let updated = 0;

  for (const rawEntry of entries) {
    const entry = StaffRosterEntrySchema.parse(rawEntry);
    if (!isEmailAllowedForProvisioning(entry.email)) {
      throw new Error(
        `Email "${entry.email}" is outside AUTH_ALLOWED_DOMAINS / AUTH_ALLOWED_EMAILS.`
      );
    }

    const existing = await db
      .select()
      .from(users)
      .where(and(eq(users.email, entry.email), isNull(users.demoSessionId)))
      .limit(1);

    const canProxyPost = entry.canProxyPost ?? entry.role === "staff";
    const canReviewDeptApps = entry.canReviewDeptApps ?? entry.role === "staff";

    if (existing[0]) {
      await db
        .update(users)
        .set({
          name: entry.name,
          primaryRole: entry.role,
          department: entry.department,
          designation: entry.designation ?? existing[0].designation,
          officeRoom: entry.officeRoom ?? existing[0].officeRoom,
          researchAreas: entry.researchAreas,
          canProxyPost,
          canReviewDeptApps,
          updatedAt: new Date(),
        })
        .where(eq(users.id, existing[0].id));
      updated += 1;
    } else {
      await db.insert(users).values({
        id: `user-${entry.role}-${crypto.randomUUID().slice(0, 8)}`,
        demoSessionId: null,
        email: entry.email,
        emailVerified: false,
        name: entry.name,
        primaryRole: entry.role,
        status: "invited",
        isDemo: false,
        canProxyPost,
        canReviewDeptApps,
        department: entry.department,
        designation: entry.designation ?? null,
        officeRoom: entry.officeRoom ?? null,
        researchAreas: entry.researchAreas,
      });
      inserted += 1;
    }
  }

  return { inserted, updated };
}

async function main() {
  const fileFlagIndex = process.argv.indexOf("--file");
  let entries = DEFAULT_PILOT_STAFF_ROSTER;

  if (fileFlagIndex !== -1 && process.argv[fileFlagIndex + 1]) {
    const targetPath = path.resolve(process.cwd(), process.argv[fileFlagIndex + 1]!);
    const ext = path.extname(targetPath).toLowerCase() === ".csv" ? ".csv" : ".json";
    const raw = fs.readFileSync(targetPath, "utf8");
    entries = parseRosterContent(raw, ext);
  }

  const db = getDb();
  const catalogResult = await seedCatalog(db);
  console.log(
    `Seeded IUB CSE catalog: ${catalogResult.skillsCount} skills, ${catalogResult.coursesCount} courses.`
  );

  const result = await provisionStaffRoster(entries, db);
  console.log(
    `Provisioned IUB CSE roster: ${result.inserted} inserted, ${result.updated} updated.`
  );
}

const isDirectExecution =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  main()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
