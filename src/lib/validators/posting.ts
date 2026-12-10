import { z } from "zod";
import type {
  FundingType,
  PostingType,
  ProjectStage,
  ProxyChannel,
} from "@/lib/types/domain";
import { validateSafeHttpsUrl } from "@/lib/validators/url";

export const MAX_CIRCULAR_PDF_BYTES = 10 * 1024 * 1024;
const PDF_MAGIC_PREFIX = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-

export interface PostingFormInput {
  facultyId: string;
  proxyChannel?: ProxyChannel;
  proxyReference?: string;
  emailFacultyCopy?: boolean;
  title: string;
  type: PostingType;
  stage: ProjectStage;
  description: string;
  responsibilities: string[];
  openings: number;
  hoursPerWeek: number;
  duration: string;
  fundingType: FundingType;
  authorshipPlan: string;
  requiredCourses: string[];
  minCgpa?: number | null;
  requiredSkillIds: string[];
  preferredSkillIds: string[];
  applyBy: string;
  referenceUrl?: string;
  status?: "draft" | "open" | "filled" | "closed";
}

export interface ValidatedPostingData {
  facultyId: string;
  proxyChannel?: ProxyChannel;
  proxyReference?: string;
  emailFacultyCopy?: boolean;
  title: string;
  type: PostingType;
  stage: ProjectStage;
  description: string;
  responsibilities: string[];
  openings: number;
  hoursPerWeek: number;
  duration: string;
  fundingType: FundingType;
  authorshipPlan: string;
  requiredCourses: string[];
  minCgpa?: number;
  requiredSkillIds: string[];
  preferredSkillIds: string[];
  applyBy: string;
  referenceUrl?: string;
  status: "draft" | "open" | "filled" | "closed";
}

export type PostingValidationResult =
  | { ok: true; data: ValidatedPostingData }
  | {
      ok: false;
      fieldErrors: Partial<Record<keyof PostingFormInput, string>>;
      message: string;
    };

function getLocalTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isValidIsoCalendarDate(raw: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return false;
  const [y, m, d] = raw.split("-").map(Number);
  if (!y || !m || !d) return false;
  const parsed = new Date(Date.UTC(y, m - 1, d));
  return (
    parsed.getUTCFullYear() === y &&
    parsed.getUTCMonth() === m - 1 &&
    parsed.getUTCDate() === d
  );
}

function optionalSafeHttpsUrl(raw?: string): {
  ok: true;
  value: string | undefined;
} | {
  ok: false;
  message: string;
} {
  if (!raw || !raw.trim()) {
    return { ok: true, value: undefined };
  }
  const check = validateSafeHttpsUrl(raw);
  if (!check.ok) {
    return { ok: false, message: check.message };
  }
  return { ok: true, value: check.url };
}

const postingTypeEnum = z.enum([
  "thesis",
  "senior_project",
  "research_assistant",
  "volunteer",
]);

const projectStageEnum = z.enum([
  "just_starting",
  "literature_review",
  "data_collection",
  "implementation",
  "writing",
]);

const fundingTypeEnum = z.enum(["unpaid_credit", "paid", "volunteer"]);

/**
 * Validates posting form inputs with polite, actionable Shneiderman copy.
 * Enforces stricter completeness when publishing (`status === 'open'`),
 * while keeping URL, numeric range, and ownership checks active for drafts.
 */
