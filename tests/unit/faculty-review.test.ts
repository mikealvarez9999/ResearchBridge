import { describe, expect, it } from "vitest";
import { buildFacultyApplicantRows } from "@/lib/applications/faculty-view";
import { createDemoStoreRepository, getDemoSnapshotSync } from "@/lib/data/demo-store";
import { DEMO_ROLE_USER_IDS } from "@/lib/data/seed-fixtures";
import { mapUserError } from "@/lib/errors/user-messages";
import {
  buildFacultyProposalRows,
  extractFreeDaysFromAvailability,
} from "@/lib/proposals/faculty-view";

const FARHANA = DEMO_ROLE_USER_IDS.faculty;
const NUSRAT = "user-faculty-nusrat";

async function expectRuleError(promise: Promise<unknown>, pattern: RegExp) {
  const err = await promise.then(
    () => null,
    (e: unknown) => e
  );
  expect(err).toBeInstanceOf(Error);
  expect((err as Error).message).toMatch(pattern);
  return err;
}

describe("Faculty applicant review (Task 3.2)", () => {
  it("shortlists an owned application and rejects other faculty", async () => {
    const repo = createDemoStoreRepository("fr-shortlist");
    const done = await repo.shortlistApplication("app-raisa-triage", FARHANA);
    expect(done.status).toBe("shortlisted");
    const notes = await repo.listNotifications("user-student-raisa");
    expect(notes.some((n) => /shortlisted/i.test(n.title))).toBe(true);

    await expectRuleError(
      repo.shortlistApplication("app-mehedi-retinal", NUSRAT),
      /FORBIDDEN/
    );
  });

  it("rejects standard acceptance when tier is not eligible", async () => {
    const repo = createDemoStoreRepository("fr-standard-blocked");
    const err = await expectRuleError(
      repo.acceptApplication("app-mehedi-retinal", FARHANA, {
        enrolmentType: "standard",
      }),
      /Exceptional Enrolment/
    );
    expect(mapUserError(err).title).toMatch(/Exceptional Enrolment/);
    const apps = await repo.listApplications({ facultyId: FARHANA });
    expect(apps.find((a) => a.id === "app-mehedi-retinal")?.status).toBe(
      "submitted"
    );
  });

  it("requires a non-empty rationale for exceptional enrolment", async () => {
    const repo = createDemoStoreRepository("fr-exc-reason");
    await expectRuleError(
      repo.acceptApplication("app-mehedi-retinal", FARHANA, {
        enrolmentType: "exceptional",
        exceptionalReason: "   ",
      }),
      /rationale/i
    );
  });

  it("accepts exceptionally: creates channel, notification, audit event, demo mail, fills seat", async () => {
    const repo = createDemoStoreRepository("fr-exc-ok");
    const beforeMail = (await repo.listDemoEmails()).length;
    const beforeAudit = (await repo.listAuditEvents(100)).length;
    const accepted = await repo.acceptApplication("app-mehedi-retinal", FARHANA, {
      enrolmentType: "exceptional",
      exceptionalReason: "Strong prior embedded imaging coursework and lab work.",
    });
    expect(accepted.status).toBe("accepted");
    expect(accepted.enrolmentType).toBe("exceptional");
    expect(accepted.channelId).toBeTruthy();

    const channels = await repo.listChannels({
      userId: FARHANA,
      role: "faculty",
    });
    const channel = channels.find((c) => c.id === accepted.channelId);
    expect(channel?.origin).toBe("exceptional_enrolment");
    expect(channel?.exceptionalReason).toMatch(/embedded imaging/);

    const studentNotes = await repo.listNotifications(accepted.studentId);
    expect(studentNotes.some((n) => /accepted/i.test(n.title))).toBe(true);
    expect((await repo.listDemoEmails()).length).toBe(beforeMail + 1);
    expect((await repo.listAuditEvents(100)).length).toBe(beforeAudit + 1);

    const posting = await repo.getPostingById(accepted.postingId);
    expect(posting?.filledCount).toBe(2);
    expect(posting?.status).toBe("filled");
  });

  it("standard acceptance of an eligible applicant opens an accepted_application channel", async () => {
    const repo = createDemoStoreRepository("fr-standard-ok");
    const posting = await repo.createPosting({
      actorId: FARHANA,
      facultyId: FARHANA,
      title: "Open Lab Assistant",
      type: "volunteer",
      stage: "just_starting",
      description: "Help organise lab equipment and notes for the group.",
      responsibilities: ["Organise notes"],
      openings: 2,
      hoursPerWeek: 5,
      duration: "1 semester",
      fundingType: "volunteer",
      authorshipPlan: "Acknowledged in publications",
      requiredCourses: [],
      requiredSkillIds: [],
      preferredSkillIds: [],
      applyBy: "2027-01-30",
      status: "open",
    });
    const submitted = await repo.submitApplication({
      postingId: posting.id,
      studentId: "user-student-raisa",
      motivation: "I enjoy supporting research groups and lab operations.",
      relevantExperience: "Helped run a university club workshop series.",
      hoursPerWeek: 8,
    });
    const accepted = await repo.acceptApplication(submitted.id, FARHANA, {
      enrolmentType: "standard",
    });
    const channels = await repo.listChannels({ userId: FARHANA, role: "faculty" });
    expect(channels.find((c) => c.id === accepted.channelId)?.origin).toBe(
      "accepted_application"
    );
  });

  it("blocks acceptance beyond capacity unless override is confirmed", async () => {
    const repo = createDemoStoreRepository("fr-capacity");
    const second = await repo.submitApplication({
      postingId: "post-retinal-screening",
      studentId: "user-student-raisa",
      motivation: "I want to contribute to retinal screening research.",
      relevantExperience: "Completed an imaging coursework project.",
      hoursPerWeek: 8,
    });
    await repo.acceptApplication("app-mehedi-retinal", FARHANA, {
      enrolmentType: "exceptional",
      exceptionalReason: "Documented lab experience with fundus imaging.",
    });
    const err = await expectRuleError(
      repo.acceptApplication(second.id, FARHANA, {
        enrolmentType: "exceptional",
        exceptionalReason: "Strong clinical imaging project portfolio.",
      }),
      /openings/i
    );
    expect(mapUserError(err).title).toMatch(/openings/i);

    const over = await repo.acceptApplication(second.id, FARHANA, {
      enrolmentType: "exceptional",
      exceptionalReason: "Strong clinical imaging project portfolio.",
      allowOverCapacity: true,
    });
    expect(over.status).toBe("accepted");
  });

  it("declines with optional reason and enforces ownership", async () => {
    const repo = createDemoStoreRepository("fr-decline");
    await expectRuleError(
      repo.declineApplication("app-raisa-triage", NUSRAT, "n/a"),
      /FORBIDDEN/
    );
    const done = await repo.declineApplication("app-raisa-triage", FARHANA);
    expect(done.status).toBe("declined");
    await expectRuleError(
      repo.declineApplication("app-raisa-triage", FARHANA),
      /already/i
    );
  });

  it("blocks self-approval when the actor is the student", async () => {
    const repo = createDemoStoreRepository("fr-self");
    await expectRuleError(
      repo.shortlistApplication("app-raisa-triage", "user-student-raisa"),
      /own application|FORBIDDEN/i
    );
  });
});

