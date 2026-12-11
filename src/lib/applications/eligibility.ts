import { evaluateEligibility } from "@/lib/eligibility/evaluate";
import type {
  Application,
  EligibilitySummary,
  Posting,
  SkillCatalogItem,
  StudentProfile,
} from "@/lib/types/domain";

/**
 * Re-evaluates an application against its posting and the student's current
 * profile (using the hours the student committed to on the application).
 */
export function evaluateApplicationEligibility(
  application: Pick<Application, "hoursPerWeek">,
  posting: Posting,
  profile: StudentProfile,
  skills: Pick<SkillCatalogItem, "id" | "label">[]
): EligibilitySummary {
  return evaluateEligibility(
    {
      cgpa: profile.cgpa,
      hoursPerWeek: application.hoursPerWeek,
      completedCourses: profile.completedCourses,
      skillIds: profile.skillIds,
    },
    posting,
    Object.fromEntries(skills.map((s) => [s.id, s.label]))
  );
}
