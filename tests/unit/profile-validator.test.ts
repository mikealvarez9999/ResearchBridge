import { describe, expect, it } from "vitest";
import {
  studentProfileSchema,
  validateStudentProfile,
} from "@/lib/validators/profile";

const VALID_BASE = {
  cgpa: 3.74,
  semesterNumber: 9,
  hoursPerWeek: 12,
  bio: "CSE undergraduate exploring medical imaging and Bangla NLP.",
  researchInterests: ["Medical Imaging", "Bangla NLP"],
  skillIds: ["skill-python", "skill-pytorch"],
  completedCourses: ["CSE 203", "CSE 317"],
  githubUrl: "https://github.com/tahsin-ahmed",
  linkedinUrl: "https://linkedin.com/in/tahsin-ahmed",
  cvUrl: "https://drive.google.com/file/d/sample-cv/view",
  emailNotificationsEnabled: true,
};

describe("studentProfileSchema & validateStudentProfile", () => {
  it("accepts a complete valid student profile", () => {
    const result = validateStudentProfile(VALID_BASE);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.cgpa).toBe(3.74);
      expect(result.data.semesterNumber).toBe(9);
      expect(result.data.hoursPerWeek).toBe(12);
      expect(result.data.githubUrl).toBe("https://github.com/tahsin-ahmed");
      expect(result.data.emailNotificationsEnabled).toBe(true);
    }
  });

  it("treats empty optional URLs as undefined", () => {
    const result = validateStudentProfile({
      ...VALID_BASE,
      githubUrl: "   ",
      linkedinUrl: "",
      cvUrl: undefined,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.githubUrl).toBeUndefined();
      expect(result.data.linkedinUrl).toBeUndefined();
      expect(result.data.cvUrl).toBeUndefined();
    }
  });

  it("rejects out-of-range CGPA, semester, hours, and over-limit bio with polite messages", () => {
    const result = studentProfileSchema.safeParse({
      ...VALID_BASE,
      cgpa: 4.5,
      semesterNumber: 18,
      hoursPerWeek: 50,
      bio: "a".repeat(501),
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const messages = result.error.issues.map((i) => i.message).join(" ");
      expect(messages).not.toMatch(/\b(ERROR|INVALID|FAILED)\b/);
      expect(messages.toLowerCase()).toContain("cgpa");
      expect(messages.toLowerCase()).toContain("semester");
      expect(messages.toLowerCase()).toContain("hours");
      expect(messages.toLowerCase()).toContain("500");
    }
  });

  it("rejects non-https or malformed URLs via validateSafeHttpsUrl", () => {
    const result = validateStudentProfile({
      ...VALID_BASE,
      githubUrl: "http://github.com/tahsin",
      cvUrl: "not-a-url",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fieldErrors.githubUrl).toContain("https://");
      expect(result.fieldErrors.cvUrl).toContain("https://");
    }
  });

  it("requires at least one skill", () => {
    const result = validateStudentProfile({
      ...VALID_BASE,
      skillIds: [],
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fieldErrors.skillIds).toBeTruthy();
    }
  });
});
