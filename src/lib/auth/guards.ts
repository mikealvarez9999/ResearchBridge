import { and, eq, isNull } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { tryGetDb } from "@/db";
import { projectMembers, users } from "@/db/schema";
import { getAdminDemoSandboxContext } from "@/lib/auth/admin-demo";
import { getAuth, isAuthConfigured } from "@/lib/auth/auth";
import {
  createDemoStoreRepository,
  getDefaultDemoSessionId,
  getRepository,
} from "@/lib/data";
import {
  DEMO_SESSION_COOKIE_NAME,
  isValidDemoSessionId,
} from "@/lib/demo/session";
import {
  AuthGuardError,
  SelfApprovalError,
  assertNoSelfApproval,
  type GuardErrorCode,
} from "@/lib/auth/invariants";
import { isDemoMode } from "@/lib/env";
import type { UserAccountStatus, UserRole } from "@/lib/types/domain";

export {
  AuthGuardError,
  SelfApprovalError,
  assertNoSelfApproval,
  type GuardErrorCode,
};

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  status: UserAccountStatus;
  department: string;
  iubId?: string | null;
  isDemo: boolean;
  canProxyPost: boolean;
  canReviewDeptApps: boolean;
}

export interface SessionContext {
  user: SessionUser;
  isDemo: boolean;
  demoSessionId: string | null;
}

export interface ProjectMembershipRecord {
  projectId: string;
  userId: string;
  role: "student" | "supervisor" | "co_supervisor" | "panel_evaluator";
}

export type SessionResolver = () => Promise<SessionContext | null>;
export type ProjectMemberLoader = (
  projectId: string
) => Promise<ProjectMembershipRecord[]>;

export async function defaultSessionResolver(options?: {
  ignoreAdminSandbox?: boolean;
}): Promise<SessionContext | null> {
  if (isDemoMode()) {
    let demoSessionId = getDefaultDemoSessionId();
    try {
      const cookieStore = await cookies();
      const fromCookie = cookieStore.get(DEMO_SESSION_COOKIE_NAME)?.value;
      if (isValidDemoSessionId(fromCookie)) {
        demoSessionId = fromCookie;
      }
    } catch {
      // Called outside Next.js request context (e.g., unit tests); keep default session.
    }

    const repo = await getRepository(demoSessionId);
    const activeUser = await repo.getActiveUser();
    return {
      isDemo: true,
      demoSessionId,
      user: {
        id: activeUser.id,
        email: activeUser.email,
        name: activeUser.name,
        role: activeUser.role,
        status: activeUser.status,
        department: activeUser.department,
        iubId: activeUser.iubId ?? null,
        isDemo: true,
        canProxyPost: activeUser.role === "staff",
        canReviewDeptApps: activeUser.role === "staff",
      },
    };
  }

  if (!options?.ignoreAdminSandbox) {
    const adminSandbox = await getAdminDemoSandboxContext();
    if (adminSandbox && tryGetDb()) {
      const repo = await getRepository(adminSandbox.demoSessionId);
      const activeUser = await repo.getActiveUser();
      return {
        isDemo: true,
        demoSessionId: adminSandbox.demoSessionId,
        user: {
          id: activeUser.id,
          email: activeUser.email,
          name: activeUser.name,
          role: activeUser.role,
          status: activeUser.status,
          department: activeUser.department,
          iubId: activeUser.iubId ?? null,
          isDemo: true,
          canProxyPost: activeUser.role === "staff",
          canReviewDeptApps: activeUser.role === "staff",
        },
      };
    }
  }

  if (!isAuthConfigured()) {
    return null;
  }

  try {
    const reqHeaders = await headers();
    const session = await getAuth().api.getSession({ headers: reqHeaders });
    if (!session?.user?.id) {
      return null;
    }

    const db = tryGetDb();
    if (!db) return null;

    const rows = await db
      .select()
      .from(users)
      .where(and(eq(users.id, session.user.id), isNull(users.demoSessionId)))
      .limit(1);

    const row = rows[0];
    if (!row) return null;

    return {
      isDemo: false,
      demoSessionId: null,
      user: {
        id: row.id,
        email: row.email,
        name: row.name,
        role: row.primaryRole,
        status: row.status,
        department: row.department,
        iubId: row.iubId,
        isDemo: false,
        canProxyPost: row.canProxyPost,
        canReviewDeptApps: row.canReviewDeptApps,
      },
    };
  } catch {
    return null;
  }
}

