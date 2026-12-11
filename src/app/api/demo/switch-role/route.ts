import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getRepository } from "@/lib/data";
import {
  attachDemoSessionCookie,
  resolveDemoSessionFromRequest,
} from "@/lib/demo/session";
import { isDemoMode } from "@/lib/env";

const SwitchRoleBodySchema = z.object({
  role: z.enum(["student", "faculty", "staff"]),
});

export async function POST(request: NextRequest) {
  if (!isDemoMode()) {
    return NextResponse.json(
      { message: "Demo role switching is disabled in pilot mode." },
      { status: 403 }
    );
  }

  const parsed = SwitchRoleBodySchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Choose one of student, faculty, or staff." },
      { status: 400 }
    );
  }

  const { demoSessionId } = resolveDemoSessionFromRequest(request);
  const repo = await getRepository(demoSessionId);
  const activeUser = await repo.switchDemoRole(parsed.data.role);

  const response = NextResponse.json({
    demoSessionId,
    activeUser,
  });
  return attachDemoSessionCookie(response, demoSessionId);
}
