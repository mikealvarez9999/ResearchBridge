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
});
