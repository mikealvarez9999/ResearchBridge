import { lt } from "drizzle-orm";
import type { NextRequest, NextResponse } from "next/server";
import type { AppDatabase } from "@/db";
import { demoSessions } from "@/db/schema";

export const DEMO_SESSION_COOKIE_NAME = "rb_demo_session";
export const DEMO_SESSION_TTL_SECONDS = 60 * 60 * 24;

const SAFE_SESSION_ID_RE = /^[a-zA-Z0-9_-]{8,128}$/;

export function createIsolatedDemoSessionId(): string {
  return crypto.randomUUID();
}

export function isValidDemoSessionId(value: string | undefined | null): value is string {
  return typeof value === "string" && SAFE_SESSION_ID_RE.test(value);
}

export function getDemoSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: DEMO_SESSION_TTL_SECONDS,
    secure: process.env.NODE_ENV === "production",
  };
}

export function resolveDemoSessionFromRequest(request: NextRequest): {
  demoSessionId: string;
  isNew: boolean;
} {
  const cookieValue = request.cookies.get(DEMO_SESSION_COOKIE_NAME)?.value;
  if (isValidDemoSessionId(cookieValue)) {
    return { demoSessionId: cookieValue, isNew: false };
  }
  return { demoSessionId: createIsolatedDemoSessionId(), isNew: true };
}

export function attachDemoSessionCookie(
  response: NextResponse,
  demoSessionId: string
): NextResponse {
  response.cookies.set(
    DEMO_SESSION_COOKIE_NAME,
    demoSessionId,
    getDemoSessionCookieOptions()
  );
  return response;
}

/**
 * Purges expired Demo Mode sessions older than 24 hours (cascading demo_emails).
 */
export async function purgeExpiredDemoSessionsFromDb(db: AppDatabase): Promise<void> {
  const cutoff = new Date(Date.now() - DEMO_SESSION_TTL_SECONDS * 1000);
  await db.delete(demoSessions).where(lt(demoSessions.lastActiveAt, cutoff));
}
