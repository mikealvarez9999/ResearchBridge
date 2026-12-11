import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getEnv, parseAllowedEmails } from "@/lib/env";
import type { UserRole } from "@/lib/types/domain";

export const ADMIN_DEMO_COOKIE_NAME = "rb_admin_demo";
export const ADMIN_DEMO_VERIFIED_COOKIE_NAME = "rb_admin_demo_verified";

export interface AdminDemoSandboxPayload {
  demoSessionId: string;
  role: UserRole;
  issuedBy: string;
  exp: number;
}

export interface AdminDemoVerifiedPayload {
  verified: true;
  issuedBy: string;
  exp: number;
}

function getSigningKey(): string {
  const env = getEnv();
  return (
    env.betterAuthSecret ||
    process.env.DEMO_ADMIN_SECRET?.trim() ||
    "researchbridge-admin-demo-fallback-key"
  );
}

function signPayload(encoded: string): string {
  return crypto
    .createHmac("sha256", getSigningKey())
    .update(encoded)
    .digest("base64url");
}

function verifySignedToken<T>(token: string | undefined | null): T | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;

  const expected = signPayload(encoded);
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    return JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function getAdminEmails(
  env: Record<string, string | undefined> = process.env
): string[] {
  return parseAllowedEmails(env.ADMIN_EMAILS);
}

export function isAdminEmail(
  email: string | null | undefined,
  env: Record<string, string | undefined> = process.env
): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return getAdminEmails(env).includes(normalized);
}

export function verifyDemoAdminSecret(
  candidate: string | null | undefined,
  env: Record<string, string | undefined> = process.env
): boolean {
  const configured = env.DEMO_ADMIN_SECRET?.trim();
  if (!configured || !candidate) return false;
  const a = Buffer.from(configured, "utf8");
  const b = Buffer.from(candidate.trim(), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function encodeAdminDemoToken(payload: AdminDemoSandboxPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${encoded}.${signPayload(encoded)}`;
}

export function decodeAdminDemoToken(
  token: string | undefined | null
): AdminDemoSandboxPayload | null {
  const parsed = verifySignedToken<AdminDemoSandboxPayload>(token);
  if (
    !parsed ||
    typeof parsed.demoSessionId !== "string" ||
    !parsed.demoSessionId.startsWith("admin-demo-") ||
    (parsed.role !== "student" &&
      parsed.role !== "faculty" &&
      parsed.role !== "staff") ||
    typeof parsed.exp !== "number" ||
    parsed.exp < Date.now()
  ) {
    return null;
  }
  return parsed;
}

export function encodeAdminDemoVerifiedToken(issuedBy: string): string {
  const payload: AdminDemoVerifiedPayload = {
    verified: true,
    issuedBy,
    exp: Date.now() + 1000 * 60 * 60 * 12,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${encoded}.${signPayload(encoded)}`;
}

export function decodeAdminDemoVerifiedToken(
  token: string | undefined | null
): AdminDemoVerifiedPayload | null {
  const parsed = verifySignedToken<AdminDemoVerifiedPayload>(token);
  if (
    !parsed ||
    parsed.verified !== true ||
    typeof parsed.exp !== "number" ||
    parsed.exp < Date.now()
  ) {
    return null;
  }
  return parsed;
}

export async function getAdminDemoSandboxContext(): Promise<AdminDemoSandboxPayload | null> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(ADMIN_DEMO_COOKIE_NAME)?.value;
    return decodeAdminDemoToken(raw);
  } catch {
    return null;
  }
}

export async function isAdminDemoPassphraseVerified(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(ADMIN_DEMO_VERIFIED_COOKIE_NAME)?.value;
    return Boolean(decodeAdminDemoVerifiedToken(raw));
  } catch {
    return false;
  }
}
