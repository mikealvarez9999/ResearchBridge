import { z } from "zod";
import {
  IUB_CSE_COURSES_CATALOG,
  IUB_CSE_SKILLS_CATALOG,
} from "@/lib/data/seed-fixtures";
import type {
  CourseCatalogItem,
  FundingType,
  PostingType,
  ProjectStage,
  SkillCatalogItem,
} from "@/lib/types/domain";

export const extractionConfidenceSchema = z.enum([
  "high",
  "medium",
  "low",
  "not_found",
]);
export type ExtractionConfidence = z.infer<typeof extractionConfidenceSchema>;

export interface ExtractedField<T> {
  value: T | null;
  confidence: ExtractionConfidence;
  sourceQuote?: string | null;
}

const NOT_FOUND_DEFAULT = {
  value: null,
  confidence: "not_found" as const,
  sourceQuote: null,
};

function extractedFieldSchema<V>(valueSchema: z.ZodType<V>) {
  return z
    .object({
      value: valueSchema.nullable(),
      confidence: extractionConfidenceSchema,
      sourceQuote: z.string().nullable().optional(),
    })
    .refine(
      (field) => field.confidence === "not_found" || field.value !== null,
      {
        message:
          "Confidence must be 'not_found' when the extracted field value is null.",
      }
    )
    .refine(
      (field) =>
        field.confidence !== "not_found" ||
        field.value === null ||
        (Array.isArray(field.value) && field.value.length === 0),
      {
        message:
          "Extracted field value must be null when confidence is 'not_found'.",
      }
    )
    .default(NOT_FOUND_DEFAULT);
}

export const postingTypeSchema = z.enum([
  "thesis",
  "senior_project",
  "research_assistant",
  "volunteer",
]);

export const projectStageSchema = z.enum([
  "just_starting",
  "literature_review",
  "data_collection",
  "implementation",
  "writing",
]);

export const fundingTypeSchema = z.enum([
  "unpaid_credit",
  "paid",
  "volunteer",
]);

