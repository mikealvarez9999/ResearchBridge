import { describe, expect, it } from "vitest";
import {
  CircularExtractionResultSchema,
  normalizeCircularExtraction,
  normalizeExtractedCourses,
  normalizeExtractedSkills,
} from "@/lib/ai/circular-schema";
import {
  IUB_CSE_COURSES_CATALOG,
  IUB_CSE_SKILLS_CATALOG,
} from "@/lib/data/seed-fixtures";

function buildValidExtractionInput() {
  return {
    title: {
      value: "Explainable Bangla Medical Triage Assistant",
      confidence: "high" as const,
      sourceQuote: "Position: Explainable Bangla Medical Triage Assistant",
    },
    description: {
      value:
        "Develop and evaluate interpretable clinical triage models supporting Bangla patient notes.",
      confidence: "high" as const,
      sourceQuote:
        "Selected students will develop and evaluate interpretable clinical triage models supporting Bangla patient notes.",
    },
    type: {
      value: "research_assistant" as const,
      confidence: "high" as const,
      sourceQuote: "Role Type: Paid Research Assistant",
    },
    stage: {
      value: "data_collection" as const,
      confidence: "medium" as const,
      sourceQuote: "Initial phase focuses on dataset curation and annotation.",
    },
    responsibilities: {
      value: [
        "Curate and de-identify clinical text samples.",
        "Train baseline transformer classifiers in PyTorch.",
      ],
      confidence: "high" as const,
      sourceQuote: "Responsibilities: curate clinical samples and train PyTorch baselines.",
    },
    requiredSkills: {
      value: ["Python", "PyTorch", "Bangla NLP", "Quantum Teleportation"],
      confidence: "high" as const,
      sourceQuote: "Required Skills: Python, PyTorch, Bangla NLP, Quantum Teleportation.",
    },
    preferredSkills: {
      value: ["Overleaf", "Docker"],
      confidence: "medium" as const,
      sourceQuote: "Nice to have: Overleaf, Docker.",
    },
    requiredCourses: {
      value: ["cse317", "CSE-425", "CSE 999"],
      confidence: "high" as const,
      sourceQuote: "Prerequisites: CSE317, CSE-425, CSE 999.",
    },
    minCgpa: {
      value: null,
      confidence: "not_found" as const,
      sourceQuote: null,
    },
    hoursPerWeek: {
      value: 10,
      confidence: "high" as const,
      sourceQuote: "Expected commitment: 10 hours per week.",
    },
    openings: {
      value: 2,
      confidence: "high" as const,
      sourceQuote: "Openings: 2 undergraduate students.",
    },
    duration: {
      value: "6 months",
      confidence: "low" as const,
      sourceQuote: "Duration expected around one to two terms.",
    },
    applyBy: {
      value: "2027-01-25",
      confidence: "high" as const,
      sourceQuote: "Apply by January 25, 2027.",
    },
    fundingType: {
      value: "paid" as const,
      confidence: "high" as const,
      sourceQuote: "Monthly RA stipend provided.",
    },
    authorshipPlan: {
      value: null,
      confidence: "not_found" as const,
    },
  };
}

