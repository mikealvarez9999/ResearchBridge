import {
  CircularExtractionResultSchema,
  normalizeCircularExtraction,
  type NormalizedCircularExtraction,
} from "@/lib/ai/circular-schema";
import {
  IUB_CSE_COURSES_CATALOG,
  IUB_CSE_SKILLS_CATALOG,
} from "@/lib/data/seed-fixtures";
import type {
  CircularPdfAttachment,
  CourseCatalogItem,
  SkillCatalogItem,
} from "@/lib/types/domain";
import { validateCircularPdfFile } from "@/lib/validators/posting";

export interface DemoCircularExtractOptions {
  file: File;
  signal?: AbortSignal;
  skills?: SkillCatalogItem[];
  courses?: CourseCatalogItem[];
  stepDelayMs?: number;
  onProgress?: (progress: { percent: number; stage: string }) => void;
}

export interface DemoCircularExtractResponse {
  normalized: NormalizedCircularExtraction;
  circularFile: CircularPdfAttachment;
}

function createAbortError(): Error {
  if (typeof DOMException !== "undefined") {
    return new DOMException("Circular import was cancelled.", "AbortError");
  }
  const err = new Error("Circular import was cancelled.");
  err.name = "AbortError";
  return err;
}

async function sleepAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    throw createAbortError();
  }
  if (ms <= 0) return;

  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);

    function onAbort() {
      clearTimeout(timer);
      reject(createAbortError());
    }

    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

async function readPdfHeaderBytes(file: File): Promise<Uint8Array> {
  const slice = file.slice(0, 8);
  if (typeof slice.arrayBuffer === "function") {
    const buf = await slice.arrayBuffer();
    return new Uint8Array(buf);
  }
  if (typeof slice.text === "function") {
    const text = await slice.text();
    return new TextEncoder().encode(text);
  }
  return new Uint8Array();
}

function futureIsoDate(daysAhead: number): string {
  const date = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return date.toISOString().slice(0, 10);
}

function buildPresetExtraction(filename: string) {
  const lower = filename.toLowerCase();
  const applyByDate = futureIsoDate(24);

  if (lower.includes("nlp") || lower.includes("bangla") || lower.includes("rag")) {
    return CircularExtractionResultSchema.parse({
      title: {
        value: "Citation-Grounded Bangla Science QA Assistant",
        confidence: "high",
        sourceQuote:
          "Call for Research Assistants: Citation-Grounded Bangla Science QA Assistant (CSE Lab).",
      },
      description: {
        value:
          "Build and benchmark retrieval-augmented generation pipelines for Bangla science articles with span-level citation checks.",
        confidence: "high",
        sourceQuote:
          "Students will build and benchmark retrieval-augmented generation pipelines for Bangla science articles with span-level citation verification.",
      },
      type: {
        value: "research_assistant",
        confidence: "high",
        sourceQuote: "Position: Undergraduate Research Assistant (1 to 2 openings).",
      },
      stage: {
        value: "literature_review",
        confidence: "medium",
        sourceQuote: "Work starts with corpus audit and prior-art baseline setup.",
      },
      responsibilities: {
        value: [
          "Prepare Bangla question-evidence evaluation splits.",
          "Implement dense retrieval and reranking scripts in Python and PyTorch.",
          "Summarize ablation metrics in a reproducible LaTeX report.",
        ],
        confidence: "high",
        sourceQuote:
          "Tasks: prepare Bangla QA splits, run Python/PyTorch retrieval baselines, and compile a LaTeX report.",
      },
      requiredSkills: {
        value: ["Python", "Bangla NLP", "PyTorch", "Weights & Biases"],
        confidence: "high",
        sourceQuote:
          "Required: Python, Bangla NLP, PyTorch, Weights & Biases experience.",
      },
      preferredSkills: {
        value: ["Overleaf", "GitHub"],
        confidence: "medium",
        sourceQuote: "Preferred: Overleaf and GitHub workflow familiarity.",
      },
      requiredCourses: {
        value: ["CSE 417", "CSE 425", "CSE 490"],
        confidence: "high",
        sourceQuote: "Prerequisite coursework: CSE 417, CSE 425 (or CSE 490 seminar).",
      },
      minCgpa: {
        value: null,
        confidence: "not_found",
        sourceQuote: null,
      },
      hoursPerWeek: {
        value: 10,
        confidence: "high",
        sourceQuote: "Time commitment: 10 hours per week.",
      },
      openings: {
        value: 2,
        confidence: "medium",
        sourceQuote: "Seeking 1 to 2 motivated CSE undergraduates.",
      },
      duration: {
        value: "2 semesters",
        confidence: "low",
        sourceQuote: "Expected to span Spring and Summer cycles.",
      },
      applyBy: {
        value: applyByDate,
        confidence: "high",
        sourceQuote: `Application deadline: ${applyByDate}.`,
      },
      fundingType: {
        value: "unpaid_credit",
        confidence: "medium",
        sourceQuote: "Eligible for CSE 498/499 thesis or independent study credit.",
      },
      authorshipPlan: {
        value: null,
        confidence: "not_found",
        sourceQuote: null,
      },
    });
  }

  return CircularExtractionResultSchema.parse({
    title: {
      value: "Edge Vision Screening for Community Health Clinics",
      confidence: "high",
      sourceQuote:
        "Project Call: Edge Vision Screening for Community Health Clinics (IUB CSE).",
    },
    description: {
      value:
        "Train and quantize compact medical image classifiers that operate reliably on mid-range clinical tablets without cloud connectivity.",
      confidence: "high",
      sourceQuote:
        "Selected students will train and quantize compact medical image classifiers for offline clinical tablets.",
    },
    type: {
      value: "thesis",
      confidence: "high",
      sourceQuote: "Track: Undergraduate Thesis / Senior Research Opportunity.",
    },
    stage: {
      value: "data_collection",
      confidence: "medium",
      sourceQuote:
        "Currently assembling de-identified clinical validation splits.",
    },
    responsibilities: {
      value: [
        "Clean and validate de-identified fundus image splits.",
        "Benchmark INT8 quantized PyTorch vision backbones under 150ms latency.",
        "Document calibration curves and failure cases for IEEE submission.",
      ],
      confidence: "high",
      sourceQuote:
        "Responsibilities include dataset validation, PyTorch quantization benchmarks, and IEEE manuscript notes.",
    },
    requiredSkills: {
      value: ["Python", "PyTorch", "CV", "Weights & Biases"],
      confidence: "high",
      sourceQuote:
        "Required skills: Python, PyTorch, CV (OpenCV), and Weights & Biases.",
    },
    preferredSkills: {
      value: ["LaTeX", "GitHub"],
      confidence: "medium",
      sourceQuote: "Preferred: LaTeX and GitHub experience.",
    },
    requiredCourses: {
      value: ["CSE 317", "CSE425", "CSE 490"],
      confidence: "high",
      sourceQuote:
        "Courses required: CSE 317, CSE425 (recommended seminar: CSE 490).",
    },
    minCgpa: {
      value: null,
      confidence: "not_found",
      sourceQuote: null,
    },
    hoursPerWeek: {
      value: 12,
      confidence: "high",
      sourceQuote: "Commitment: 12 hours/week during term.",
    },
    openings: {
      value: 2,
      confidence: "high",
      sourceQuote: "Available seats: 2 undergraduate students.",
    },
    duration: {
      value: "6 to 8 months",
      confidence: "low",
      sourceQuote: "Typically spans two academic semesters.",
    },
    applyBy: {
      value: applyByDate,
      confidence: "high",
      sourceQuote: `Apply before ${applyByDate}.`,
    },
    fundingType: {
      value: "paid",
      confidence: "medium",
      sourceQuote: "Modest RA stipend available subject to grant cycle.",
    },
    authorshipPlan: {
      value: "Co-authorship based on experimental and manuscript contribution",
      confidence: "high",
      sourceQuote:
        "Co-authorship offered on resulting conference paper based on contribution.",
    },
  });
}

