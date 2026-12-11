import { z } from "zod";
import {
  validateGitHubUrl,
  validateLinkedInUrl,
  type SafeHttpsUrlResult,
} from "@/lib/validators/url";

function optionalValidatedLinkSchema(validator: (raw: string) => SafeHttpsUrlResult) {
  return z
    .string()
    .optional()
    .transform((raw, ctx) => {
      if (raw === undefined) return undefined;
      const trimmed = raw.trim();
      if (!trimmed) return undefined;

      const check = validator(trimmed);
      if (!check.ok) {
        ctx.addIssue({
          code: "custom",
          message: check.message,
        });
        return z.NEVER;
      }
      return check.url;
    });
}

function optionalPlainTextLinkSchema() {
  return z
    .string()
    .optional()
    .transform((raw) => {
      if (raw === undefined) return undefined;
      const trimmed = raw.trim();
      return trimmed || undefined;
    });
}

export const studentProfileSchema = z.object({
  cgpa: z
    .number({
      message: "Enter a valid CGPA between 0.00 and 4.00 (for example, 3.65).",
    })
    .min(0, "Enter a valid CGPA between 0.00 and 4.00 (for example, 3.65).")
    .max(4, "Enter a valid CGPA between 0.00 and 4.00 (for example, 3.65)."),
  semesterNumber: z
    .number({
      message: "Select a semester between 1 and 16.",
    })
    .int("Select a whole semester number between 1 and 16.")
    .min(1, "Select a semester between 1 and 16.")
    .max(16, "Select a semester between 1 and 16."),
  hoursPerWeek: z
    .number({
      message: "Enter weekly availability between 1 and 40 hours.",
    })
    .int("Enter a whole number of weekly hours between 1 and 40.")
    .min(1, "Enter weekly availability between 1 and 40 hours.")
    .max(40, "Enter weekly availability between 1 and 40 hours."),
  bio: z
    .string()
    .trim()
    .max(500, "Keep your research bio under 500 characters so supervisors can scan it quickly."),
  researchInterests: z.array(z.string().trim().min(1)),
  skillIds: z
    .array(z.string().trim().min(1))
    .min(1, "Choose at least one skill so postings can calculate your eligibility match."),
  completedCourses: z.array(z.string().trim().min(1)),
  githubUrl: optionalValidatedLinkSchema(validateGitHubUrl),
  linkedinUrl: optionalValidatedLinkSchema(validateLinkedInUrl),
  cvUrl: optionalPlainTextLinkSchema(),
  emailNotificationsEnabled: z.boolean(),
});

export type StudentProfileInput = z.input<typeof studentProfileSchema>;
export type ValidatedStudentProfile = z.output<typeof studentProfileSchema>;

export type StudentProfileValidationResult =
  | { ok: true; data: ValidatedStudentProfile }
  | {
      ok: false;
      fieldErrors: Partial<Record<keyof StudentProfileInput, string>>;
      message: string;
    };

/**
 * Validates S14 student profile fields with polite, actionable Shneiderman copy.
 */
export function validateStudentProfile(
  input: StudentProfileInput
): StudentProfileValidationResult {
  const parsed = studentProfileSchema.safeParse(input);
  if (parsed.success) {
    return { ok: true, data: parsed.data };
  }

  const fieldErrors: Partial<Record<keyof StudentProfileInput, string>> = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path[0] as keyof StudentProfileInput | undefined;
    if (key && !fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }

  const firstMessage =
    parsed.error.issues[0]?.message ??
    "Please review the highlighted profile fields and try saving again.";

  return {
    ok: false,
    fieldErrors,
    message: firstMessage,
  };
}
