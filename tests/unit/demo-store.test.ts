import { describe, expect, it } from "vitest";
import { createDemoStoreRepository } from "@/lib/data/demo-store";

describe("DemoStoreRepository (isolated stateful IUB CSE demo store)", () => {
  it("loads deterministic IUB CSE seed fixtures and curated catalogs", async () => {
    const repo = createDemoStoreRepository("session-alpha");

    const [skills, courses, postings, faculty] = await Promise.all([
      repo.listSkills(),
      repo.listCourses(),
      repo.listPostings(),
      repo.listFaculty(),
    ]);

    expect(skills.length).toBeGreaterThanOrEqual(20);
    expect(skills.some((s) => s.aliases.includes("ML"))).toBe(true);
    expect(courses.some((c) => c.code === "CSE 317")).toBe(true);
    expect(postings.length).toBeGreaterThanOrEqual(4);
    expect(postings.some((p) => Boolean(p.circularPdf))).toBe(true);
    expect(faculty.some((f) => f.name.includes("Farhana Hossain"))).toBe(true);
  });

  it("switches active persona cleanly across student, faculty, and staff roles", async () => {
    const repo = createDemoStoreRepository("session-roles");

    const initial = await repo.getActiveUser();
    expect(initial.role).toBe("student");
    expect(initial.name).toBe("Tahsin Ahmed");

    const faculty = await repo.switchDemoRole("faculty");
    expect(faculty.role).toBe("faculty");
    expect(faculty.name).toBe("Dr. Farhana Hossain");

    const staff = await repo.switchDemoRole("staff");
    expect(staff.role).toBe("staff");
    expect(staff.name).toBe("Nabila Islam");

    const backToStudent = await repo.switchDemoRole("student");
    expect(backToStudent.role).toBe("student");
    expect(backToStudent.email).toBe("2111471@iub.edu.bd");
  });

  it("isolates state across distinct demo sessions and restores cleanly on reset", async () => {
    const sessionA = createDemoStoreRepository("session-a");
    const sessionB = createDemoStoreRepository("session-b");

    const facultyBefore = await sessionA.getFacultyProfile("user-faculty-farhana");
    expect(facultyBefore?.acceptingProposals).toBe(true);

    await sessionA.updateFacultyAvailability("user-faculty-farhana", {
      acceptingProposals: false,
    });

    const facultyAAfter = await sessionA.getFacultyProfile("user-faculty-farhana");
    const facultyBAfter = await sessionB.getFacultyProfile("user-faculty-farhana");
    expect(facultyAAfter?.acceptingProposals).toBe(false);
    expect(facultyBAfter?.acceptingProposals).toBe(true);

    const postings = await sessionA.listPostings();
    const firstId = postings[0]!.id;
    const savedAfterToggle = await sessionA.toggleSavedPosting("user-student-tahsin", firstId);
    expect(typeof savedAfterToggle).toBe("boolean");

    await sessionA.markFacultyNotifiedByStaff("app-waiting-mehedi", "user-staff-nabila");
    const demoEmailsAfterNudge = await sessionA.listDemoEmails();
    expect(
      demoEmailsAfterNudge.some((mail) => mail.triggeredByEvent === "staff.faculty_reminded")
    ).toBe(true);

    await sessionA.resetDemoData();

    const facultyReset = await sessionA.getFacultyProfile("user-faculty-farhana");
    expect(facultyReset?.acceptingProposals).toBe(true);
    const emailsAfterReset = await sessionA.listDemoEmails();
    expect(
      emailsAfterReset.some((mail) => mail.triggeredByEvent === "staff.faculty_reminded")
    ).toBe(false);

    const confirmed = await sessionA.confirmProposalAppointment("prop-tahsin-bangla-ocr");
    expect(confirmed.status).toBe("appointment_confirmed");
    expect(confirmed.appointment?.status).toBe("confirmed");
  });

  it("persists extended student profile links and notification preference", async () => {
    const repo = createDemoStoreRepository("session-profile-patch");
    const updated = await repo.updateStudentOnboarding("user-student-tahsin", {
      semesterNumber: 10,
      cgpa: 3.81,
      hoursPerWeek: 14,
      skillIds: ["skill-python", "skill-pytorch"],
      completedCourses: ["CSE 203", "CSE 317"],
      researchInterests: ["Bangla NLP"],
      bio: "Updated research bio",
      githubUrl: "https://github.com/tahsin-updated",
      linkedinUrl: "https://linkedin.com/in/tahsin-updated",
      cvUrl: "https://drive.google.com/file/d/updated-cv/view",
      emailNotificationsEnabled: false,
    });

    expect(updated.githubUrl).toBe("https://github.com/tahsin-updated");
    expect(updated.linkedinUrl).toBe("https://linkedin.com/in/tahsin-updated");
    expect(updated.cvUrl).toBe("https://drive.google.com/file/d/updated-cv/view");
    expect(updated.emailNotificationsEnabled).toBe(false);

    const fetched = await repo.getStudentProfile("user-student-tahsin");
    expect(fetched?.githubUrl).toBe("https://github.com/tahsin-updated");
    expect(fetched?.emailNotificationsEnabled).toBe(false);
  });

  it("submits an application, evaluates eligibility, logs audit/notification/email, and blocks duplicates", async () => {
    const repo = createDemoStoreRepository("session-submit-app");

    const created = await repo.submitApplication({
      postingId: "post-bangla-factcheck",
      studentId: "user-student-tahsin",
      motivation: "I have built Bangla NLP retrieval pipelines and want to evaluate claim verification.",
      relevantExperience: "Implemented BM25 and dense passage retrieval in CSE 425.",
      portfolioUrl: "https://github.com/tahsin-iub/bangla-rag",
      hoursPerWeek: 12,
    });

    expect(created.status).toBe("submitted");
    expect(created.postingId).toBe("post-bangla-factcheck");
    expect(created.studentId).toBe("user-student-tahsin");
    expect(created.eligibilityTier).toBeDefined();
    expect(created.eligibilityScore).toBeGreaterThanOrEqual(0);
    expect(created.waitingDays).toBe(0);

    const apps = await repo.listApplications({ studentId: "user-student-tahsin" });
    expect(apps.some((a) => a.id === created.id)).toBe(true);

    const auditEvents = await repo.listAuditEvents(5);
    expect(
      auditEvents.some(
        (ev) => ev.action === "application.submitted" && ev.targetId === created.id
      )
    ).toBe(true);

    const notifications = await repo.listNotifications("user-faculty-nusrat");
    expect(
      notifications.some(
        (n) => n.category === "applications" && n.body.includes("Tahsin Ahmed")
      )
    ).toBe(true);

    const emails = await repo.listDemoEmails();
    expect(
      emails.some(
        (m) =>
          m.triggeredByEvent === "application.submitted" &&
          m.toEmail === "nusrat.jahan@iub.edu.bd"
      )
    ).toBe(true);

    // Duplicate active application for same student + posting should be blocked
    await expect(
      repo.submitApplication({
        postingId: "post-bangla-factcheck",
        studentId: "user-student-tahsin",
        motivation: "Trying to submit a second active application for the same posting.",
        relevantExperience: "Same relevant experience text for duplicate check.",
        hoursPerWeek: 10,
      })
    ).rejects.toThrow(/duplicate/i);
  });

  it("withdraws a pending application with ownership and status guards and logs an audit event", async () => {
    const repo = createDemoStoreRepository("session-withdraw-app");

    const created = await repo.submitApplication({
      postingId: "post-campus-air-iot",
      studentId: "user-student-tahsin",
      motivation: "Interested in embedded telemetry and solar node calibration on campus.",
      relevantExperience: "Built MQTT sensor dashboards in CSE 309.",
      hoursPerWeek: 10,
    });

    // Wrong student cannot withdraw
    await expect(
      repo.withdrawApplication(created.id, "user-student-raisa")
    ).rejects.toThrow(/forbidden/i);

    // Accepted application cannot be withdrawn
    await expect(
      repo.withdrawApplication("app-tahsin-retinal", "user-student-tahsin")
    ).rejects.toThrow(/pending/i);

    const withdrawn = await repo.withdrawApplication(created.id, "user-student-tahsin");
    expect(withdrawn.status).toBe("withdrawn");
    expect(withdrawn.decidedAt).toBeDefined();

    const auditEvents = await repo.listAuditEvents(5);
    expect(
      auditEvents.some(
        (ev) => ev.action === "application.withdrawn" && ev.targetId === created.id
      )
    ).toBe(true);

    // Withdrawn application no longer blocks re-applying to the same posting
    const reapplied = await repo.submitApplication({
      postingId: "post-campus-air-iot",
      studentId: "user-student-tahsin",
      motivation: "Re-applying after updating my availability for the sensor mesh project.",
      relevantExperience: "Built MQTT sensor dashboards and ESP32 prototypes.",
      hoursPerWeek: 12,
    });
    expect(reapplied.status).toBe("submitted");
  });

  it("creates draft and published postings, enforces faculty ownership on update/close, and surfaces published postings in open browse", async () => {
    const repo = createDemoStoreRepository("session-faculty-postings");
    const deadline = new Date(Date.now() + 21 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    const draftPosting = await repo.createPosting({
      actorId: "user-faculty-farhana",
      facultyId: "user-faculty-farhana",
      title: "Bangla Clinical Speech Triage Prototype",
      type: "research_assistant",
      stage: "just_starting",
      description:
        "Explore noise-robust Bangla speech keyword spotting for community clinic intake tablets.",
      responsibilities: [
        "Collect noise-augmented Bangla keyword samples.",
        "Benchmark lightweight Conformer models in PyTorch.",
      ],
      openings: 2,
      hoursPerWeek: 10,
      duration: "6 months",
      fundingType: "paid",
      authorshipPlan: "Co-authorship based on experimental contribution",
      requiredCourses: ["CSE 425"],
      minCgpa: 3.3,
      requiredSkillIds: ["skill-python", "skill-pytorch"],
      preferredSkillIds: ["skill-nlp"],
      applyBy: deadline,
      referenceUrl: "https://cse.iub.edu.bd/labs/clinical-ai",
      circularPdf: {
        path: "demo/circulars/clinical-speech.pdf",
        name: "clinical-speech.pdf",
        sizeBytes: 184320,
        uploadedAt: "2026-12-11T03:00:00Z",
      },
      status: "draft",
    });

    expect(draftPosting.status).toBe("draft");
    expect(draftPosting.circularPdf?.name).toBe("clinical-speech.pdf");
    expect(draftPosting.referenceUrl).toBe("https://cse.iub.edu.bd/labs/clinical-ai");

    // Draft should not appear in student open browse yet
    const openWhileDraft = await repo.listPostings({ status: "open" });
    expect(openWhileDraft.some((p) => p.id === draftPosting.id)).toBe(false);

    // Different faculty cannot edit or close someone else's posting
    await expect(
      repo.updatePosting(draftPosting.id, {
        actorId: "user-faculty-nusrat",
        title: "Unauthorized Hijack Attempt",
      })
    ).rejects.toThrow(/FORBIDDEN/);

    await expect(
      repo.closePosting(draftPosting.id, "user-faculty-nusrat")
    ).rejects.toThrow(/FORBIDDEN/);

    // Owner publishes the draft -> status becomes open and appears in student browse
    const published = await repo.updatePosting(draftPosting.id, {
      actorId: "user-faculty-farhana",
      status: "open",
      openings: 3,
    });
    expect(published.status).toBe("open");
    expect(published.openings).toBe(3);

    const openAfterPublish = await repo.listPostings({ status: "open" });
    expect(openAfterPublish.some((p) => p.id === draftPosting.id)).toBe(true);

    // Owner closes posting -> removed from open browse and audit event recorded
    const closed = await repo.closePosting(draftPosting.id, "user-faculty-farhana");
    expect(closed.status).toBe("closed");

    const openAfterClose = await repo.listPostings({ status: "open" });
    expect(openAfterClose.some((p) => p.id === draftPosting.id)).toBe(false);

    const auditEvents = await repo.listAuditEvents(10);
    expect(
      auditEvents.some(
        (ev) => ev.action === "posting.closed" && ev.targetId === draftPosting.id
      )
    ).toBe(true);
  });
});
