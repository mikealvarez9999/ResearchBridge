import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { seedDemoSessionInDb } from "@/db/seed/demo-fixtures";
import {
  ADMIN_DEMO_COOKIE_NAME,
  ADMIN_DEMO_VERIFIED_COOKIE_NAME,
  encodeAdminDemoToken,
  encodeAdminDemoVerifiedToken,
  getAdminDemoSandboxContext,
  isAdminDemoPassphraseVerified,
  isAdminEmail,
  verifyDemoAdminSecret,
} from "@/lib/auth/admin-demo";
import { defaultSessionResolver } from "@/lib/auth/guards";
import { getRepository } from "@/lib/data";
import { getEnv } from "@/lib/env";

const SandboxRequestSchema = z.object({
  action: z.enum(["verify", "enter", "switch", "reset", "exit"]),
  role: z.enum(["student", "faculty", "staff"]).optional(),
  secret: z.string().optional(),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid request payload." }, { status: 400 });
  }

  const parsed = SandboxRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid sandbox request." }, { status: 400 });
  }

  if (parsed.data.action === "exit") {
    const response = NextResponse.json({ ok: true, redirectTo: "/auth/redirect" });
    response.cookies.delete(ADMIN_DEMO_COOKIE_NAME);
    return response;
  }

  const env = getEnv();
  if (env.demoMode) {
    return NextResponse.json(
      { message: "Demo Mode is already active globally." },
      { status: 400 }
    );
  }

  const hasSecretConfigured = Boolean(process.env.DEMO_ADMIN_SECRET?.trim());
  const realSession = await defaultSessionResolver({ ignoreAdminSandbox: true });
  const authorizedByEmail = Boolean(
    realSession && isAdminEmail(realSession.user.email)
  );
  const authorizedBySecret = verifyDemoAdminSecret(parsed.data.secret);
  const alreadyVerified = await isAdminDemoPassphraseVerified();
  const existingSandbox = await getAdminDemoSandboxContext();

  if (parsed.data.action === "verify") {
    const canVerify = hasSecretConfigured
      ? authorizedBySecret
      : authorizedByEmail;
    if (!canVerify) {
      return NextResponse.json(
        { message: "Invalid administrator passphrase." },
        { status: 403 }
      );
    }

    const verifiedToken = encodeAdminDemoVerifiedToken(
      realSession?.user.email ?? "admin-secret"
    );
    const response = NextResponse.json({
      ok: true,
      redirectTo: "/admin/demo/select",
    });
    response.cookies.set(ADMIN_DEMO_VERIFIED_COOKIE_NAME, verifiedToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
      secure: process.env.NODE_ENV === "production",
    });
    return response;
  }

  const canAccessSandbox = hasSecretConfigured
    ? alreadyVerified || authorizedBySecret || Boolean(existingSandbox)
    : authorizedByEmail || alreadyVerified || Boolean(existingSandbox);

  if (!canAccessSandbox) {
    return NextResponse.json(
      { message: "Verify the administrator passphrase before selecting a demo account." },
      { status: 403 }
    );
  }

  if (!env.hasDatabaseUrl) {
    return NextResponse.json(
      { message: "Database is required for Demo Sandbox isolation." },
      { status: 503 }
    );
  }

  const targetRole = parsed.data.role ?? existingSandbox?.role ?? "student";
  const demoSessionId =
    existingSandbox?.demoSessionId ??
    `admin-demo-${crypto.randomUUID().slice(0, 12)}`;
  const issuedBy =
    realSession?.user.email ?? existingSandbox?.issuedBy ?? "admin-secret";

  if (!existingSandbox || parsed.data.action === "reset") {
    await seedDemoSessionInDb(demoSessionId, undefined, {
      skipDeleteIfNew: !existingSandbox,
      activeRole: targetRole,
    });
  } else {
    const repo = await getRepository(demoSessionId);
    await repo.switchDemoRole(targetRole);
  }

  const token = encodeAdminDemoToken({
    demoSessionId,
    role: targetRole,
    issuedBy,
    exp: Date.now() + 1000 * 60 * 60 * 12,
  });

  const response = NextResponse.json({
    ok: true,
    role: targetRole,
    redirectTo: `/${targetRole}`,
  });
  response.cookies.set(ADMIN_DEMO_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}