/**
 * Generates a valid synthetic `%PDF-1.4` circular File for testing and 1-click demo preview.
 */
export function createSampleCircularPdfFile(
  filename = "IUB_CSE_Vision_Circular_2027.pdf"
): File {
  const pdfContent = [
    "%PDF-1.4",
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >> endobj",
    "4 0 obj << /Length 96 >> stream",
    "BT /F1 12 Tf 48 740 Td (IUB CSE Edge Vision Screening Circular - 2 openings - 12 hrs/week) Tj ET",
    "endstream endobj",
    "%%EOF",
  ].join("\n");

  return new File([pdfContent], filename, { type: "application/pdf" });
}

/**
 * Deterministic, abortable Phase 3 circular extractor simulating Gemini 2.5 Flash PDF parsing.
 * Phase 4 swaps this client call for POST /api/postings/import-pdf.
 */
export async function extractCircularFromPdfDemo(
  options: DemoCircularExtractOptions
): Promise<DemoCircularExtractResponse> {
  const {
    file,
    signal,
    skills = IUB_CSE_SKILLS_CATALOG,
    courses = IUB_CSE_COURSES_CATALOG,
    stepDelayMs = 280,
    onProgress,
  } = options;

  if (signal?.aborted) {
    throw createAbortError();
  }

  const headerBytes = await readPdfHeaderBytes(file);
  const validation = validateCircularPdfFile(
    { name: file.name, type: file.type, size: file.size },
    headerBytes
  );
  if (!validation.ok) {
    throw new Error(validation.message);
  }

  onProgress?.({ percent: 25, stage: "Inspecting circular PDF structure..." });
  await sleepAbortable(stepDelayMs, signal);

  onProgress?.({
    percent: 65,
    stage: "Extracting requirements and matching IUB CSE catalog...",
  });
  await sleepAbortable(stepDelayMs, signal);

  const rawExtraction = buildPresetExtraction(file.name);
  const normalized = normalizeCircularExtraction(rawExtraction, {
    skills,
    courses,
  });

  onProgress?.({ percent: 95, stage: "Preparing AI review studio..." });
  await sleepAbortable(Math.round(stepDelayMs / 2), signal);

  onProgress?.({ percent: 100, stage: "Draft ready for faculty review." });

  const safeFileName = file.name.trim() || "circular.pdf";
  const circularFile: CircularPdfAttachment = {
    path: `demo/circulars/${Date.now()}-${safeFileName.replace(/[^a-zA-Z0-9._-]/g, "_")}`,
    name: safeFileName,
    sizeBytes: file.size,
    uploadedAt: new Date().toISOString(),
  };

  return {
    normalized,
    circularFile,
  };
}
