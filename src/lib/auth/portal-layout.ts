import { redirect } from "next/navigation";
import { getAdminDemoSandboxContext } from "@/lib/auth/admin-demo";
import { defaultSessionResolver } from "@/lib/auth/guards";
import { getRepository } from "@/lib/data";
import { loadDemoDbSnapshot, loadPilotSnapshot } from "@/lib/data/pilot-snapshot";
import { getEnv } from "@/lib/env";
import type { DemoSessionSnapshot, SessionUser, UserRole } from "@/lib/types/domain";

export interface PortalLayoutContext {
  isDemoMode: boolean;
  isAdminSandbox: boolean;
  sessionUser: SessionUser | null;
  initialSnapshot: DemoSessionSnapshot | null;
}

/**
 * Resolves the server-side Pilot/Demo context for portal layouts.
 * In Pilot Mode (DEMO_MODE=false), enforces authentication, onboarding,
 * pending verification, and role-based route boundaries, and loads real
 * Postgres data into `initialSnapshot`.
 * Authorized admins with an active `rb_admin_demo` sandbox cookie operate
 * inside an isolated DB-backed Demo session without affecting Pilot users.
 */
export async function resolvePortalLayoutContext(
  requiredRole?: UserRole
): Promise<PortalLayoutContext> {
  const env = getEnv();
  if (env.demoMode) {
    return {
      isDemoMode: true,
      isAdminSandbox: false,
      sessionUser: null,
      initialSnapshot: null,
    };
  }

  const adminSandbox = await getAdminDemoSandboxContext();
  if (adminSandbox) {
    const repo = await getRepository(adminSandbox.demoSessionId);
    const activeUser = await repo.getActiveUser();
    if (requiredRole && activeUser.role !== requiredRole) {
      redirect(`/${activeUser.role}`);
    }
    const demoSnapshot = await loadDemoDbSnapshot(
      adminSandbox.demoSessionId,
      activeUser.role
    );
    return {
      isDemoMode: true,
      isAdminSandbox: true,
      sessionUser: {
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
      initialSnapshot: demoSnapshot,
    };
  }

  const session = await defaultSessionResolver({ ignoreAdminSandbox: true });
  if (!session) {
    redirect("/signin");
  }

  if (session.user.status === "pending_verification") {
    redirect("/pending-verification");
  }

  if (session.user.status === "onboarding") {
    redirect("/onboarding");
  }

  if (requiredRole && session.user.role !== requiredRole) {
    redirect("/auth/redirect");
  }

  const initialSnapshot = await loadPilotSnapshot(session.user);

  return {
    isDemoMode: false,
    isAdminSandbox: false,
    sessionUser: session.user,
    initialSnapshot,
  };
}