export function validatePostingForm(
  input: PostingFormInput,
  options?: {
    mode?: "faculty" | "staff";
    todayIso?: string;
  }
): PostingValidationResult {
  const mode = options?.mode ?? "faculty";
  const status = input.status ?? "open";
  const isDraft = status === "draft";
  const todayIso = options?.todayIso ?? getLocalTodayIsoDate();

  const fieldErrors: Partial<Record<keyof PostingFormInput, string>> = {};

  if (!input.facultyId || !input.facultyId.trim()) {
    fieldErrors.facultyId =
      "Choose the supervising faculty member for this posting.";
  }

  if (mode === "staff" && !input.proxyChannel) {
    fieldErrors.proxyChannel =
      "Select whether the faculty member requested this posting by email or in person.";
  }

  const trimmedTitle = input.title.trim();
  if (isDraft) {
    if (trimmedTitle.length < 5) {
      fieldErrors.title =
        "Enter a working title of at least 5 characters before saving a draft.";
    }
  } else if (trimmedTitle.length < 8) {
    fieldErrors.title =
      "Enter a descriptive project title of at least 8 characters.";
  } else if (trimmedTitle.length > 160) {
    fieldErrors.title =
      "Keep the project title under 160 characters so it scans cleanly on cards.";
  }

  if (!postingTypeEnum.safeParse(input.type).success) {
    fieldErrors.type = "Choose a valid project type.";
  }

  if (!projectStageEnum.safeParse(input.stage).success) {
    fieldErrors.stage = "Choose the current project stage.";
  }

  if (!fundingTypeEnum.safeParse(input.fundingType).success) {
    fieldErrors.fundingType = "Choose the funding or credit arrangement.";
  }

  const trimmedDescription = input.description.trim();
  if (!isDraft && trimmedDescription.length < 30) {
    fieldErrors.description =
      "Describe the research context and goal in at least 30 characters.";
  } else if (trimmedDescription.length > 2000) {
    fieldErrors.description =
      "Keep the project description under 2,000 characters.";
  }

  const cleanedResponsibilities = input.responsibilities
    .map((item) => item.trim())
    .filter(Boolean);
  if (!isDraft) {
    if (cleanedResponsibilities.length === 0) {
      fieldErrors.responsibilities =
        "Add at least one student responsibility before publishing.";
    } else if (cleanedResponsibilities.some((item) => item.length < 5)) {
      fieldErrors.responsibilities =
        "Write at least 5 characters for each responsibility item.";
    }
  }

  if (
    typeof input.openings !== "number" ||
    Number.isNaN(input.openings) ||
    !Number.isInteger(input.openings) ||
    input.openings < 1 ||
    input.openings > 20
  ) {
    fieldErrors.openings =
      "Enter a whole number of student openings between 1 and 20.";
  }

  if (
    typeof input.hoursPerWeek !== "number" ||
    Number.isNaN(input.hoursPerWeek) ||
    !Number.isInteger(input.hoursPerWeek) ||
    input.hoursPerWeek < 1 ||
    input.hoursPerWeek > 40
  ) {
    fieldErrors.hoursPerWeek =
      "Enter expected weekly hours as a whole number between 1 and 40.";
  }

  const trimmedDuration = input.duration.trim();
  if (!isDraft && trimmedDuration.length < 2) {
    fieldErrors.duration =
      "Specify the expected duration (for example, 6 to 8 months or 2 semesters).";
  } else if (trimmedDuration.length > 80) {
    fieldErrors.duration = "Keep the duration note under 80 characters.";
  }

  const trimmedAuthorship = input.authorshipPlan.trim();
  if (!isDraft && trimmedAuthorship.length < 5) {
    fieldErrors.authorshipPlan =
      "Explain the authorship or publication expectation in at least 5 characters.";
  } else if (trimmedAuthorship.length > 300) {
    fieldErrors.authorshipPlan =
      "Keep the authorship plan under 300 characters.";
  }

  let normalizedCgpa: number | undefined;
  if (input.minCgpa !== undefined && input.minCgpa !== null) {
    if (
      typeof input.minCgpa !== "number" ||
      Number.isNaN(input.minCgpa) ||
      input.minCgpa < 0 ||
      input.minCgpa > 4
    ) {
      fieldErrors.minCgpa =
        "Enter a minimum CGPA between 0.00 and 4.00, or leave it blank.";
    } else {
      normalizedCgpa = Number(input.minCgpa.toFixed(2));
    }
  }

  const trimmedDeadline = input.applyBy.trim();
  if (!isDraft || trimmedDeadline.length > 0) {
    if (!isValidIsoCalendarDate(trimmedDeadline)) {
      fieldErrors.applyBy =
        "Choose a valid application deadline date in YYYY-MM-DD format.";
    } else if (!isDraft && trimmedDeadline <= todayIso) {
      fieldErrors.applyBy =
        "Choose an application deadline after today so students have time to apply.";
    }
  }

  const urlCheck = optionalSafeHttpsUrl(input.referenceUrl);
  if (!urlCheck.ok) {
    fieldErrors.referenceUrl = urlCheck.message;
  }

  const errorMessages = Object.values(fieldErrors).filter(Boolean);
  if (errorMessages.length > 0 || !urlCheck.ok) {
    return {
      ok: false,
      fieldErrors,
      message:
        errorMessages[0] ??
        "Review the highlighted fields before saving this posting.",
    };
  }

  return {
    ok: true,
    data: {
      facultyId: input.facultyId.trim(),
      proxyChannel: input.proxyChannel,
      proxyReference: input.proxyReference?.trim() || undefined,
      emailFacultyCopy: input.emailFacultyCopy,
      title: trimmedTitle,
      type: input.type,
      stage: input.stage,
      description: trimmedDescription,
      responsibilities: cleanedResponsibilities,
      openings: input.openings,
      hoursPerWeek: input.hoursPerWeek,
      duration: trimmedDuration || "Flexible",
      fundingType: input.fundingType,
      authorshipPlan:
        trimmedAuthorship || "To be finalized before publishing",
      requiredCourses: Array.from(
        new Set(input.requiredCourses.map((c) => c.trim()).filter(Boolean))
      ),
      minCgpa: normalizedCgpa,
      requiredSkillIds: Array.from(
        new Set(input.requiredSkillIds.map((s) => s.trim()).filter(Boolean))
      ),
      preferredSkillIds: Array.from(
        new Set(input.preferredSkillIds.map((s) => s.trim()).filter(Boolean))
      ),
      applyBy: trimmedDeadline,
      referenceUrl: urlCheck.value,
      status,
    },
  };
}

