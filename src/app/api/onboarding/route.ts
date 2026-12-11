import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AuthGuardError, requireOnboardingSession } from "@/lib/auth/guards";
import { getRepository } from "@/lib/data";

const OnboardingPayloadSchema = z.object({
  semesterNumber: z.number().int().min(1).max(16),
  cgpa: z.number().min(0).max(4),
  hoursPerWeek: z.number().int().min(1).max(60),
  skillIds: z.array(z.string().trim().min(1)).min(1),
  completedCourses: z.array(z.string().trim().min(1)).default([]),
  researchInterests: z.array(z.string().trim().min(1)).default([]),
});

export async function POST(request: NextRequest) {
  let session;
  try {
    session = await requireOnboardingSession();
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json(
        { message: err.message, code: err.code },
        { status: err.statusCode }
      );
    }
    return NextResponse.json(
      { message: "Sign in to complete your student profile." },
      { status: 401 }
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

  const parsed = OnboardingPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Please check your semester, CGPA, and selected skills." },
      { status: 422 }
    );
  }

  const repo = await getRepository(session.demoSessionId ?? undefined);
  await repo.updateStudentOnboarding(session.user.id, parsed.data);

  return NextResponse.json({ ok: true });
}
