import { describe, expect, it } from "vitest";
import {
  extractIubStudentId,
  isAllowedGoogleAccount,
  resolveUserLifecycleOnSignIn,
} from "@/lib/auth/onboarding";

describe("Google OAuth @iub.edu.bd gate and pre-invited ongoing student auto-bind", () => {
  it("enforces @iub.edu.bd hosted domain / allowlist checks", () => {
    expect(
      isAllowedGoogleAccount({
        email: "2210345@iub.edu.bd",
        emailVerified: true,
        hd: "iub.edu.bd",
      })
    ).toEqual({ allowed: true });

    expect(
      isAllowedGoogleAccount({
        email: "outsider@gmail.com",
        emailVerified: true,
        hd: "gmail.com",
      })
    ).toMatchObject({ allowed: false });

    expect(
      isAllowedGoogleAccount({
        email: "external.examiner@buet.ac.bd",
        emailVerified: true,
        allowedEmails: ["external.examiner@buet.ac.bd"],
      })
    ).toEqual({ allowed: true });

    expect(
      isAllowedGoogleAccount({
        email: "2210345@iub.edu.bd",
        emailVerified: false,
        hd: "iub.edu.bd",
      })
    ).toMatchObject({ allowed: false });
  });

  it("auto-extracts 7-digit IUB ID from student email", () => {
    expect(extractIubStudentId("2210345@iub.edu.bd")).toBe("2210345");
    expect(extractIubStudentId("farhana.hossain@iub.edu.bd")).toBeNull();
  });

  it("auto-binds pre-invited 2210345@iub.edu.bd ongoing student on first sign-in", () => {
    const result = resolveUserLifecycleOnSignIn({
      email: "2210345@iub.edu.bd",
      name: "Farhan Sadik",
      existingUser: {
        id: "user-student-farhan",
        email: "2210345@iub.edu.bd",
        name: "Student 2210345",
        primaryRole: "student",
        status: "invited",
        iubId: "2210345",
      },
    });

    expect(result.action).toBe("bind_invited");
    expect(result.nextStatus).toBe("active");
    expect(result.primaryRole).toBe("student");
    expect(result.iubId).toBe("2210345");
    expect(result.redirectPath).toBe("/student");
  });

  it("routes new 7-digit student accounts to /onboarding and pre-invited faculty to /faculty", () => {
    const newStudent = resolveUserLifecycleOnSignIn({
      email: "2310999@iub.edu.bd",
      name: "Ayesha Rahman",
      existingUser: null,
    });
    expect(newStudent.action).toBe("create_new");
    expect(newStudent.nextStatus).toBe("onboarding");
    expect(newStudent.iubId).toBe("2310999");
    expect(newStudent.redirectPath).toBe("/onboarding");

    const preInvitedFaculty = resolveUserLifecycleOnSignIn({
      email: "khalid.mahmud@iub.edu.bd",
      name: "Dr. Khalid Mahmud",
      existingUser: {
        id: "user-faculty-khalid",
        email: "khalid.mahmud@iub.edu.bd",
        name: "Dr. Khalid Mahmud",
        primaryRole: "faculty",
        status: "invited",
        iubId: null,
      },
    });
    expect(preInvitedFaculty.action).toBe("bind_invited");
    expect(preInvitedFaculty.nextStatus).toBe("active");
    expect(preInvitedFaculty.redirectPath).toBe("/faculty");

    const uninvitedStaffOrFaculty = resolveUserLifecycleOnSignIn({
      email: "new.lecturer@iub.edu.bd",
      name: "New Lecturer",
      existingUser: null,
    });
    expect(uninvitedStaffOrFaculty.action).toBe("blocked_unprovisioned");
    expect(uninvitedStaffOrFaculty.redirectPath).toBe("/signin?error=unprovisioned");
  });
});