async function defaultProjectMemberLoader(
  projectId: string
): Promise<ProjectMembershipRecord[]> {
  const db = tryGetDb();
  if (db) {
    const rows = await db
      .select({
        projectId: projectMembers.projectId,
        userId: projectMembers.userId,
        role: projectMembers.role,
      })
      .from(projectMembers)
      .where(eq(projectMembers.projectId, projectId));
    return rows;
  }

  const demoRepo = createDemoStoreRepository(getDefaultDemoSessionId());
  const channels = await demoRepo.listChannels();
  const channel = channels.find((c) => c.id === projectId);
  if (!channel) return [];
  return [
    { projectId: channel.id, userId: channel.facultyId, role: "supervisor" },
    { projectId: channel.id, userId: channel.studentId, role: "student" },
  ];
}

/**
 * Line-1 authentication guard. Ensures an authenticated, active account.
 */
export async function requireSession(
  resolver: SessionResolver = defaultSessionResolver
): Promise<SessionContext> {
  const ctx = await resolver();
  if (!ctx) {
    throw new AuthGuardError(
      "UNAUTHENTICATED",
      "Please sign in with your @iub.edu.bd account to continue.",
      401
    );
  }

  if (ctx.user.status === "suspended") {
    throw new AuthGuardError(
      "ACCOUNT_SUSPENDED",
      "Your ResearchBridge account is suspended. Please contact the CSE Office.",
      403
    );
  }

  if (ctx.user.status === "onboarding") {
    throw new AuthGuardError(
      "ONBOARDING_REQUIRED",
      "Complete your student onboarding profile before accessing this portal.",
      403
    );
  }

  if (ctx.user.status === "pending_verification") {
    throw new AuthGuardError(
      "PENDING_VERIFICATION",
      "Your faculty or staff account is awaiting CSE Office verification.",
      403
    );
  }

  if (ctx.user.status !== "active") {
    throw new AuthGuardError(
      "FORBIDDEN",
      "Your account is not active for this action.",
      403
    );
  }

  return ctx;
}

/**
 * Onboarding-specific session guard. Allows authenticated student accounts
 * in `onboarding` (or `active` for profile updates) while blocking unauthenticated,
 * suspended, pending-verification, or non-student accounts.
 */
export async function requireOnboardingSession(
  resolver: SessionResolver = defaultSessionResolver
): Promise<SessionContext> {
  const ctx = await resolver();
  if (!ctx) {
    throw new AuthGuardError(
      "UNAUTHENTICATED",
      "Please sign in with your @iub.edu.bd account to continue.",
      401
    );
  }

  if (ctx.user.status === "suspended") {
    throw new AuthGuardError(
      "ACCOUNT_SUSPENDED",
      "Your ResearchBridge account is suspended. Please contact the CSE Office.",
      403
    );
  }

  if (ctx.user.status === "pending_verification") {
    throw new AuthGuardError(
      "PENDING_VERIFICATION",
      "Your faculty or staff account is awaiting CSE Office verification.",
      403
    );
  }

  if (ctx.user.status !== "onboarding" && ctx.user.status !== "active") {
    throw new AuthGuardError(
      "FORBIDDEN",
      "Your account is not eligible for student onboarding.",
      403
    );
  }

  if (ctx.user.role !== "student") {
    throw new AuthGuardError(
      "FORBIDDEN",
      "Only student accounts can complete student onboarding.",
      403
    );
  }

  return ctx;
}

/**
 * Line-1 role guard. Blocks disallowed roles with HTTP 403.
 */
export async function requireRole(
  allowedRoles: UserRole[],
  resolver: SessionResolver = defaultSessionResolver
): Promise<SessionContext> {
  const ctx = await requireSession(resolver);
  if (!allowedRoles.includes(ctx.user.role)) {
    throw new AuthGuardError(
      "FORBIDDEN",
      "Your current role does not have permission to perform this action.",
      403
    );
  }
  return ctx;
}

/**
 * Line-1 capability guard (`canProxyPost` or `canReviewDeptApps`).
 */
export async function requireCapability(
  flag: "canProxyPost" | "canReviewDeptApps",
  resolver: SessionResolver = defaultSessionResolver
): Promise<SessionContext> {
  const ctx = await requireSession(resolver);
  const allowed = ctx.user.role === "staff" || Boolean(ctx.user[flag]);
  if (!allowed) {
    throw new AuthGuardError(
      "FORBIDDEN",
      "Your account lacks the department capability required for this action.",
      403
    );
  }
  return ctx;
}

/**
 * Line-1 project/channel membership guard.
 */
export async function requireProjectMember(
  projectId: string,
  resolver: SessionResolver = defaultSessionResolver,
  memberLoader: ProjectMemberLoader = defaultProjectMemberLoader
): Promise<{ session: SessionContext; member: ProjectMembershipRecord }> {
  const session = await requireSession(resolver);
  const members = await memberLoader(projectId);
  const member = members.find((m) => m.userId === session.user.id);
  if (!member) {
    throw new AuthGuardError(
      "FORBIDDEN",
      "You are not a member of this research channel.",
      403
    );
  }
  return { session, member };
}
