import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, eq, isNull } from "drizzle-orm";
import { AdminFacultyClient } from "@/components/auth/AdminFacultyClient";
import { PublicNavHeader } from "@/components/landing/PublicNavHeader";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { isAdminEmail } from "@/lib/auth/admin-demo";
import { defaultSessionResolver } from "@/lib/auth/guards";
import { NOINDEX_ROBOTS } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Manage Faculty | ResearchBridge IUB CSE",
  description:
    "Administrator tool to create and update pre-provisioned IUB CSE faculty profiles.",
  robots: NOINDEX_ROBOTS,
};

export default async function AdminFacultyPage() {
  const realSession = await defaultSessionResolver({ ignoreAdminSandbox: true });
  const authorized = Boolean(
    realSession && isAdminEmail(realSession.user.email)
  );

  if (!authorized || !realSession) {
    return (
      <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
        <PublicNavHeader
          showAnchorLinks={false}
          sessionUser={realSession?.user ?? null}
        />
        <main id="main-content" className="mx-auto max-w-lg px-5 py-16">
          <div className="rb-card space-y-4 p-6 text-center">
            <h1 className="font-heading text-xl font-semibold">
              Administrator access required
            </h1>
            <p className="text-sm text-[var(--ink-secondary)]">
              Sign in with an authorized administrator email from `ADMIN_EMAILS` to create or manage faculty profiles.
            </p>
            <div className="flex justify-center">
              <Link
                href="/signin?callbackUrl=/admin/faculty"
                className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--accent-primary-fg)]"
              >
                Sign in with Google
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const rows = await getDb()
    .select()
    .from(users)
    .where(and(eq(users.primaryRole, "faculty"), isNull(users.demoSessionId)))
    .orderBy(asc(users.name));

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      <PublicNavHeader
        showAnchorLinks={false}
        sessionUser={realSession.user}
      />
      <main id="main-content" className="px-5 py-10 sm:px-8">
        <AdminFacultyClient
          adminEmail={realSession.user.email}
          initialFaculty={rows.map((u) => ({
            id: u.id,
            name: u.name,
            email: u.email,
            designation: u.designation ?? "Faculty",
            officeRoom: u.officeRoom ?? "",
            department: u.department,
            education: u.education ?? "",
            researchAreas: u.researchAreas,
            status: u.status,
          }))}
        />
      </main>
    </div>
  );
}
