import { describe, expect, it } from "vitest";
import {
  AuthGuardError,
  assertNoSelfApproval,
  requireCapability,
  requireOnboardingSession,
  requireProjectMember,
  requireRole,
  requireSession,
  type SessionContext,
} from "@/lib/auth/guards";

function makeSession(overrides: Partial<SessionContext["user"]> = {}): SessionContext {
  return {
    user: {
      id: "user-faculty-farhana",
      email: "farhana.hossain@iub.edu.bd",
      name: "Dr. Farhana Hossain",
      role: "faculty",
      status: "active",
      department: "CSE",
      isDemo: true,
      canProxyPost: false,
      canReviewDeptApps: false,
      ...overrides,
    },
    isDemo: true,
    demoSessionId: "demo-session-1",
  };
}

describe("Line-1 RBAC guards and self-approval invariants", () => {
  it("rejects unauthenticated requests in requireSession", async () => {
    await expect(requireSession(async () => null)).rejects.toThrow(AuthGuardError);
    await expect(requireSession(async () => null)).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
      statusCode: 401,
    });
  });

  it("blocks suspended accounts and non-active onboarding/pending accounts", async () => {
    await expect(
      requireSession(async () => makeSession({ status: "suspended" }))
    ).rejects.toMatchObject({
      code: "ACCOUNT_SUSPENDED",
      statusCode: 403,
    });

    await expect(
      requireSession(async () => makeSession({ status: "onboarding" }))
    ).rejects.toMatchObject({
      code: "ONBOARDING_REQUIRED",
      statusCode: 403,
    });

    await expect(
      requireSession(async () => makeSession({ status: "pending_verification" }))
    ).rejects.toMatchObject({
      code: "PENDING_VERIFICATION",
      statusCode: 403,
    });
  });

  it("allows onboarding and active students in requireOnboardingSession while blocking others", async () => {
    await expect(requireOnboardingSession(async () => null)).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
      statusCode: 401,
    });

    const onboardingStudent = makeSession({
      id: "user-student-new",
      role: "student",
      status: "onboarding",
      iubId: "2111471",
    });
    const resolved = await requireOnboardingSession(async () => onboardingStudent);
    expect(resolved.user.id).toBe("user-student-new");
    expect(resolved.user.status).toBe("onboarding");

    await expect(
      requireOnboardingSession(async () =>
        makeSession({ role: "faculty", status: "onboarding" })
      )
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
      statusCode: 403,
    });

    await expect(
      requireOnboardingSession(async () =>
        makeSession({ role: "student", status: "suspended" })
      )
    ).rejects.toMatchObject({
      code: "ACCOUNT_SUSPENDED",
      statusCode: 403,
    });
  });

  it("enforces role gates (Staff gets 403 on Faculty-only endpoints)", async () => {
    const staffSession = makeSession({
      id: "user-staff-nabila",
      email: "nabila.islam@iub.edu.bd",
      role: "staff",
      canProxyPost: true,
      canReviewDeptApps: true,
    });

    await expect(
      requireRole(["faculty"], async () => staffSession)
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
      statusCode: 403,
    });

    const facultySession = await requireRole(["faculty"], async () => makeSession());
    expect(facultySession.user.role).toBe("faculty");
  });

  it("enforces capability flags for proxy posting and department review", async () => {
    const studentWithoutCap = makeSession({
      id: "user-student-tahsin",
      role: "student",
      canProxyPost: false,
    });
    await expect(
      requireCapability("canProxyPost", async () => studentWithoutCap)
    ).rejects.toMatchObject({ statusCode: 403 });

    const taWithCap = makeSession({
      id: "user-student-ta",
      role: "student",
      canProxyPost: true,
    });
    const resolved = await requireCapability("canProxyPost", async () => taWithCap);
    expect(resolved.user.id).toBe("user-student-ta");
  });

  it("checks project membership in requireProjectMember", async () => {
    const outsider = makeSession({
      id: "user-student-mehedi",
      role: "student",
    });

    await expect(
      requireProjectMember(
        "chan-retinal-screening",
        async () => outsider,
        async () => [
          { projectId: "chan-retinal-screening", userId: "user-faculty-farhana", role: "supervisor" },
          { projectId: "chan-retinal-screening", userId: "user-student-tahsin", role: "student" },
        ]
      )
    ).rejects.toMatchObject({ statusCode: 403 });

    const memberCtx = await requireProjectMember(
      "chan-retinal-screening",
      async () =>
        makeSession({
          id: "user-student-tahsin",
          role: "student",
        }),
      async () => [
        { projectId: "chan-retinal-screening", userId: "user-faculty-farhana", role: "supervisor" },
        { projectId: "chan-retinal-screening", userId: "user-student-tahsin", role: "student" },
      ]
    );

    expect(memberCtx.member.role).toBe("student");
  });

  it("rejects self-approval when actor is listed as student or supervisor", () => {
    expect(() =>
      assertNoSelfApproval("user-student-tahsin", {
        studentIds: ["user-student-tahsin"],
      })
    ).toThrow(AuthGuardError);

    expect(() =>
      assertNoSelfApproval("user-faculty-farhana", {
        studentIds: ["user-student-tahsin"],
        supervisorIds: ["user-faculty-farhana"],
      })
    ).toThrow(AuthGuardError);

    expect(() =>
      assertNoSelfApproval("user-staff-nabila", {
        studentIds: ["user-student-tahsin"],
        supervisorIds: ["user-faculty-farhana"],
      })
    ).not.toThrow();
  });
});
