import { beforeEach, describe, expect, it } from "vitest";
import { DemoStoreRepository } from "@/lib/data/demo-store";
import { DEMO_ROLE_USER_IDS } from "@/lib/data/seed-fixtures";

describe("Ongoing student intake & staff proxy repository methods", () => {
  const sessionId = "test-ongoing-staff-session";
  let repo: DemoStoreRepository;

  beforeEach(async () => {
    repo = new DemoStoreRepository(sessionId);
    await repo.resetDemoData();
  });

  it("parses a 7-digit IUB ID, creates an invited user record, and opens an active ongoing channel", async () => {
    const channel = await repo.addOngoingStudent({
      actorId: DEMO_ROLE_USER_IDS.faculty,
      studentIdentifier: "2210999",
      studentName: "Nafisa Rahman",
      projectTitle: "Bangla Speech Emotion Recognition",
      type: "thesis",
      stage: "data_collection",
      startSemester: "Spring 2027",
      notes: "Working on dataset annotation.",
    });

    expect(channel.origin).toBe("ongoing_research");
    expect(channel.status).toBe("active");
    expect(channel.studentIubId).toBe("2210999");
    expect(channel.studentName).toBe("Nafisa Rahman");
    expect(channel.studentAccountStatus).toBe("invited");
    expect(channel.semester).toBe("Spring 2027");
    expect(channel.messages.length).toBeGreaterThanOrEqual(1);

    const emails = await repo.listDemoEmails();
    expect(emails[0]?.toEmail).toBe("2210999@iub.edu.bd");
    expect(emails[0]?.triggeredByEvent).toBe("ongoing_student.invited");

    const audits = await repo.listAuditEvents(5);
    expect(audits[0]?.action).toBe("ongoing_student.invited");
  });

  it("parses an @iub.edu.bd email for an existing active student and binds to their active account", async () => {
    const channel = await repo.addOngoingStudent({
      actorId: DEMO_ROLE_USER_IDS.faculty,
      studentIdentifier: "2111471@iub.edu.bd",
      projectTitle: "Edge Quantization for Retinal Screening",
      type: "research_assistant",
      stage: "implementation",
      startSemester: "Spring 2027",
    });

    expect(channel.studentId).toBe(DEMO_ROLE_USER_IDS.student);
    expect(channel.studentName).toBe("DEMO STUDENT");
    expect(channel.studentIubId).toBe("2111471");
    expect(channel.studentAccountStatus).toBe("active");
    expect(channel.origin).toBe("ongoing_research");
  });

  it("auto-binds an invited student record and their channels on first @iub.edu.bd sign-in", async () => {
    await repo.addOngoingStudent({
      actorId: DEMO_ROLE_USER_IDS.faculty,
      studentIdentifier: "2310456",
      projectTitle: "Autonomous Rover Obstacle Avoidance",
      type: "senior_project",
      stage: "just_starting",
      startSemester: "Spring 2027",
    });

    const boundUser = await repo.bindInvitedUserOnSignIn(
      "2310456@iub.edu.bd",
      "Tariqul Islam"
    );

    expect(boundUser.status).toBe("active");
    expect(boundUser.name).toBe("Tariqul Islam");
    expect(boundUser.email).toBe("2310456@iub.edu.bd");

    const channels = await repo.listChannels({
      userId: boundUser.id,
      role: "student",
    });
    expect(channels).toHaveLength(1);
    expect(channels[0]?.studentAccountStatus).toBe("active");
    expect(channels[0]?.studentName).toBe("Tariqul Islam");
  });

  it("rejects invalid email domains or malformed IDs with polite userMessage copy", async () => {
    await expect(
      repo.addOngoingStudent({
        actorId: DEMO_ROLE_USER_IDS.faculty,
        studentIdentifier: "student@gmail.com",
        projectTitle: "Invalid Domain Project",
        type: "thesis",
        stage: "just_starting",
        startSemester: "Spring 2027",
      })
    ).rejects.toMatchObject({
      userMessage: {
        title: expect.any(String),
        action: expect.stringContaining("@iub.edu.bd"),
      },
    });

    await expect(
      repo.addOngoingStudent({
        actorId: DEMO_ROLE_USER_IDS.faculty,
        studentIdentifier: "12345",
        projectTitle: "Short ID Project",
        type: "thesis",
        stage: "just_starting",
        startSemester: "Spring 2027",
      })
    ).rejects.toMatchObject({
      userMessage: {
        title: expect.any(String),
        action: expect.stringContaining("7-digit IUB ID"),
      },
    });
  });

  it("blocks duplicate active ongoing student entries for the same student and project title", async () => {
    await repo.addOngoingStudent({
      actorId: DEMO_ROLE_USER_IDS.faculty,
      studentIdentifier: "2210888",
      studentName: "Sadia Afrin",
      projectTitle: "Graph Neural Networks for Traffic",
      type: "thesis",
      stage: "literature_review",
      startSemester: "Spring 2027",
    });

    await expect(
      repo.addOngoingStudent({
        actorId: DEMO_ROLE_USER_IDS.faculty,
        studentIdentifier: "2210888@iub.edu.bd",
        projectTitle: "Graph Neural Networks for Traffic",
        type: "thesis",
        stage: "literature_review",
        startSemester: "Spring 2027",
      })
    ).rejects.toMatchObject({
      userMessage: {
        title: expect.stringContaining("already"),
      },
    });
  });

  it("rejects non-faculty callers for addOngoingStudent", async () => {
    await expect(
      repo.addOngoingStudent({
        actorId: DEMO_ROLE_USER_IDS.staff,
        studentIdentifier: "2210999",
        projectTitle: "Unauthorized Intake",
        type: "thesis",
        stage: "just_starting",
        startSemester: "Spring 2027",
      })
    ).rejects.toThrow();
  });

  it("records postedByStaffId, proxy metadata, audit event, and Demo Mail on staff proxy posting", async () => {
    const posting = await repo.createPosting({
      actorId: DEMO_ROLE_USER_IDS.staff,
      facultyId: "user-faculty-khalid",
      postedByStaffId: DEMO_ROLE_USER_IDS.staff,
      proxyChannel: "in_person",
      proxyReference: "Office request on Dec 10",
      emailFacultyCopy: true,
      title: "Explainable Malware Classification",
      type: "research_assistant",
      stage: "just_starting",
      description:
        "Investigate interpretable feature attribution for Android malware static analysis.",
      responsibilities: ["Train baseline models", "Document SHAP findings"],
      openings: 2,
      hoursPerWeek: 10,
      duration: "6 months",
      fundingType: "unpaid_credit",
      authorshipPlan: "Co-author on conference paper",
      requiredCourses: ["CSE 303"],
      requiredSkillIds: ["skill-python"],
      preferredSkillIds: [],
      applyBy: "2027-02-15",
      status: "open",
    });

    expect(posting.postedByStaffId).toBe(DEMO_ROLE_USER_IDS.staff);
    expect(posting.proxyChannel).toBe("in_person");
    expect(posting.proxyReference).toBe("Office request on Dec 10");

    const audits = await repo.listAuditEvents(5);
    expect(audits[0]?.action).toBe("proxy_posting.created");

    const emails = await repo.listDemoEmails();
    expect(emails[0]?.triggeredByEvent).toBe("proxy_posting.created");
    expect(emails[0]?.toEmail).toBe("demo.professor4@iub.edu.bd");
  });

  it("logs faculty reminder via markFacultyNotifiedByStaff without changing application status", async () => {
    const apps = await repo.listApplications();
    const pending = apps.find((a) => a.status === "submitted");
    expect(pending).toBeDefined();

    const updated = await repo.markFacultyNotifiedByStaff(
      pending!.id,
      DEMO_ROLE_USER_IDS.staff
    );

    expect(updated.status).toBe("submitted");
    expect(updated.facultyNotifiedByStaffAt).toBeTruthy();

    const audits = await repo.listAuditEvents(5);
    expect(audits[0]?.action).toBe("staff.faculty_reminded");
  });
});
