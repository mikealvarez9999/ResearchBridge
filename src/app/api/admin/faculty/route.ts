import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { and, asc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { isAdminEmail } from "@/lib/auth/admin-demo";
import { defaultSessionResolver } from "@/lib/auth/guards";

const CreateFacultySchema = z.object({
  name: z.string().trim().min(2, "Name is required."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid IUB email address.")
    .refine(
      (v) => v.endsWith("@iub.edu.bd"),
      "Faculty email must end with @iub.edu.bd."
    ),
  designation: z.string().trim().min(2, "Title / designation is required."),
  officeRoom: z.string().trim().optional().default(""),
  department: z.string().trim().min(2).default("CSE"),
  education: z.string().trim().optional().default(""),
  researchAreas: z.array(z.string().trim().min(1)).default([]),
});

const UpdateFacultySchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(2).optional(),
  designation: z.string().trim().min(2).optional(),
  officeRoom: z.string().trim().optional(),
  department: z.string().trim().min(2).optional(),
  education: z.string().trim().optional(),
  researchAreas: z.array(z.string().trim().min(1)).optional(),
});

async function requireAdminSession() {
  const realSession = await defaultSessionResolver({ ignoreAdminSandbox: true });
  if (!realSession || !isAdminEmail(realSession.user.email)) {
    return null;
  }
  return realSession;
}

export async function GET() {
  const admin = await requireAdminSession();
  if (!admin) {
    return NextResponse.json(
      { message: "Administrator access required." },
      { status: 403 }
    );
  }

  const rows = await getDb()
    .select()
    .from(users)
    .where(and(eq(users.primaryRole, "faculty"), isNull(users.demoSessionId)))
    .orderBy(asc(users.name));

  return NextResponse.json({
    faculty: rows.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      designation: u.designation ?? "Faculty",
      officeRoom: u.officeRoom ?? "",
      department: u.department,
      education: u.education ?? "",
      researchAreas: u.researchAreas,
      status: u.status,
      acceptingStudents: u.acceptingStudents,
      acceptingProposals: u.acceptingProposals,
    })),
  });
}

export async function POST(request: NextRequest) {
  const admin = await requireAdminSession();
  if (!admin) {
    return NextResponse.json(
      { message: "Administrator access required." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Invalid request payload." },
      { status: 400 }
    );
  }

  const parsed = CreateFacultySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Invalid faculty details." },
      { status: 400 }
    );
  }

  const db = getDb();
  const data = parsed.data;
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.email, data.email), isNull(users.demoSessionId)))
    .limit(1);

  if (existing[0]) {
    return NextResponse.json(
      { message: "An account with this email already exists." },
      { status: 409 }
    );
  }

  const newId = `pilot-faculty-${crypto.randomUUID().slice(0, 12)}`;
  const [inserted] = await db
    .insert(users)
    .values({
      id: newId,
      demoSessionId: null,
      email: data.email,
      emailVerified: true,
      name: data.name,
      primaryRole: "faculty",
      status: "active",
      isDemo: false,
      canProxyPost: false,
      canReviewDeptApps: false,
      acceptingStudents: true,
      acceptingProposals: true,
      department: data.department,
      designation: data.designation,
      officeRoom: data.officeRoom || null,
      education: data.education || null,
      researchAreas: data.researchAreas,
    })
    .returning();

  return NextResponse.json(
    {
      faculty: {
        id: inserted!.id,
        name: inserted!.name,
        email: inserted!.email,
        designation: inserted!.designation ?? "Faculty",
        officeRoom: inserted!.officeRoom ?? "",
        department: inserted!.department,
        education: inserted!.education ?? "",
        researchAreas: inserted!.researchAreas,
        status: inserted!.status,
        acceptingStudents: inserted!.acceptingStudents,
        acceptingProposals: inserted!.acceptingProposals,
      },
    },
    { status: 201 }
  );
}

export async function PATCH(request: NextRequest) {
  const admin = await requireAdminSession();
  if (!admin) {
    return NextResponse.json(
      { message: "Administrator access required." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Invalid request payload." },
      { status: 400 }
    );
  }

  const parsed = UpdateFacultySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Invalid update payload." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const db = getDb();
  const [updated] = await db
    .update(users)
    .set({
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.designation !== undefined ? { designation: data.designation } : {}),
      ...(data.officeRoom !== undefined
        ? { officeRoom: data.officeRoom || null }
        : {}),
      ...(data.department !== undefined ? { department: data.department } : {}),
      ...(data.education !== undefined
        ? { education: data.education || null }
        : {}),
      ...(data.researchAreas !== undefined
        ? { researchAreas: data.researchAreas }
        : {}),
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(users.id, data.id),
        eq(users.primaryRole, "faculty"),
        isNull(users.demoSessionId)
      )
    )
    .returning();

  if (!updated) {
    return NextResponse.json(
      { message: "Faculty account not found." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    faculty: {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      designation: updated.designation ?? "Faculty",
      officeRoom: updated.officeRoom ?? "",
      department: updated.department,
      education: updated.education ?? "",
      researchAreas: updated.researchAreas,
      status: updated.status,
      acceptingStudents: updated.acceptingStudents,
      acceptingProposals: updated.acceptingProposals,
    },
  });
}