describe("CircularExtractionResultSchema & normalizers", () => {
  it("parses a valid extraction payload with high/medium/low/not_found confidences", () => {
    const raw = buildValidExtractionInput();
    const parsed = CircularExtractionResultSchema.safeParse(raw);

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.title.value).toBe("Explainable Bangla Medical Triage Assistant");
      expect(parsed.data.title.confidence).toBe("high");
      expect(parsed.data.stage.confidence).toBe("medium");
      expect(parsed.data.duration.confidence).toBe("low");
      expect(parsed.data.minCgpa.confidence).toBe("not_found");
      expect(parsed.data.minCgpa.value).toBeNull();
      expect(parsed.data.authorshipPlan.confidence).toBe("not_found");
      expect(parsed.data.authorshipPlan.value).toBeNull();
    }
  });

  it("defaults omitted extraction fields to not_found and rejects null values with non-not_found confidence", () => {
    const partial: Record<string, unknown> = { ...buildValidExtractionInput() };
    delete partial.minCgpa;
    delete partial.authorshipPlan;

    const parsedPartial = CircularExtractionResultSchema.safeParse(partial);
    expect(parsedPartial.success).toBe(true);
    if (parsedPartial.success) {
      expect(parsedPartial.data.minCgpa).toEqual({
        value: null,
        confidence: "not_found",
        sourceQuote: null,
      });
      expect(parsedPartial.data.authorshipPlan).toEqual({
        value: null,
        confidence: "not_found",
        sourceQuote: null,
      });
    }

    const contradictory = {
      ...partial,
      minCgpa: {
        value: null,
        confidence: "high" as const,
        sourceQuote: "CGPA 3.5",
      },
    };
    expect(CircularExtractionResultSchema.safeParse(contradictory).success).toBe(false);

    const contradictoryWithValue = {
      ...partial,
      minCgpa: {
        value: 3.5,
        confidence: "not_found" as const,
      },
    };
    expect(CircularExtractionResultSchema.safeParse(contradictoryWithValue).success).toBe(false);
  });

  it("rejects invalid confidence values", () => {
    const invalid = {
      ...buildValidExtractionInput(),
      title: {
        value: "Some Research Project",
        confidence: "certain",
        sourceQuote: "Title: Some Research Project",
      },
    };

    const parsed = CircularExtractionResultSchema.safeParse(invalid);
    expect(parsed.success).toBe(false);
  });

  it("normalizes extracted skills via labels, aliases, and ids while moving unknowns into unmatched", () => {
    const normalized = normalizeExtractedSkills(
      [
        "py",
        "ML",
        "React & Next.js",
        "skill-cv",
        "Quantum Teleportation",
        "COBOL",
        "ML",
      ],
      IUB_CSE_SKILLS_CATALOG
    );

    expect(normalized.skillIds).toEqual([
      "skill-python",
      "skill-ml",
      "skill-react",
      "skill-cv",
    ]);
    expect(normalized.unmatched).toEqual(["Quantum Teleportation", "COBOL"]);
  });

  it("normalizes extracted courses onto IUB CSE catalog and puts unknowns into unmatched", () => {
    const normalized = normalizeExtractedCourses(
      [
        "cse317",
        "CSE-425",
        "Artificial Intelligence",
        "CSE 453: Human Computer Interaction",
        "CSE 999",
        "MAT 101",
      ],
      IUB_CSE_COURSES_CATALOG
    );

    expect(normalized.courseCodes).toEqual([
      "CSE 317",
      "CSE 425",
      "CSE 417",
      "CSE 453",
    ]);
    expect(normalized.unmatched).toEqual(["CSE 999", "MAT 101"]);
  });

  it("normalizes full CircularExtractionResult into a draft patch with unmatched lists and field meta", () => {
    const parsed = CircularExtractionResultSchema.parse(buildValidExtractionInput());
    const normalized = normalizeCircularExtraction(parsed, {
      skills: IUB_CSE_SKILLS_CATALOG,
      courses: IUB_CSE_COURSES_CATALOG,
    });

    expect(normalized.draftPatch.title).toBe(
      "Explainable Bangla Medical Triage Assistant"
    );
    expect(normalized.draftPatch.requiredSkillIds).toEqual([
      "skill-python",
      "skill-pytorch",
      "skill-nlp",
    ]);
    expect(normalized.draftPatch.preferredSkillIds).toEqual([
      "skill-latex",
      "skill-linux",
    ]);
    expect(normalized.draftPatch.requiredCourses).toEqual([
      "CSE 317",
      "CSE 425",
    ]);
    expect(normalized.unmatchedItems.requiredSkills).toEqual([
      "Quantum Teleportation",
    ]);
    expect(normalized.unmatchedItems.requiredCourses).toEqual(["CSE 999"]);
    expect(normalized.fieldMeta.minCgpa.confidence).toBe("not_found");
    expect(normalized.fieldMeta.title.sourceQuote).toContain(
      "Explainable Bangla Medical Triage Assistant"
    );
  });
});
