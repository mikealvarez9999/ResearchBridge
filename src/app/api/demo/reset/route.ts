import { NextResponse, type NextRequest } from "next/server";
import { getRepository } from "@/lib/data";
import {
  attachDemoSessionCookie,
  resolveDemoSessionFromRequest,
} from "@/lib/demo/session";
import { isDemoMode } from "@/lib/env";

export async function POST(request: NextRequest) {
  if (!isDemoMode()) {
    return NextResponse.json(
      { message: "Demo reset is disabled in pilot mode." },
      { status: 403 }
    );
  }

  const { demoSessionId } = resolveDemoSessionFromRequest(request);
  const repo = await getRepository(demoSessionId);
  await repo.resetDemoData();

  const response = NextResponse.json({
    ok: true,
    demoSessionId,
  });
  return attachDemoSessionCookie(response, demoSessionId);
}
