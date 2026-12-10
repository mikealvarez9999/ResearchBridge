import type {
  EligibilityCriterion,
  EligibilitySummary,
  EligibilityTier,
} from "@/lib/types/domain";

export interface StudentEligibilityInput {
  cgpa: number;
  hoursPerWeek: number;
  completedCourses: string[];
  skillIds: string[];
}

export interface PostingEligibilityInput {
  minCgpa?: number;
  hoursPerWeek: number;
  requiredCourses: string[];
  requiredSkillIds: string[];
  preferredSkillIds: string[];
}

export type EligibilityResult = EligibilitySummary;

function normalizeCourseCode(code: string): string {
  return code.trim().replace(/\s+/g, " ").toUpperCase();
}

function resolveSkillLabel(skillId: string, skillLabels?: Record<string, string>): string {
  return skillLabels?.[skillId] ?? skillId;
}

/**
 * Deterministically evaluates a student's readiness against a posting's
 * CGPA, prerequisite courses, required/preferred skills, and weekly hours.
 */
export function evaluateEligibility(
  student: StudentEligibilityInput,
  posting: PostingEligibilityInput,
  skillLabels?: Record<string, string>
): EligibilityResult {
  const criteria: EligibilityCriterion[] = [];
  const missingRequired: string[] = [];

  // 1. CGPA
  const hasMinCgpa = typeof posting.minCgpa === "number" && posting.minCgpa > 0;
  const cgpaMet = !hasMinCgpa || student.cgpa >= (posting.minCgpa as number);
  const cgpaRatio = hasMinCgpa
    ? cgpaMet
      ? 1
      : Math.max(0, Math.min(1, student.cgpa / (posting.minCgpa as number)))
    : 1;

  if (!hasMinCgpa) {
    criteria.push({
      key: "cgpa",
      label: "Minimum CGPA",
      status: "met",
      detail: "No minimum CGPA required.",
    });
  } else if (cgpaMet) {
    criteria.push({
      key: "cgpa",
      label: "Minimum CGPA",
      status: "met",
      detail: `Your CGPA (${student.cgpa.toFixed(2)}) meets the ${(posting.minCgpa as number).toFixed(2)} minimum.`,
    });
  } else {
    const minLabel = (posting.minCgpa as number).toFixed(2);
    const studentLabel = student.cgpa.toFixed(2);
    criteria.push({
      key: "cgpa",
      label: "Minimum CGPA",
      status: "unmet",
      detail: `Minimum CGPA ${minLabel} required (your profile lists ${studentLabel}).`,
    });
    missingRequired.push(`Minimum CGPA ${minLabel} (profile: ${studentLabel})`);
  }

  // 2. Prerequisite courses
  const studentCourseSet = new Set(student.completedCourses.map(normalizeCourseCode));
  const requiredCourses = posting.requiredCourses;
  const missingCourses = requiredCourses.filter(
    (course) => !studentCourseSet.has(normalizeCourseCode(course))
  );
  const completedRequiredCourses = requiredCourses.length - missingCourses.length;
  const coursesMet = missingCourses.length === 0;
  const coursesRatio =
    requiredCourses.length > 0 ? completedRequiredCourses / requiredCourses.length : 1;

  if (requiredCourses.length === 0) {
    criteria.push({
      key: "courses",
      label: "Required courses",
      status: "met",
      detail: "No prerequisite courses required.",
    });
  } else if (coursesMet) {
    criteria.push({
      key: "courses",
      label: "Required courses",
      status: "met",
      detail: `Completed all ${requiredCourses.length} required course${requiredCourses.length === 1 ? "" : "s"}.`,
    });
  } else {
    const courseWord = missingCourses.length === 1 ? "course" : "courses";
    const status = completedRequiredCourses > 0 ? "partial" : "unmet";
    criteria.push({
      key: "courses",
      label: "Required courses",
      status,
      detail: `Missing required ${courseWord}: ${missingCourses.join(", ")}.`,
    });
    missingRequired.push(`Missing required ${courseWord}: ${missingCourses.join(", ")}`);
  }

  // 3. Required skills
  const studentSkillSet = new Set(student.skillIds);
  const requiredSkillsTotal = posting.requiredSkillIds.length;
  const matchedRequiredIds = posting.requiredSkillIds.filter((id) => studentSkillSet.has(id));
  const missingRequiredIds = posting.requiredSkillIds.filter((id) => !studentSkillSet.has(id));
  const requiredSkillsMatched = matchedRequiredIds.length;
  const reqSkillsMet = missingRequiredIds.length === 0;
  const reqSkillsRatio =
    requiredSkillsTotal > 0 ? requiredSkillsMatched / requiredSkillsTotal : 1;
  const missingReqSkillLabels = missingRequiredIds.map((id) =>
    resolveSkillLabel(id, skillLabels)
  );

  if (requiredSkillsTotal === 0) {
    criteria.push({
      key: "required_skills",
      label: "Required skills",
      status: "met",
      detail: "No specific required skills listed.",
    });
  } else if (reqSkillsMet) {
    criteria.push({
      key: "required_skills",
      label: "Required skills",
      status: "met",
      detail: `Matched all ${requiredSkillsTotal} required skill${requiredSkillsTotal === 1 ? "" : "s"}.`,
    });
  } else {
    const status = requiredSkillsMatched > 0 ? "partial" : "unmet";
    criteria.push({
      key: "required_skills",
      label: "Required skills",
      status,
      detail: `Matched ${requiredSkillsMatched} of ${requiredSkillsTotal} required skills (missing: ${missingReqSkillLabels.join(", ")}).`,
    });
    missingRequired.push(
      `Missing required skill${missingReqSkillLabels.length === 1 ? "" : "s"}: ${missingReqSkillLabels.join(", ")}`
    );
  }

  // 4. Preferred skills (bonus, not a hard requirement)
  const preferredSkillsTotal = posting.preferredSkillIds.length;
  const matchedPreferredIds = posting.preferredSkillIds.filter((id) => studentSkillSet.has(id));
  const preferredSkillsMatched = matchedPreferredIds.length;
  const prefSkillsRatio =
    preferredSkillsTotal > 0 ? preferredSkillsMatched / preferredSkillsTotal : 1;

  if (preferredSkillsTotal === 0) {
    criteria.push({
      key: "preferred_skills",
      label: "Preferred skills",
      status: "met",
      detail: "No preferred bonus skills listed.",
    });
  } else if (preferredSkillsMatched === preferredSkillsTotal) {
    criteria.push({
      key: "preferred_skills",
      label: "Preferred skills",
      status: "met",
      detail: `Matched all ${preferredSkillsTotal} preferred skill${preferredSkillsTotal === 1 ? "" : "s"}.`,
    });
  } else if (preferredSkillsMatched > 0) {
    criteria.push({
      key: "preferred_skills",
      label: "Preferred skills",
      status: "partial",
      detail: `Matched ${preferredSkillsMatched} of ${preferredSkillsTotal} preferred skills.`,
    });
  } else {
    criteria.push({
      key: "preferred_skills",
      label: "Preferred skills",
      status: "unmet",
      detail: `Matched 0 of ${preferredSkillsTotal} preferred skills (optional).`,
    });
  }

  // 5. Weekly hours
  const hasHoursRequirement = posting.hoursPerWeek > 0;
  const hoursMet = !hasHoursRequirement || student.hoursPerWeek >= posting.hoursPerWeek;
  const hoursRatio = hasHoursRequirement
    ? hoursMet
      ? 1
      : Math.max(0, Math.min(1, student.hoursPerWeek / posting.hoursPerWeek))
    : 1;

  if (!hasHoursRequirement) {
    criteria.push({
      key: "hours",
      label: "Weekly commitment",
      status: "met",
      detail: "Flexible weekly time commitment.",
    });
  } else if (hoursMet) {
    criteria.push({
      key: "hours",
      label: "Weekly commitment",
      status: "met",
      detail: `Your availability (${student.hoursPerWeek} hrs/week) meets the ${posting.hoursPerWeek} hrs/week expectation.`,
    });
  } else {
    criteria.push({
      key: "hours",
      label: "Weekly commitment",
      status: "unmet",
      detail: `Expects ${posting.hoursPerWeek} hrs/week (your profile lists ${student.hoursPerWeek} hrs/week).`,
    });
    missingRequired.push(
      `Weekly hours: ${posting.hoursPerWeek} hrs/week required (profile: ${student.hoursPerWeek} hrs/week)`
    );
  }

  // Tier calculation
  const allHardMet = cgpaMet && coursesMet && reqSkillsMet && hoursMet;
  const someHardCriteriaMet =
    (hasMinCgpa && cgpaMet) ||
    (requiredCourses.length > 0 && completedRequiredCourses > 0) ||
    (requiredSkillsTotal > 0 && requiredSkillsMatched > 0) ||
    (hasHoursRequirement && hoursMet);

  let tier: EligibilityTier;
  if (allHardMet) {
    tier = "eligible";
  } else if (someHardCriteriaMet) {
    tier = "partial";
  } else {
    tier = "unmet";
  }

  // Score calculation (0 - 100)
  const score = Math.round(
    cgpaRatio * 25 +
      coursesRatio * 25 +
      reqSkillsRatio * 30 +
      hoursRatio * 15 +
      prefSkillsRatio * 5
  );

  // Skill label lists (deduplicated)
  const matchedSkillLabels = Array.from(
    new Set(
      [...matchedRequiredIds, ...matchedPreferredIds].map((id) =>
        resolveSkillLabel(id, skillLabels)
      )
    )
  );

  const summary =
    tier === "eligible"
      ? "All required criteria for this opportunity are met."
      : tier === "partial"
        ? `Meets some criteria, with ${missingRequired.length} required item${missingRequired.length === 1 ? "" : "s"} to address.`
        : `Missing ${missingRequired.length} required item${missingRequired.length === 1 ? "" : "s"} for standard eligibility.`;

  return {
    score,
    tier,
    requiredSkillsMatched,
    requiredSkillsTotal,
    preferredSkillsMatched,
    preferredSkillsTotal,
    matchedSkillLabels,
    missingSkillLabels: missingReqSkillLabels,
    criteria,
    missingRequired,
    summary,
  };
}
