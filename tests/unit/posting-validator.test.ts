import { describe, expect, it } from "vitest";
import {
  validateCircularPdfFile,
  validatePostingForm,
  type PostingFormInput,
} from "@/lib/validators/posting";

function futureIsoDate(daysAhead = 14): string {
  const date = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return date.toISOString().slice(0, 10);
}

function buildValidPostingForm(overrides: Partial<PostingFormInput> = {}): PostingFormInput {
  return {
    facultyId: "user-faculty-farhana",
    title: "Bangla Clinical Triage Interface",
    type: "research_assistant",
    stage: "implementation",
    description:
      "Design and benchmark accessible triage interfaces for Bangla-speaking clinicians in rural clinics.",
    responsibilities: [
      "Build interactive diagnostic prototype components in Next.js.",
      "Run structured usability tests with 12 participants.",
    ],
    openings: 2,
    hoursPerWeek: 10,
    duration: "6 months",
    fundingType: "paid",
    authorshipPlan: "Co-authorship based on experimental and writing contribution",
    requiredCourses: ["CSE 453"],
    minCgpa: 3.2,
    requiredSkillIds: ["skill-python", "skill-react"],
    preferredSkillIds: ["skill-hci"],
    applyBy: futureIsoDate(21),
    referenceUrl: "https://cse.iub.edu.bd/labs/health-ai",
    status: "open",
    ...overrides,
  };
}

describe("validatePostingForm & validateCircularPdfFile", () => {
  it("accepts a complete valid posting for publish and allows valid optional https referenceUrl", () => {
    const result = validatePostingForm(buildValidPostingForm());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.openings).toBe(2);
      expect(result.data.referenceUrl).toBe("https://cse.iub.edu.bd/labs/health-ai");
    }

    const withoutLink = validatePostingForm(buildValidPostingForm({ referenceUrl: "   " }));
    expect(withoutLink.ok).toBe(true);
    if (withoutLink.ok) {
      expect(withoutLink.data.referenceUrl).toBeUndefined();
    }
  });

  it("rejects non-https optional referenceUrl with polite Shneiderman copy", () => {
    const result = validatePostingForm(
      buildValidPostingForm({ referenceUrl: "http://example.com/lab" })
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fieldErrors.referenceUrl).toContain("https://");
      expect(result.fieldErrors.referenceUrl).not.toMatch(/\b(INVALID|ERROR|FATAL)\b/);
    }

    const jsUrl = validatePostingForm(
      buildValidPostingForm({ referenceUrl: "javascript:alert(1)" })
    );
    expect(jsUrl.ok).toBe(false);
  });

  it("requires deadline strictly in the future and openings >= 1 when publishing", () => {
    const pastResult = validatePostingForm(
      buildValidPostingForm({ applyBy: "2020-01-15", openings: 0 })
    );
    expect(pastResult.ok).toBe(false);
    if (!pastResult.ok) {
      expect(pastResult.fieldErrors.applyBy).toBeTruthy();
      expect(pastResult.fieldErrors.openings).toBeTruthy();
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const todayResult = validatePostingForm(
      buildValidPostingForm({ applyBy: todayIso })
    );
    expect(todayResult.ok).toBe(false);
    if (!todayResult.ok) {
      expect(todayResult.fieldErrors.applyBy).toBeTruthy();
    }
  });

  it("rejects out-of-range minCgpa, hoursPerWeek, and missing responsibilities on publish", () => {
    const result = validatePostingForm(
      buildValidPostingForm({
        minCgpa: 4.5,
        hoursPerWeek: 45,
        responsibilities: [],
      })
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fieldErrors.minCgpa).toBeTruthy();
      expect(result.fieldErrors.hoursPerWeek).toBeTruthy();
      expect(result.fieldErrors.responsibilities).toBeTruthy();
    }
  });

  it("validates circular PDF extension, MIME type, 10 MB limit, and %PDF- magic bytes", () => {
    const pdfHeader = new TextEncoder().encode("%PDF-1.4\n");
    expect(
      validateCircularPdfFile(
        { name: "lab-circular.pdf", type: "application/pdf", size: 2048 },
        pdfHeader
      ).ok
    ).toBe(true);

    const wrongExt = validateCircularPdfFile(
      { name: "notes.docx", type: "application/pdf", size: 2048 },
      pdfHeader
    );
    expect(wrongExt.ok).toBe(false);

    const tooLarge = validateCircularPdfFile(
      { name: "huge.pdf", type: "application/pdf", size: 11 * 1024 * 1024 },
      pdfHeader
    );
    expect(tooLarge.ok).toBe(false);
    if (!tooLarge.ok) {
      expect(tooLarge.message).toContain("10 MB");
      expect(tooLarge.message).not.toMatch(/\b(413|ERROR|INVALID)\b/);
    }

    const badMagic = validateCircularPdfFile(
      { name: "fake.pdf", type: "application/pdf", size: 100 },
      new TextEncoder().encode("<html>not a pdf</html>")
    );
    expect(badMagic.ok).toBe(false);
    if (!badMagic.ok) {
      expect(badMagic.message).not.toMatch(/\b(400|ERROR|INVALID)\b/);
    }
  });
});
