// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockResendSend = vi.hoisted(() => vi.fn());

vi.mock("resend", () => ({
  Resend: class MockResend {
    emails = {
      send: mockResendSend,
    };
  },
}));

import {
  buildTransactionalEmailContent,
  sendTransactionalEmail,
} from "@/lib/email/resend";
import { acceptApplicationInTransaction } from "@/lib/data/drizzle-repository";
import { SelfApprovalError } from "@/lib/auth/guards";
import { getRepository } from "@/lib/data";
import type { AppDatabase } from "@/db";

function makeMockTx(options: {
  application: Record<string, unknown>;
  posting: Record<string, unknown>;
  student: Record<string, unknown>;
  faculty: Record<string, unknown>;
  existingProject?: Record<string, unknown> | null;
}) {
  let usedForUpdate = false;
  let updatedPostingValues: Record<string, unknown> | null = null;
  let updatedAppValues: Record<string, unknown> | null = null;
  const insertedRecords: Array<{ values: unknown }> = [];

  // Sequence of select() queries inside acceptApplicationInTransaction:
  // 1. application lookup
  // 2. posting lookup WITH .for("update")
  // 3. student user lookup
  // 4. faculty user lookup
  // 5. existing project lookup (when workspaceMode === shared_per_posting)
  let selectCall = 0;

  const tx = {
    select: () => ({
      from: () => ({
        where: () => {
          selectCall += 1;
          const idx = selectCall;
          const rows =
            idx === 1
              ? [options.application]
              : idx === 2
              ? [options.posting]
              : idx === 3
              ? [options.student]
              : idx === 4
              ? [options.faculty]
              : options.existingProject
              ? [options.existingProject]
              : [];

          const limitChain = {
            limit: async () => rows,
            for: () => {
              usedForUpdate = true;
              return {
                limit: async () => rows,
              };
            },
          };
          return limitChain;
        },
      }),
    }),
    update: () => ({
      set: (values: Record<string, unknown>) => ({
        where: async () => {
          if ("filledCount" in values || "status" in values && "openings" in options.posting && !("decidedAt" in values)) {
            updatedPostingValues = values;
          }
          if ("decidedAt" in values || "enrolmentType" in values) {
            updatedAppValues = values;
          }
          return [];
        },
      }),
    }),
    insert: () => ({
      values: async (values: unknown) => {
        insertedRecords.push({ values });
        return [];
      },
    }),
  };

  return {
    tx: tx as unknown as AppDatabase,
    getState: () => ({
      usedForUpdate,
      updatedPostingValues,
      updatedAppValues,
      insertedRecords,
    }),
  };
}

