import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getEnv, parseAllowedEmails } from "@/lib/env";
import type { UserRole } from "@/lib/types/domain";

export const ADMIN_DEMO_COOKIE_NAME = "rb_admin_demo";

export interface AdminDemoSandboxPayload {
  demoSessionId: string;
  role: UserRole;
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
  const sig = signPayload(encoded);
  return `${encoded}.${sig}`;
}

export function decodeAdminDemoToken(
  token: string | undefined | null
): AdminDemoSandboxPayload | null {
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
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as AdminDemoSandboxPayload;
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
  } catch {
    return null;
  }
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