export type CircularPdfValidationResult =
  | { ok: true }
  | { ok: false; message: string };

/**
 * Validates an uploaded circular PDF file on extension, MIME type, 10 MB size limit,
 * and optional `%PDF-` magic bytes header using polite Shneiderman copy.
 */
export function validateCircularPdfFile(
  file: { name: string; type: string; size: number },
  headerBytes?: Uint8Array
): CircularPdfValidationResult {
  const trimmedName = file.name.trim().toLowerCase();
  if (!trimmedName.endsWith(".pdf")) {
    return {
      ok: false,
      message:
        "Choose a PDF file ending in .pdf, or fill in the posting fields manually below.",
    };
  }

  const mime = file.type.trim().toLowerCase();
  if (mime && mime !== "application/pdf" && mime !== "application/x-pdf") {
    return {
      ok: false,
      message:
        "This file does not appear to be a PDF document. Upload a .pdf circular instead.",
    };
  }

  if (file.size <= 0) {
    return {
      ok: false,
      message:
        "This PDF file appears to be empty. Choose another circular file or enter details manually.",
    };
  }

  if (file.size > MAX_CIRCULAR_PDF_BYTES) {
    return {
      ok: false,
      message:
        "This PDF file exceeds the 10 MB limit. Compress the circular or enter details manually below.",
    };
  }

  if (headerBytes) {
    const hasMagicHeader =
      headerBytes.length >= PDF_MAGIC_PREFIX.length &&
      PDF_MAGIC_PREFIX.every((byte, idx) => headerBytes[idx] === byte);
    if (!hasMagicHeader) {
      return {
        ok: false,
        message:
          "This file could not be read as a valid PDF document. Check the file and upload a standard PDF circular.",
      };
    }
  }

  return { ok: true };
}