describe("Faculty proposal scheduling (Task 3.2)", () => {
  const slot = {
    date: "2026-12-20",
    time: "11:30",
    durationMinutes: 30,
    meetingType: "online" as const,
    locationOrUrl: "https://meet.google.com/abc-defg-hij",
    message: "Looking forward to discussing the capture prompts.",
  };

  it("only lists proposals addressed to the faculty (scoping)", async () => {
    const repo = createDemoStoreRepository("fp-scope");
    const mine = await repo.listProposals({ facultyId: FARHANA });
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((p) => p.facultyId === FARHANA)).toBe(true);
  });

  it("schedules a meeting, notifies student, and rejects other faculty and bad urls", async () => {
    const repo = createDemoStoreRepository("fp-schedule");
    await expectRuleError(
      repo.scheduleProposalMeeting("prop-raisa-ultrasound", NUSRAT, slot),
      /FORBIDDEN/
    );
    await expectRuleError(
      repo.scheduleProposalMeeting("prop-raisa-ultrasound", FARHANA, {
        ...slot,
        locationOrUrl: "http://insecure.example.com",
      }),
      /https/i
    );
    const scheduled = await repo.scheduleProposalMeeting(
      "prop-raisa-ultrasound",
      FARHANA,
      slot
    );
    expect(scheduled.status).toBe("appointment_offered");
    expect(scheduled.appointment?.meetingType).toBe("online");
    const notes = await repo.listNotifications("user-student-raisa");
    expect(notes.some((n) => /meeting/i.test(n.title))).toBe(true);
  });

  it("accepts only after the meeting stage, opening an accepted_proposal channel", async () => {
    const repo = createDemoStoreRepository("fp-accept");
    await expectRuleError(
      repo.acceptProposal("prop-raisa-ultrasound", FARHANA),
      /meeting/i
    );
    await repo.scheduleProposalMeeting("prop-raisa-ultrasound", FARHANA, slot);
    await repo.confirmProposalAppointment("prop-raisa-ultrasound");
    await expectRuleError(
      repo.acceptProposal("prop-raisa-ultrasound", NUSRAT),
      /FORBIDDEN/
    );
    const accepted = await repo.acceptProposal("prop-raisa-ultrasound", FARHANA);
    expect(accepted.status).toBe("accepted");
    const channels = await repo.listChannels({ userId: FARHANA, role: "faculty" });
    expect(channels.find((c) => c.id === accepted.channelId)?.origin).toBe(
      "accepted_proposal"
    );
  });

  it("declines a proposal with a reason and scoped to the target faculty", async () => {
    const repo = createDemoStoreRepository("fp-decline");
    await expectRuleError(
      repo.declineProposal("prop-raisa-ultrasound", NUSRAT, "no"),
      /FORBIDDEN/
    );
    const declined = await repo.declineProposal(
      "prop-raisa-ultrasound",
      FARHANA,
      "Outside my current supervision capacity."
    );
    expect(declined.status).toBe("declined");
    expect(declined.facultyMessage).toMatch(/capacity/);
  });

  it("marks an application viewed once and scopes applicant & proposal view builders", async () => {
    const repo = createDemoStoreRepository("fr-view-scoping");
    const viewed = await repo.markApplicationViewed("app-mehedi-retinal", FARHANA);
    expect(viewed.firstViewedByFacultyAt).toBeTruthy();
    expect(viewed.status).toBe("under_review");

    await expectRuleError(
      repo.markApplicationViewed("app-mehedi-retinal", NUSRAT),
      /FORBIDDEN/
    );

    const snapshot = getDemoSnapshotSync("fr-view-scoping");
    const applicantRows = buildFacultyApplicantRows(snapshot, FARHANA);
    expect(applicantRows.length).toBeGreaterThan(0);
    expect(applicantRows.every((r) => r.application.facultyId === FARHANA)).toBe(true);
    for (let i = 1; i < applicantRows.length; i += 1) {
      expect(applicantRows[i - 1]!.eligibility.score).toBeGreaterThanOrEqual(
        applicantRows[i]!.eligibility.score
      );
    }

    const farhanaProposals = buildFacultyProposalRows(snapshot, FARHANA);
    const nusratProposals = buildFacultyProposalRows(snapshot, NUSRAT);
    expect(farhanaProposals.every((p) => p.facultyId === FARHANA)).toBe(true);
    expect(nusratProposals.every((p) => p.facultyId === NUSRAT)).toBe(true);
    expect(
      farhanaProposals.some((fp) => nusratProposals.some((np) => np.id === fp.id))
    ).toBe(false);

    const days = extractFreeDaysFromAvailability("Sun & Tue 2:00 PM to 4:30 PM, Thu morning");
    expect(days.filter((d) => d.isFree).map((d) => d.code)).toEqual([
      "Sun",
      "Tue",
      "Thu",
    ]);
  });
});
