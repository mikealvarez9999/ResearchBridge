import { redirect } from "next/navigation";
import { defaultSessionResolver } from "@/lib/auth/guards";
import { getEnv } from "@/lib/env";
import type { SessionUser, UserRole } from "@/lib/types/domain";

export interface PortalLayoutContext {
  isDemoMode: boolean;
  sessionUser: SessionUser | null;
}

/**
 * Resolves the server-side Pilot/Demo context for portal layouts.
 * In Pilot Mode (DEMO_MODE=false), enforces authentication, onboarding,
 * pending verification, and role-based route boundaries.
 */
export async function resolvePortalLayoutContext(
  requiredRole?: UserRole
): Promise<PortalLayoutContext> {
  const env = getEnv();
  if (env.demoMode) {
    return { isDemoMode: true, sessionUser: null };
  }

  const session = await defaultSessionResolver();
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

  return {
    isDemoMode: false,
    sessionUser: session.user,
  };
}
