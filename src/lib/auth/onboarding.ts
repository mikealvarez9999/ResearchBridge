import { parseAllowedDomains, parseAllowedEmails } from "@/lib/env";
import type { UserAccountStatus, UserRole } from "@/lib/types/domain";

const STUDENT_IUB_EMAIL_RE = /^(\d{7})@iub\.edu\.bd$/i;

export function extractIubStudentId(email: string): string | null {
  const match = STUDENT_IUB_EMAIL_RE.exec(email.trim().toLowerCase());
  return match?.[1] ?? null;
}

export function isAllowedGoogleAccount(input: {
  email: string;
  emailVerified: boolean;
  hd?: string | null;
  allowedDomains?: string[];
  allowedEmails?: string[];
}): { allowed: true } | { allowed: false; reason: string } {
  const email = input.email.trim().toLowerCase();
  if (!input.emailVerified) {
    return {
      allowed: false,
      reason: "Your Google account email must be verified before signing in.",
    };
  }

  const allowedDomains = input.allowedDomains ?? parseAllowedDomains(process.env.AUTH_ALLOWED_DOMAINS);
  const allowedEmails = input.allowedEmails ?? parseAllowedEmails(process.env.AUTH_ALLOWED_EMAILS);

  if (allowedEmails.includes(email)) {
    return { allowed: true };
  }

  const domain = email.split("@")[1] ?? "";
  if (!allowedDomains.includes(domain)) {
    return {
      allowed: false,
      reason: `Please sign in with an official @${allowedDomains[0] ?? "iub.edu.bd"} Google account.`,
    };
  }

  if (input.hd && !allowedDomains.includes(input.hd.trim().toLowerCase())) {
    return {
      allowed: false,
      reason: `Hosted domain "${input.hd}" is not permitted for ResearchBridge.`,
    };
  }

  return { allowed: true };
}

export interface ExistingUserLifecycleRow {
  id: string;
  email: string;
  name: string;
  primaryRole: UserRole;
  status: UserAccountStatus;
  iubId: string | null;
}

export interface SignInLifecycleResolution {
  action:
    | "bind_invited"
    | "create_new"
    | "existing"
    | "blocked_suspended"
    | "blocked_unprovisioned";
  primaryRole: UserRole;
  nextStatus: UserAccountStatus;
  iubId: string | null;
  redirectPath: string;
}

function defaultHomeForRole(role: UserRole): string {
  if (role === "faculty") return "/faculty";
  if (role === "staff") return "/staff";
  return "/student";
}

/**
 * Resolves account lifecycle state upon Google OAuth sign-in:
 * - Pre-invited ongoing students (e.g., 2210345@iub.edu.bd) and pre-invited faculty/staff
 *   auto-bind immediately to `active` preserving existing channel memberships.
 * - New 7-digit @iub.edu.bd student emails auto-extract `iubId` and route to `/onboarding`.
 * - Un-invited non-numeric @iub.edu.bd accounts route to `/pending-verification`.
 */
export function resolveUserLifecycleOnSignIn(input: {
  email: string;
  name?: string | null;
  existingUser: ExistingUserLifecycleRow | null;
}): SignInLifecycleResolution {
  const email = input.email.trim().toLowerCase();
  const extractedIubId = extractIubStudentId(email);

  if (input.existingUser) {
    const existing = input.existingUser;
    if (existing.status === "suspended") {
      return {
        action: "blocked_suspended",
        primaryRole: existing.primaryRole,
        nextStatus: "suspended",
        iubId: existing.iubId ?? extractedIubId,
        redirectPath: "/signin?error=suspended",
      };
    }

    if (existing.status === "invited") {
      return {
        action: "bind_invited",
        primaryRole: existing.primaryRole,
        nextStatus: "active",
        iubId: existing.iubId ?? extractedIubId,
        redirectPath: defaultHomeForRole(existing.primaryRole),
      };
    }

    if (existing.status === "onboarding") {
      return {
        action: "existing",
        primaryRole: existing.primaryRole,
        nextStatus: "onboarding",
        iubId: existing.iubId ?? extractedIubId,
        redirectPath: "/onboarding",
      };
    }

    if (existing.status === "pending_verification") {
      return {
        action: "existing",
        primaryRole: existing.primaryRole,
        nextStatus: "pending_verification",
        iubId: existing.iubId ?? extractedIubId,
        redirectPath: "/pending-verification",
      };
    }

    return {
      action: "existing",
      primaryRole: existing.primaryRole,
      nextStatus: "active",
      iubId: existing.iubId ?? extractedIubId,
      redirectPath: defaultHomeForRole(existing.primaryRole),
    };
  }

  if (extractedIubId) {
    return {
      action: "create_new",
      primaryRole: "student",
      nextStatus: "onboarding",
      iubId: extractedIubId,
      redirectPath: "/onboarding",
    };
  }

  return {
    action: "blocked_unprovisioned",
    primaryRole: "faculty",
    nextStatus: "pending_verification",
    iubId: null,
    redirectPath: "/signin?error=unprovisioned",
  };
}
