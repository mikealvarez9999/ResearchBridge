import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import {
  DEMO_SESSION_COOKIE_NAME,
  createIsolatedDemoSessionId,
  getDemoSessionCookieOptions,
  resolveDemoSessionFromRequest,
} from "@/lib/demo/session";
import { POST as switchRoleHandler } from "@/app/api/demo/switch-role/route";
import { POST as resetDemoHandler } from "@/app/api/demo/reset/route";
import { GET as listDemoEmailsHandler } from "@/app/api/demo/emails/route";
import { createDemoStoreRepository } from "@/lib/data/demo-store";

describe("Isolated Demo Session middleware and API handlers", () => {
  it("assigns distinct HttpOnly demoSessionId cookies to concurrent un-cookied visitors", () => {
    const idA = createIsolatedDemoSessionId();
    const idB = createIsolatedDemoSessionId();
    expect(idA).not.toBe(idB);

    const cookieOpts = getDemoSessionCookieOptions();
    expect(cookieOpts.httpOnly).toBe(true);
    expect(cookieOpts.sameSite).toBe("lax");
    expect(cookieOpts.path).toBe("/");

    const reqA = new NextRequest("http://localhost:3000/api/demo/emails");
    const reqB = new NextRequest("http://localhost:3000/api/demo/emails");
    const resA = resolveDemoSessionFromRequest(reqA);
    const resB = resolveDemoSessionFromRequest(reqB);
    expect(resA.isNew).toBe(true);
    expect(resB.isNew).toBe(true);
    expect(resA.demoSessionId).not.toBe(resB.demoSessionId);
  });

  it("isolates role switching, emails, and reset across distinct demoSessionId cookies", async () => {
    const sessionA = createIsolatedDemoSessionId();
    const sessionB = createIsolatedDemoSessionId();

    // Switch role in Session A to faculty; Session B remains student
    const switchReqA = new NextRequest("http://localhost:3000/api/demo/switch-role", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: `${DEMO_SESSION_COOKIE_NAME}=${sessionA}`,
      },
      body: JSON.stringify({ role: "faculty" }),
    });
    const switchResA = await switchRoleHandler(switchReqA);
    expect(switchResA.status).toBe(200);
    const switchBodyA = (await switchResA.json()) as {
      activeUser: { role: string };
      demoSessionId: string;
    };
    expect(switchBodyA.demoSessionId).toBe(sessionA);
    expect(switchBodyA.activeUser.role).toBe("faculty");

    const repoB = createDemoStoreRepository(sessionB);
    expect((await repoB.getActiveUser()).role).toBe("student");

    // Mutate Session A via reminder email, then check Session B does not see it
    const repoA = createDemoStoreRepository(sessionA);
    await repoA.markFacultyNotifiedByStaff("app-waiting-mehedi", "user-staff-nabila");

    const emailsReqA = new NextRequest("http://localhost:3000/api/demo/emails", {
      headers: { cookie: `${DEMO_SESSION_COOKIE_NAME}=${sessionA}` },
    });
    const emailsReqB = new NextRequest("http://localhost:3000/api/demo/emails", {
      headers: { cookie: `${DEMO_SESSION_COOKIE_NAME}=${sessionB}` },
    });

    const emailsBodyA = (await (await listDemoEmailsHandler(emailsReqA)).json()) as {
      emails: Array<{ triggeredByEvent: string }>;
    };
    const emailsBodyB = (await (await listDemoEmailsHandler(emailsReqB)).json()) as {
      emails: Array<{ triggeredByEvent: string }>;
    };

    expect(
      emailsBodyA.emails.some((m) => m.triggeredByEvent === "staff.faculty_reminded")
    ).toBe(true);
    expect(
      emailsBodyB.emails.some((m) => m.triggeredByEvent === "staff.faculty_reminded")
    ).toBe(false);

    // Reset Session A and verify Session A clears its reminder email while Session B is untouched
    const resetReqA = new NextRequest("http://localhost:3000/api/demo/reset", {
      method: "POST",
      headers: { cookie: `${DEMO_SESSION_COOKIE_NAME}=${sessionA}` },
    });
    const resetResA = await resetDemoHandler(resetReqA);
    expect(resetResA.status).toBe(200);

    const emailsAfterResetA = (await (await listDemoEmailsHandler(emailsReqA)).json()) as {
      emails: Array<{ triggeredByEvent: string }>;
    };
    expect(
      emailsAfterResetA.emails.some((m) => m.triggeredByEvent === "staff.faculty_reminded")
    ).toBe(false);
  });
});