describe("Task 4.4: Atomic SELECT ... FOR UPDATE accept, Exceptional Enrolment & Resend isolation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.APP_ENV = "development";
    process.env.DEMO_MODE = "true";
    process.env.RESEND_API_KEY = "re_test_key";
  });

  it("acquires SELECT ... FOR UPDATE lock on posting and transitions status to filled on last slot", async () => {
    const mock = makeMockTx({
      application: {
        id: "app-1",
        demoSessionId: "demo-1",
        postingId: "post-1",
        studentId: "user-student-tahsin",
        status: "submitted",
        eligibilityTier: "eligible",
        eligibilityScore: 95,
      },
      posting: {
        id: "post-1",
        demoSessionId: "demo-1",
        facultyId: "user-faculty-farhana",
        title: "Retinal Screening",
        type: "research_assistant",
        semester: "Spring 2027",
        stage: "data_collection",
        openings: 1,
        filledCount: 0,
        status: "open",
        workspaceMode: "shared_per_posting",
      },
      student: {
        id: "user-student-tahsin",
        email: "2111471@iub.edu.bd",
        name: "Tahsin Ahmed",
        iubId: "2111471",
        status: "active",
      },
      faculty: {
        id: "user-faculty-farhana",
        email: "farhana.hossain@iub.edu.bd",
        name: "Dr. Farhana Hossain",
      },
    });

    const result = await acceptApplicationInTransaction(mock.tx, {
      applicationId: "app-1",
      actorId: "user-faculty-farhana",
      demoSessionId: "demo-1",
      options: { enrolmentType: "standard" },
    });

    const state = mock.getState();
    expect(state.usedForUpdate).toBe(true);
    expect(state.updatedPostingValues).toMatchObject({
      filledCount: 1,
      status: "filled",
    });
    expect(result.status).toBe("accepted");
    expect(result.channelId).toBeTruthy();
  });

  it("rejects concurrent accept on a full posting unless allowOverCapacity is true", async () => {
    const mock = makeMockTx({
      application: {
        id: "app-2",
        demoSessionId: "demo-1",
        postingId: "post-1",
        studentId: "user-student-raisa",
        status: "submitted",
        eligibilityTier: "eligible",
      },
      posting: {
        id: "post-1",
        demoSessionId: "demo-1",
        facultyId: "user-faculty-farhana",
        title: "Retinal Screening",
        type: "research_assistant",
        semester: "Spring 2027",
        stage: "data_collection",
        openings: 1,
        filledCount: 1,
        status: "filled",
        workspaceMode: "shared_per_posting",
      },
      student: {
        id: "user-student-raisa",
        email: "2120843@iub.edu.bd",
        name: "Raisa Tabassum",
        iubId: "2120843",
        status: "active",
      },
      faculty: {
        id: "user-faculty-farhana",
        email: "farhana.hossain@iub.edu.bd",
        name: "Dr. Farhana Hossain",
      },
    });

    await expect(
      acceptApplicationInTransaction(mock.tx, {
        applicationId: "app-2",
        actorId: "user-faculty-farhana",
        demoSessionId: "demo-1",
        options: { enrolmentType: "standard" },
      })
    ).rejects.toThrow(/OVER_CAPACITY/i);
  });

  it("rejects standard accept for unmet criteria and requires non-empty exceptionalReason", async () => {
    const baseData = {
      application: {
        id: "app-unmet",
        demoSessionId: "demo-1",
        postingId: "post-1",
        studentId: "user-student-mehedi",
        status: "submitted",
        eligibilityTier: "unmet",
      },
      posting: {
        id: "post-1",
        demoSessionId: "demo-1",
        facultyId: "user-faculty-farhana",
        title: "Retinal Screening",
        type: "research_assistant",
        semester: "Spring 2027",
        stage: "data_collection",
        openings: 2,
        filledCount: 0,
        status: "open",
        workspaceMode: "shared_per_posting",
      },
      student: {
        id: "user-student-mehedi",
        email: "2210519@iub.edu.bd",
        name: "Mehedi Hasan",
        iubId: "2210519",
        status: "active",
      },
      faculty: {
        id: "user-faculty-farhana",
        email: "farhana.hossain@iub.edu.bd",
        name: "Dr. Farhana Hossain",
      },
    };

    await expect(
      acceptApplicationInTransaction(makeMockTx(baseData).tx, {
        applicationId: "app-unmet",
        actorId: "user-faculty-farhana",
        demoSessionId: "demo-1",
        options: { enrolmentType: "standard" },
      })
    ).rejects.toThrow(/EXCEPTIONAL_ENROLMENT_REQUIRED/i);

    await expect(
      acceptApplicationInTransaction(makeMockTx(baseData).tx, {
        applicationId: "app-unmet",
        actorId: "user-faculty-farhana",
        demoSessionId: "demo-1",
        options: { enrolmentType: "exceptional", exceptionalReason: "   " },
      })
    ).rejects.toThrow(/EXCEPTIONAL_REASON_REQUIRED/i);

    // Self-approval blocked too
    await expect(
      acceptApplicationInTransaction(makeMockTx(baseData).tx, {
        applicationId: "app-unmet",
        actorId: "user-student-mehedi",
        demoSessionId: "demo-1",
        options: {
          enrolmentType: "exceptional",
          exceptionalReason: "Strong hardware portfolio",
        },
      })
    ).rejects.toThrow(SelfApprovalError);
  });

  it("hard-blocks Resend in Demo Mode and writes HTML + plain-text + deep link into demo_emails", async () => {
    const content = buildTransactionalEmailContent({
      toName: "Tahsin Ahmed",
      subject: "Accepted: Retinal Screening",
      paragraphs: [
        "Dear Tahsin Ahmed,",
        "Dr. Farhana Hossain accepted your application.",
      ],
      deepLinkUrl: "/channels/chan-1",
      baseUrl: "http://localhost:3000",
    });

    expect(content.htmlBody).toContain("http://localhost:3000/channels/chan-1");
    expect(content.textBody).toContain("http://localhost:3000/channels/chan-1");
    expect(content.htmlBody).not.toContain("\u2014");

    const demoCalls: unknown[] = [];
    const demoResult = await sendTransactionalEmail(
      {
        toEmail: "2111471@iub.edu.bd",
        toName: "Tahsin Ahmed",
        subject: "Accepted: Retinal Screening",
        paragraphs: ["Dear Tahsin Ahmed,", "Welcome aboard."],
        deepLinkUrl: "/channels/chan-1",
        triggeredByEvent: "application.accepted",
        demoSessionId: "demo-1",
      },
      {
        writeDemoEmail: async (email) => {
          demoCalls.push(email);
        },
      }
    );

    expect(demoResult.deliveredVia).toBe("demo_mail");
    expect(demoCalls.length).toBe(1);
    expect(mockResendSend).not.toHaveBeenCalled();

    // Verify Pilot mode DOES call Resend
    process.env.APP_ENV = "pilot";
    process.env.DEMO_MODE = "false";
    mockResendSend.mockResolvedValueOnce({ data: { id: "re_msg_1" }, error: null });

    const pilotResult = await sendTransactionalEmail({
      toEmail: "2111471@iub.edu.bd",
      toName: "Tahsin Ahmed",
      subject: "Accepted: Retinal Screening",
      paragraphs: ["Dear Tahsin Ahmed,", "Welcome aboard."],
      deepLinkUrl: "/channels/chan-1",
      triggeredByEvent: "application.accepted",
      demoSessionId: null,
    });

    expect(pilotResult.deliveredVia).toBe("resend");
    expect(mockResendSend).toHaveBeenCalledTimes(1);
  });

  it("switches getRepository() cleanly between DemoStore and DrizzleRepository", async () => {
    delete process.env.DATABASE_URL;
    process.env.APP_ENV = "development";
    process.env.DEMO_MODE = "true";

    const localRepo = await getRepository("sess-local-check");
    expect(localRepo.getSessionId()).toBe("sess-local-check");

    process.env.APP_ENV = "pilot";
    process.env.DEMO_MODE = "false";
    await expect(getRepository()).rejects.toThrow(/DATABASE_URL is required/i);

    process.env.DATABASE_URL =
      "postgresql://postgres:pass@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres";
    const pilotRepo = await getRepository();
    expect(pilotRepo.getSessionId()).toBe("pilot");

    // Restore safe demo env defaults for subsequent tests
    delete process.env.DATABASE_URL;
    process.env.APP_ENV = "development";
    process.env.DEMO_MODE = "true";
  });
});
