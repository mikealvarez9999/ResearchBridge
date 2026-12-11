import { google } from "@ai-sdk/google";
import { generateObject } from "ai";
import {
  CircularExtractionResultSchema,
  normalizeCircularExtraction,
  type NormalizedCircularExtraction,
} from "@/lib/ai/circular-schema";
import {
  IUB_CSE_COURSES_CATALOG,
  IUB_CSE_SKILLS_CATALOG,
} from "@/lib/data/seed-fixtures";
import { getEnv } from "@/lib/env";
import type { CourseCatalogItem, SkillCatalogItem } from "@/lib/types/domain";

export interface ExtractCircularOptions {
  pdfBytes: Uint8Array;
  filename: string;
  skills?: SkillCatalogItem[];
  courses?: CourseCatalogItem[];
  abortSignal?: AbortSignal;
}

export function isRateLimitError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const record = error as { statusCode?: unknown; status?: unknown; message?: unknown };
  if (record.statusCode === 429 || record.status === 429) return true;
  if (typeof record.message === "string") {
    return /429|rate.?limit|quota|resource.?exhausted|too many requests/i.test(
      record.message
    );
  }
  return false;
}

function buildCircularExtractionPrompt(
  skills: SkillCatalogItem[],
  courses: CourseCatalogItem[]
): string {
  const skillHints = skills.map((s) => s.label).join(", ");
  const courseHints = courses.map((c) => c.code).join(", ");

  return [
    "You are extracting structured undergraduate research posting fields from an IUB CSE faculty circular PDF.",
    "Only extract facts explicitly stated in the PDF. Never invent missing dates, CGPA minimums, pay, or skills.",
    "If a field is absent or ambiguous, set confidence to 'not_found', value to null, and sourceQuote to null.",
    "When a field is found, include a short verbatim sourceQuote from the circular and assign confidence: 'high' (explicit), 'medium' (clear context), or 'low' (uncertain).",
    `Prefer matching skill names from this curated IUB CSE catalog when applicable: ${skillHints}.`,
    `Prefer matching course codes from this curated IUB CSE catalog: ${courseHints}.`,
    "Format applyBy as YYYY-MM-DD when present.",
  ].join("\n");
}

/**
 * Extracts structured posting fields from a circular PDF using Gemini 2.5 Flash
 * via Vercel AI SDK (`generateObject`), normalizing skills and courses against
 * the curated IUB CSE catalog.
 */
export async function extractCircularWithGemini(
  options: ExtractCircularOptions
): Promise<NormalizedCircularExtraction> {
  const skills = options.skills ?? IUB_CSE_SKILLS_CATALOG;
  const courses = options.courses ?? IUB_CSE_COURSES_CATALOG;
  const env = getEnv();

  if (!env.hasGeminiApiKey && !process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()) {
    throw new Error("GEMINI_API_KEY_MISSING");
  }

  const { object } = await generateObject({
    model: google("gemini-2.5-flash"),
    schema: CircularExtractionResultSchema,
    abortSignal: options.abortSignal,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "file",
            data: options.pdfBytes,
            mediaType: "application/pdf",
            filename: options.filename,
          },
          {
            type: "text",
            text: buildCircularExtractionPrompt(skills, courses),
          },
        ],
      },
    ],
  });

  return normalizeCircularExtraction(object, { skills, courses });
}