export const CircularExtractionResultSchema = z.object({
  title: extractedFieldSchema(z.string().trim().min(1)),
  description: extractedFieldSchema(z.string().trim().min(1)),
  type: extractedFieldSchema(postingTypeSchema),
  stage: extractedFieldSchema(projectStageSchema),
  responsibilities: extractedFieldSchema(z.array(z.string().trim().min(1))),
  requiredSkills: extractedFieldSchema(z.array(z.string().trim().min(1))),
  preferredSkills: extractedFieldSchema(z.array(z.string().trim().min(1))),
  requiredCourses: extractedFieldSchema(z.array(z.string().trim().min(1))),
  minCgpa: extractedFieldSchema(z.number().min(0).max(4)),
  hoursPerWeek: extractedFieldSchema(z.number().int().min(1).max(40)),
  openings: extractedFieldSchema(z.number().int().min(1).max(20)),
  duration: extractedFieldSchema(z.string().trim().min(1)),
  applyBy: extractedFieldSchema(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  fundingType: extractedFieldSchema(fundingTypeSchema),
  authorshipPlan: extractedFieldSchema(z.string().trim().min(1)),
});

export type CircularExtractionResult = z.infer<
  typeof CircularExtractionResultSchema
>;

export type CircularFieldKey = keyof CircularExtractionResult;

export interface ExtractedFieldMeta {
  confidence: ExtractionConfidence;
  sourceQuote: string | null;
}

export interface NormalizedSkillsResult {
  skillIds: string[];
  matched: Array<{ raw: string; skillId: string; label: string }>;
  unmatched: string[];
}

export interface NormalizedCoursesResult {
  courseCodes: string[];
  matched: Array<{ raw: string; code: string; title: string }>;
  unmatched: string[];
}

export interface NormalizedCircularDraftPatch {
  title?: string;
  description?: string;
  type?: PostingType;
  stage?: ProjectStage;
  responsibilities: string[];
  requiredSkillIds: string[];
  preferredSkillIds: string[];
  requiredCourses: string[];
  minCgpa?: number;
  hoursPerWeek?: number;
  openings?: number;
  duration?: string;
  applyBy?: string;
  fundingType?: FundingType;
  authorshipPlan?: string;
}

export interface NormalizedCircularExtraction {
  extraction: CircularExtractionResult;
  normalizedRequiredSkills: NormalizedSkillsResult;
  normalizedPreferredSkills: NormalizedSkillsResult;
  normalizedRequiredCourses: NormalizedCoursesResult;
  unmatchedItems: {
    requiredSkills: string[];
    preferredSkills: string[];
    requiredCourses: string[];
  };
  draftPatch: NormalizedCircularDraftPatch;
  fieldMeta: Record<CircularFieldKey, ExtractedFieldMeta>;
}

function normalizeSkillKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

function normalizeSkillLooseKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[.&/_\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Maps extracted skill names or aliases onto the curated IUB CSE skills catalog.
 * Unknown skill strings are placed into `unmatched` instead of being kept silently.
 */
export function normalizeExtractedSkills(
  rawNames: string[],
  catalog: SkillCatalogItem[] = IUB_CSE_SKILLS_CATALOG
): NormalizedSkillsResult {
  const exactLookup = new Map<string, SkillCatalogItem>();
  const looseLookup = new Map<string, SkillCatalogItem>();

  for (const item of catalog) {
    const candidates = [item.id, item.slug, item.label, ...item.aliases];
    for (const candidate of candidates) {
      const exactKey = normalizeSkillKey(candidate);
      if (exactKey && !exactLookup.has(exactKey)) {
        exactLookup.set(exactKey, item);
      }

      const looseKey = normalizeSkillLooseKey(candidate);
      if (looseKey.length >= 2 && !looseLookup.has(looseKey)) {
        looseLookup.set(looseKey, item);
      }
    }
  }

  const seenSkillIds = new Set<string>();
  const seenUnmatched = new Set<string>();
  const skillIds: string[] = [];
  const matched: Array<{ raw: string; skillId: string; label: string }> = [];
  const unmatched: string[] = [];

  for (const raw of rawNames) {
    const trimmed = raw.trim();
    if (!trimmed) continue;

    const exactKey = normalizeSkillKey(trimmed);
    let hit = exactLookup.get(exactKey);

    if (!hit) {
      const looseKey = normalizeSkillLooseKey(trimmed);
      if (looseKey.length >= 2) {
        hit = looseLookup.get(looseKey);
      }
    }

    if (hit) {
      if (!seenSkillIds.has(hit.id)) {
        seenSkillIds.add(hit.id);
        skillIds.push(hit.id);
        matched.push({ raw: trimmed, skillId: hit.id, label: hit.label });
      }
    } else if (!seenUnmatched.has(exactKey)) {
      seenUnmatched.add(exactKey);
      unmatched.push(trimmed);
    }
  }

  return { skillIds, matched, unmatched };
}

function normalizeCourseLookupText(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Maps extracted course codes or titles onto the curated IUB CSE courses catalog.
 * Unknown course strings are placed into `unmatched` instead of being kept silently.
 */
export function normalizeExtractedCourses(
  rawCourses: string[],
  catalog: CourseCatalogItem[] = IUB_CSE_COURSES_CATALOG
): NormalizedCoursesResult {
  const byCode = new Map<string, CourseCatalogItem>();
  const byTitle = new Map<string, CourseCatalogItem>();

  for (const item of catalog) {
    byCode.set(item.code.toUpperCase(), item);
    byTitle.set(normalizeCourseLookupText(item.title), item);
  }

  const seenCodes = new Set<string>();
  const seenUnmatched = new Set<string>();
  const courseCodes: string[] = [];
  const matched: Array<{ raw: string; code: string; title: string }> = [];
  const unmatched: string[] = [];

  for (const raw of rawCourses) {
    const trimmed = raw.trim();
    if (!trimmed) continue;

    let hit: CourseCatalogItem | undefined;

    const codeMatch = trimmed.match(/\b([A-Za-z]{2,4})\s*[-:]?\s*(\d{3})\b/);
    if (codeMatch) {
      const canonicalCode = `${codeMatch[1]!.toUpperCase()} ${codeMatch[2]!}`;
      hit = byCode.get(canonicalCode);
    }

    if (!hit) {
      hit = byTitle.get(normalizeCourseLookupText(trimmed));
    }

    if (hit) {
      if (!seenCodes.has(hit.code)) {
        seenCodes.add(hit.code);
        courseCodes.push(hit.code);
        matched.push({ raw: trimmed, code: hit.code, title: hit.title });
      }
    } else {
      const unmatchedKey = normalizeCourseLookupText(trimmed);
      if (!seenUnmatched.has(unmatchedKey)) {
        seenUnmatched.add(unmatchedKey);
        unmatched.push(trimmed);
      }
    }
  }

  return { courseCodes, matched, unmatched };
}

/**
 * Normalizes a validated CircularExtractionResult against curated IUB CSE catalogs
 * and produces a structured draft patch + per-field confidence/citation metadata.
 */
export function normalizeCircularExtraction(
  extraction: CircularExtractionResult,
  catalogs?: {
    skills?: SkillCatalogItem[];
    courses?: CourseCatalogItem[];
  }
): NormalizedCircularExtraction {
  const skillsCatalog = catalogs?.skills ?? IUB_CSE_SKILLS_CATALOG;
  const coursesCatalog = catalogs?.courses ?? IUB_CSE_COURSES_CATALOG;

  const normalizedRequiredSkills = normalizeExtractedSkills(
    extraction.requiredSkills.value ?? [],
    skillsCatalog
  );
  const rawPreferredResult = normalizeExtractedSkills(
    extraction.preferredSkills.value ?? [],
    skillsCatalog
  );

  // Exclude skills already marked as required from preferredSkillIds cleanly.
  const requiredSkillSet = new Set(normalizedRequiredSkills.skillIds);
  const normalizedPreferredSkills: NormalizedSkillsResult = {
    skillIds: rawPreferredResult.skillIds.filter(
      (id) => !requiredSkillSet.has(id)
    ),
    matched: rawPreferredResult.matched.filter(
      (item) => !requiredSkillSet.has(item.skillId)
    ),
    unmatched: rawPreferredResult.unmatched,
  };

  const normalizedRequiredCourses = normalizeExtractedCourses(
    extraction.requiredCourses.value ?? [],
    coursesCatalog
  );

  const fieldKeys = Object.keys(extraction) as CircularFieldKey[];
  const fieldMeta = {} as Record<CircularFieldKey, ExtractedFieldMeta>;
  for (const key of fieldKeys) {
    const field = extraction[key];
    fieldMeta[key] = {
      confidence: field.confidence,
      sourceQuote: field.sourceQuote?.trim() ? field.sourceQuote.trim() : null,
    };
  }

  const draftPatch: NormalizedCircularDraftPatch = {
    title: extraction.title.value ?? undefined,
    description: extraction.description.value ?? undefined,
    type: extraction.type.value ?? undefined,
    stage: extraction.stage.value ?? undefined,
    responsibilities: extraction.responsibilities.value ?? [],
    requiredSkillIds: normalizedRequiredSkills.skillIds,
    preferredSkillIds: normalizedPreferredSkills.skillIds,
    requiredCourses: normalizedRequiredCourses.courseCodes,
    minCgpa:
      typeof extraction.minCgpa.value === "number"
        ? extraction.minCgpa.value
        : undefined,
    hoursPerWeek:
      typeof extraction.hoursPerWeek.value === "number"
        ? extraction.hoursPerWeek.value
        : undefined,
    openings:
      typeof extraction.openings.value === "number"
        ? extraction.openings.value
        : undefined,
    duration: extraction.duration.value ?? undefined,
    applyBy: extraction.applyBy.value ?? undefined,
    fundingType: extraction.fundingType.value ?? undefined,
    authorshipPlan: extraction.authorshipPlan.value ?? undefined,
  };

  return {
    extraction,
    normalizedRequiredSkills,
    normalizedPreferredSkills,
    normalizedRequiredCourses,
    unmatchedItems: {
      requiredSkills: normalizedRequiredSkills.unmatched,
      preferredSkills: normalizedPreferredSkills.unmatched,
      requiredCourses: normalizedRequiredCourses.unmatched,
    },
    draftPatch,
    fieldMeta,
  };
}
