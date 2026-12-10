import { describe, expect, it } from "vitest";
import {
  evaluateEligibility,
  type PostingEligibilityInput,
  type StudentEligibilityInput,
} from "@/lib/eligibility/evaluate";

const SKILL_LABELS: Record<string, string> = {
  py: "Python",
  pytorch: "PyTorch",
  nlp: "NLP",
  sql: "SQL",
  docker: "Docker",
};

function makeStudent(overrides: Partial<StudentEligibilityInput> = {}): StudentEligibilityInput {
  return {
    cgpa: 3.5,
    hoursPerWeek: 12,
    completedCourses: ["CSE 211", "CSE 317"],
    skillIds: ["py", "pytorch", "nlp"],
    ...overrides,
  };
}

function makePosting(overrides: Partial<PostingEligibilityInput> = {}): PostingEligibilityInput {
  return {
    minCgpa: 3.0,
    hoursPerWeek: 10,
    requiredCourses: ["CSE 211", "CSE 317"],
    requiredSkillIds: ["py", "pytorch", "nlp"],
    preferredSkillIds: [],
    ...overrides,
  };
}

describe("evaluateEligibility", () => {
  it("treats exact minCgpa boundary as met (3.00 meets 3.00, 2.99 does not)", () => {
    const posting = makePosting({ minCgpa: 3.0 });

    const metResult = evaluateEligibility(makeStudent({ cgpa: 3.0 }), posting, SKILL_LABELS);
    expect(metResult.tier).toBe("eligible");
    expect(metResult.criteria.find((c) => c.key === "cgpa")?.status).toBe("met");
    expect(metResult.missingRequired).toHaveLength(0);

    const unmetResult = evaluateEligibility(makeStudent({ cgpa: 2.99 }), posting, SKILL_LABELS);
    expect(unmetResult.tier).not.toBe("eligible");
    expect(unmetResult.criteria.find((c) => c.key === "cgpa")?.status).toBe("unmet");
    expect(unmetResult.missingRequired.some((item) => /cgpa/i.test(item))).toBe(true);
  });

  it("flags a missing required course such as CSE 317", () => {
    const posting = makePosting({ requiredCourses: ["CSE 211", "CSE 317"] });
    const student = makeStudent({ completedCourses: ["CSE 211"] });

    const result = evaluateEligibility(student, posting, SKILL_LABELS);
    const courseCriterion = result.criteria.find((c) => c.key === "courses");

    expect(result.tier).not.toBe("eligible");
    expect(courseCriterion?.status).not.toBe("met");
    expect(courseCriterion?.detail).toContain("CSE 317");
    expect(result.missingRequired.some((item) => item.includes("CSE 317"))).toBe(true);
  });

  it("evaluates partial required skills (2/3) with 1 preferred skill as partial tier", () => {
    const posting = makePosting({
      requiredSkillIds: ["py", "pytorch", "nlp"],
      preferredSkillIds: ["sql", "docker"],
    });
    const student = makeStudent({
      skillIds: ["py", "pytorch", "sql"],
    });

    const result = evaluateEligibility(student, posting, SKILL_LABELS);

    expect(result.tier).toBe("partial");
    expect(result.requiredSkillsMatched).toBe(2);
    expect(result.requiredSkillsTotal).toBe(3);
    expect(result.preferredSkillsMatched).toBe(1);
    expect(result.preferredSkillsTotal).toBe(2);
    expect(result.matchedSkillLabels).toEqual(expect.arrayContaining(["Python", "PyTorch", "SQL"]));
    expect(result.missingSkillLabels).toContain("NLP");
    expect(result.criteria.find((c) => c.key === "required_skills")?.status).toBe("partial");
    expect(result.criteria.find((c) => c.key === "preferred_skills")?.status).toBe("partial");
    expect(result.score).toBeGreaterThan(0);
    expect(result.score).toBeLessThan(100);
  });

  it("detects weekly hours shortfall (student 8 hrs/wk vs posting 12 hrs/wk)", () => {
    const posting = makePosting({ hoursPerWeek: 12 });
    const student = makeStudent({ hoursPerWeek: 8 });

    const result = evaluateEligibility(student, posting, SKILL_LABELS);
    const hoursCriterion = result.criteria.find((c) => c.key === "hours");

    expect(result.tier).not.toBe("eligible");
    expect(hoursCriterion?.status).toBe("unmet");
    expect(hoursCriterion?.detail).toMatch(/8.*12|12.*8/);
    expect(result.missingRequired.some((item) => /hour/i.test(item))).toBe(true);
  });

  it("returns eligible with score 100 for an unconstrained posting", () => {
    const posting: PostingEligibilityInput = {
      requiredCourses: [],
      requiredSkillIds: [],
      preferredSkillIds: [],
      hoursPerWeek: 0,
    };
    const student = makeStudent({
      cgpa: 2.5,
      hoursPerWeek: 4,
      completedCourses: [],
      skillIds: [],
    });

    const result = evaluateEligibility(student, posting, SKILL_LABELS);

    expect(result.tier).toBe("eligible");
    expect(result.score).toBe(100);
    expect(result.missingRequired).toHaveLength(0);
    expect(result.criteria.every((c) => c.status === "met")).toBe(true);
  });

  it("returns unmet when 0 constrained hard criteria are met", () => {
    const posting = makePosting({
      minCgpa: 3.5,
      hoursPerWeek: 12,
      requiredCourses: ["CSE 317"],
      requiredSkillIds: ["py", "pytorch"],
    });
    const student = makeStudent({
      cgpa: 2.8,
      hoursPerWeek: 6,
      completedCourses: [],
      skillIds: [],
    });

    const result = evaluateEligibility(student, posting, SKILL_LABELS);

    expect(result.tier).toBe("unmet");
    expect(result.missingRequired).toHaveLength(4);
  });

  it("returns unmet when minCgpa and requiredSkillIds are omitted and requiredCourses and hoursPerWeek are both unmet", () => {
    const posting: PostingEligibilityInput = {
      hoursPerWeek: 12,
      requiredCourses: ["CSE 317"],
      requiredSkillIds: [],
      preferredSkillIds: [],
    };
    const student = makeStudent({
      cgpa: 3.9,
      hoursPerWeek: 8,
      completedCourses: ["CSE 211"],
      skillIds: ["py"],
    });

    const result = evaluateEligibility(student, posting, SKILL_LABELS);

    expect(result.tier).toBe("unmet");
    expect(result.missingRequired).toHaveLength(2);
  });
});
