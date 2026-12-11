import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getRepository } from "@/lib/data";
import {
  attachDemoSessionCookie,
  resolveDemoSessionFromRequest,
} from "@/lib/demo/session";
import { isDemoMode } from "@/lib/env";

const MarkReadSchema = z.object({
  emailId: z.string().min(1),
});

export async function GET(request: NextRequest) {
  if (!isDemoMode()) {
    return NextResponse.json(
      { message: "Demo Mail Inspector is disabled in pilot mode." },
      { status: 403 }
    );
  }

  const { demoSessionId } = resolveDemoSessionFromRequest(request);
  const repo = await getRepository(demoSessionId);
  const emails = await repo.listDemoEmails();

  const response = NextResponse.json({
    demoSessionId,
    emails,
  });
  return attachDemoSessionCookie(response, demoSessionId);
}

export async function PATCH(request: NextRequest) {
  if (!isDemoMode()) {
    return NextResponse.json(
      { message: "Demo Mail Inspector is disabled in pilot mode." },
      { status: 403 }
    );
  }

  const parsed = MarkReadSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Provide a valid emailId." },
      { status: 400 }
    );
  }

  const { demoSessionId } = resolveDemoSessionFromRequest(request);
  const repo = await getRepository(demoSessionId);
  await repo.markDemoEmailRead(parsed.data.emailId);

  const response = NextResponse.json({
    ok: true,
    demoSessionId,
  });
  return attachDemoSessionCookie(response, demoSessionId);
}
