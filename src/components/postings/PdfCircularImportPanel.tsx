"use client";

import { useId, useRef, useState, type DragEvent } from "react";
import { Label, Popover, ProgressBar } from "@heroui/react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FileText,
  Quote,
  RotateCcw,
  SearchX,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { AppButton } from "@/components/ui/AppButton";
import { notifyToast } from "@/components/ui/ToastRegion";
import type {
  CircularFieldKey,
  ExtractionConfidence,
  NormalizedCircularExtraction,
} from "@/lib/ai/circular-schema";
import {
  createSampleCircularPdfFile,
  extractCircularFromPdfDemo,
} from "@/lib/ai/demo-extractor";
import {
  IUB_CSE_COURSES_CATALOG,
  IUB_CSE_SKILLS_CATALOG,
} from "@/lib/data/seed-fixtures";
import { formatFileSize } from "@/lib/format";
import { validateCircularPdfFile } from "@/lib/validators/posting";
import type {
  CircularPdfAttachment,
  CourseCatalogItem,
  FundingType,
  PostingType,
  ProjectStage,
  SkillCatalogItem,
} from "@/lib/types/domain";
import { cn } from "@/lib/utils";

export interface PdfCircularImportPanelProps {
  mode?: "faculty" | "staff";
  skills?: SkillCatalogItem[];
  courses?: CourseCatalogItem[];
  stepDelayMs?: number;
  onApplyDraft: (
    result: NormalizedCircularExtraction,
    circularFile: CircularPdfAttachment
  ) => void;
  onDiscard?: () => void;
  className?: string;
}

type ImportStatus = "idle" | "extracting" | "ready";

const FIELD_LABELS: Record<CircularFieldKey, string> = {
  title: "Project title",
  description: "Project description",
  type: "Posting type",
  stage: "Project stage",
  responsibilities: "Student responsibilities",
  requiredSkills: "Required skills",
  preferredSkills: "Preferred skills",
  requiredCourses: "Required CSE courses",
  minCgpa: "Minimum CGPA",
  hoursPerWeek: "Weekly hours",
  openings: "Openings",
  duration: "Duration",
  applyBy: "Application deadline",
  fundingType: "Funding arrangement",
  authorshipPlan: "Authorship plan",
};

export function ConfidenceBadge({
  confidence,
}: {
  confidence: ExtractionConfidence;
}) {
  if (confidence === "high") {
    return (
      <span className="inline-flex items-center gap-1 rounded-[var(--radius-pill)] border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2.5 py-0.5 text-xs font-medium text-[var(--status-success-fg)]">
        <CheckCircle2 className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>High confidence</span>
      </span>
    );
  }
  if (confidence === "medium") {
    return (
      <span className="inline-flex items-center gap-1 rounded-[var(--radius-pill)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2.5 py-0.5 text-xs font-medium text-[var(--status-warning-fg)]">
        <AlertTriangle className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>Medium confidence</span>
      </span>
    );
  }
  if (confidence === "low") {
    return (
      <span className="inline-flex items-center gap-1 rounded-[var(--radius-pill)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2.5 py-0.5 text-xs font-medium text-[var(--status-danger-fg)]">
        <AlertCircle className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>Low confidence</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-[var(--radius-pill)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--status-warning-fg)]">
      <SearchX className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span>Not found in circular</span>
    </span>
  );
}

export function SourceQuotePopover({
  fieldLabel,
  sourceQuote,
}: {
  fieldLabel: string;
  sourceQuote: string;
}) {
  return (
    <Popover>
      <Popover.Trigger
        aria-label={`Source quote for ${fieldLabel}`}
        className="inline-flex min-h-[44px] min-w-[44px] md:min-h-[30px] md:min-w-[30px] cursor-pointer items-center gap-1 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-card)] px-2 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
      >
        <Quote className="size-3.5 shrink-0 text-[var(--accent-primary)]" strokeWidth={1.75} aria-hidden="true" />
        <span>Source quote</span>
      </Popover.Trigger>
      <Popover.Content
        placement="top"
        className="rb-overlay max-w-sm border border-[var(--border-strong)] bg-[var(--surface-overlay)] p-3.5 text-[var(--ink-primary)]"
      >
        <Popover.Arrow />
        <Popover.Dialog className="space-y-1.5 outline-none">
          <Popover.Heading className="text-xs font-semibold text-[var(--ink-primary)]">
            Exact circular excerpt ({fieldLabel})
          </Popover.Heading>
          <blockquote className="rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-2.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
            &ldquo;{sourceQuote}&rdquo;
          </blockquote>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}

/**
 * Faculty-only AI PDF Circular Import Review Studio governed by
 * Microsoft Research Human-AI Interaction Guidelines (G1, G2, G8, G9, G11)
 * and Nielsen H-3 (cancelable async progress).
 * Renders null when `mode === "staff"`.
 */
export function PdfCircularImportPanel({
  mode = "faculty",
  skills = IUB_CSE_SKILLS_CATALOG,
  courses = IUB_CSE_COURSES_CATALOG,
  stepDelayMs,
  onApplyDraft,
  onDiscard,
  className,
}: PdfCircularImportPanelProps) {
  const fileInputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [status, setStatus] = useState<ImportStatus>("idle");
  const [isDragging, setIsDragging] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressStage, setProgressStage] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [extracted, setExtracted] = useState<NormalizedCircularExtraction | null>(
    null
  );
  const [circularFile, setCircularFile] = useState<CircularPdfAttachment | null>(
    null
  );

  // Hooks must remain unconditional above; enforce faculty-only rendering right here.
  if (mode === "staff") {
    return null;
  }

  async function startExtraction(file: File) {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setErrorMessage(null);
    setStatusNotice(null);
    setStatus("extracting");
    setProgressPercent(10);
    setProgressStage("Checking PDF file and reading contents...");

    try {
      const shouldUseLiveEndpoint =
        stepDelayMs === undefined &&
        typeof window !== "undefined" &&
        typeof fetch === "function" &&
        !navigator.userAgent.toLowerCase().includes("jsdom");

      if (shouldUseLiveEndpoint) {
        const headerSlice = new Uint8Array(await file.slice(0, 8).arrayBuffer());
        const localCheck = validateCircularPdfFile(file, headerSlice);
        if (!localCheck.ok) {
          throw new Error(localCheck.message);
        }

        setProgressPercent(40);
        setProgressStage("Uploading circular PDF and reading fields with Gemini...");

        const body = new FormData();
        body.append("file", file);

        const res = await fetch("/api/postings/import-pdf", {
          method: "POST",
          body,
          signal: controller.signal,
        });

        const payload = (await res.json().catch(() => null)) as {
          normalized?: NormalizedCircularExtraction;
          circularFile?: CircularPdfAttachment;
          message?: string;
          canContinueManually?: boolean;
        } | null;

        if (!res.ok) {
          if (payload?.circularFile) {
            setCircularFile(payload.circularFile);
          }
          throw new Error(
            payload?.message ??
              "We could not extract fields from that circular PDF. You can fill in the posting form manually below."
          );
        }

        if (!payload?.normalized || !payload.circularFile) {
          throw new Error(
            "Circular extraction returned an unexpected format. Enter the posting details manually below."
          );
        }

        setProgressPercent(100);
        setProgressStage("Extraction complete");
        setExtracted(payload.normalized);
        setCircularFile(payload.circularFile);
        setStatus("ready");
        setStatusNotice(
          "Circular draft extracted. Review highlighted items and apply to the posting form when ready."
        );
        return;
      }

      const response = await extractCircularFromPdfDemo({
        file,
        signal: controller.signal,
        skills,
        courses,
        stepDelayMs: stepDelayMs ?? 280,
        onProgress: ({ percent, stage }) => {
          setProgressPercent(percent);
          setProgressStage(stage);
        },
      });

      setExtracted(response.normalized);
      setCircularFile(response.circularFile);
      setStatus("ready");
      setStatusNotice(
        "Circular draft extracted. Review highlighted items and apply to the posting form when ready."
      );
    } catch (err) {
      const isAbort =
        (typeof err === "object" &&
          err !== null &&
          "name" in err &&
          (err as { name: unknown }).name === "AbortError") ||
        controller.signal.aborted;

      if (isAbort) {
        setStatus("idle");
        setProgressPercent(0);
        setProgressStage("");
        setStatusNotice("Import cancelled. No fields were changed.");
        return;
      }

      setStatus("idle");
      setProgressPercent(0);
      setProgressStage("");
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "We could not read that circular PDF. Check the file and try again, or fill in the form manually."
      );
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  function handleCancelImport() {
    abortControllerRef.current?.abort();
  }

  function handleDiscard() {
    abortControllerRef.current?.abort();
    setExtracted(null);
    setCircularFile(null);
    setStatus("idle");
    setProgressPercent(0);
    setProgressStage("");
    setErrorMessage(null);
    setStatusNotice("AI draft discarded. You can upload another circular or continue manually.");
    onDiscard?.();
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void startExtraction(file);
    }
  }

  function updateDraftField<K extends keyof NormalizedCircularExtraction["draftPatch"]>(
    key: K,
    value: NormalizedCircularExtraction["draftPatch"][K]
  ) {
    setExtracted((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        draftPatch: {
          ...prev.draftPatch,
          [key]: value,
        },
      };
    });
  }

  function handleApplyToForm() {
    if (!extracted || !circularFile) return;
    onApplyDraft(extracted, circularFile);
    notifyToast("AI circular draft applied", {
      description:
        "Review all fields below, complete any missing items, and confirm the review check before publishing.",
      variant: "accent",
    });
  }

  const skillLabelMap = Object.fromEntries(skills.map((s) => [s.id, s.label]));
  const unmatchedCount = extracted
    ? extracted.unmatchedItems.requiredSkills.length +
      extracted.unmatchedItems.preferredSkills.length +
      extracted.unmatchedItems.requiredCourses.length
    : 0;

  const notFoundFields = extracted
    ? (Object.keys(extracted.fieldMeta) as CircularFieldKey[]).filter(
        (key) => extracted.fieldMeta[key].confidence === "not_found"
      )
    : [];

  return (
    <section
      aria-labelledby="pdf-import-studio-heading"
      className={cn("rb-card space-y-5 p-5 sm:p-6", className)}
    >
      {/* HCI G1 Scope Banner */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-default)] pb-4">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-soft-fg)]">
              <Sparkles className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>AI-assisted draft, you must review</span>
            </span>
            <span className="text-xs text-[var(--ink-muted)]">
              Faculty-only PDF circular studio
            </span>
          </div>
          <h2
            id="pdf-import-studio-heading"
            className="font-heading text-lg font-semibold text-[var(--ink-primary)]"
          >
            Import from a recruitment circular PDF
          </h2>
          <p className="max-w-[70ch] text-xs leading-relaxed text-[var(--ink-secondary)]">
            Upload a department or lab PDF circular (up to 10 MB). ResearchBridge suggests structured fields mapped strictly to the curated IUB CSE skill and course catalogs, attaches the original PDF for students, and requires your explicit review before publishing.
          </p>
        </div>

        {status === "ready" ? (
          <AppButton
            type="button"
            variant="outline"
            onPress={handleDiscard}
            leftIcon={<RotateCcw className="size-4" strokeWidth={1.75} />}
            className="border-[var(--status-danger-border)] text-[var(--status-danger-fg)]"
          >
            Discard AI draft
          </AppButton>
        ) : null}
      </div>

      {/* Live screen-reader status announcement */}
      <div className="sr-only" aria-live="polite">
        {statusNotice ?? progressStage}
      </div>

      {statusNotice && status === "idle" ? (
        <div className="rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-xs text-[var(--ink-secondary)]">
          {statusNotice}
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-[var(--radius-control)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3.5 text-sm text-[var(--status-danger-fg)]"
        >
          <div className="space-y-0.5">
            <p className="font-semibold">Could not import circular PDF</p>
            <p className="text-xs leading-relaxed">{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            aria-label="Dismiss PDF error"
            className="inline-flex min-h-[44px] min-w-[44px] md:min-h-[32px] md:min-w-[32px] shrink-0 items-center justify-center rounded-[var(--radius-control)] hover:bg-[var(--surface-card)]"
          >
            <X className="size-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Upload Dropzone (Idle) */}
      {status === "idle" ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={cn(
            "flex flex-col items-start justify-between gap-4 rounded-[var(--radius-card)] border-2 border-dashed p-5 transition-colors sm:flex-row sm:items-center",
            isDragging
              ? "border-[var(--accent-primary)] bg-[var(--accent-soft)]"
              : "border-[var(--border-strong)] bg-[var(--surface-subtle)]"
          )}
        >
          <div className="flex items-start gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--accent-primary)]">
              <Upload className="size-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <label
                htmlFor={fileInputId}
                className="block cursor-pointer text-sm font-semibold text-[var(--ink-primary)] hover:underline"
              >
                Upload circular PDF (drag &amp; drop or choose file)
              </label>
              <p className="text-xs text-[var(--ink-secondary)]">
                Accepts standard `.pdf` files up to 10 MB. Nothing is published automatically.
              </p>
              <input
                ref={fileInputRef}
                id={fileInputId}
                type="file"
                accept=".pdf,application/pdf"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void startExtraction(file);
                }}
                className="sr-only"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <AppButton
              type="button"
              variant="primary"
              onPress={() => fileInputRef.current?.click()}
              leftIcon={<Upload className="size-4" strokeWidth={1.75} />}
            >
              Choose PDF file
            </AppButton>
            <AppButton
              type="button"
              variant="outline"
              onPress={() => void startExtraction(createSampleCircularPdfFile())}
              leftIcon={<FileText className="size-4" strokeWidth={1.75} />}
            >
              Load sample circular PDF
            </AppButton>
          </div>
        </div>
      ) : null}

      {/* Cancelable Progress UI (Nielsen H-3) */}
      {status === "extracting" ? (
        <div
          role="status"
          aria-busy="true"
          className="space-y-4 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-subtle)] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ProgressBar
              aria-label="Circular PDF extraction progress"
              value={progressPercent}
              className="min-w-[220px] flex-1"
            >
              <Label className="text-sm font-semibold text-[var(--ink-primary)]">
                {progressStage || "Extracting circular details..."}
              </Label>
              <ProgressBar.Output className="font-mono-id text-xs text-[var(--ink-secondary)]" />
              <ProgressBar.Track>
                <ProgressBar.Fill />
              </ProgressBar.Track>
            </ProgressBar>

            <AppButton
              type="button"
              variant="outline"
              onPress={handleCancelImport}
              leftIcon={<X className="size-4" strokeWidth={1.75} />}
            >
              Cancel import
            </AppButton>
          </div>
        </div>
      ) : null}

      {/* Review Studio (G2, G8, G9, G11) */}
      {status === "ready" && extracted && circularFile ? (
        <div className="space-y-5">
          {/* File & Summary Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-3.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <FileText
                className="size-4 shrink-0 text-[var(--status-info-fg)]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="truncate font-mono-id text-xs font-semibold text-[var(--ink-primary)]">
                  {circularFile.name}
                </p>
                <p className="text-xs text-[var(--ink-muted)]">
                  {formatFileSize(circularFile.sizeBytes)} · Attached to posting for students
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-medium text-[var(--ink-primary)]">
                Review extracted fields ({notFoundFields.length} not found in circular)
              </span>
            </div>
          </div>

          {notFoundFields.length > 0 ? (
            <div className="rounded-[var(--radius-control)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3.5 text-xs text-[var(--status-warning-fg)]">
              <p className="font-semibold">
                Some fields were not found in the circular PDF
              </p>
              <p className="mt-1 leading-relaxed">
                Missing items ({notFoundFields.map((k) => FIELD_LABELS[k]).join(", ")}) were left blank instead of guessed. Review or fill them below before publishing.
              </p>
            </div>
          ) : null}

          {unmatchedCount > 0 ? (
            <div className="rounded-[var(--radius-control)] border border-[var(--status-info-border)] bg-[var(--status-info-bg)] p-3.5 text-xs text-[var(--status-info-fg)]">
              <p className="font-semibold">
                Circular terms outside the curated IUB CSE catalog were held out safely
              </p>
              <p className="mt-1 leading-relaxed">
                Unmatched items:{" "}
                {[
                  ...extracted.unmatchedItems.requiredSkills,
                  ...extracted.unmatchedItems.preferredSkills,
                  ...extracted.unmatchedItems.requiredCourses,
                ].join(", ")}
                . You can mention them in the project description or pick closest curated tags in the form.
              </p>
            </div>
          ) : null}

          {/* G9 Inline Editable Review Grid */}
          <div className="grid gap-4 md:grid-cols-2">
            {/* Title */}
            <div className="space-y-2 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-card)] p-3.5 md:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="ai-review-title"
                  className="text-xs font-semibold text-[var(--ink-primary)]"
                >
                  Extracted project title
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <ConfidenceBadge confidence={extracted.fieldMeta.title.confidence} />
                  {extracted.fieldMeta.title.sourceQuote ? (
                    <SourceQuotePopover
                      fieldLabel="Project title"
                      sourceQuote={extracted.fieldMeta.title.sourceQuote}
                    />
                  ) : null}
                </div>
              </div>
              <input
                id="ai-review-title"
                type="text"
                value={extracted.draftPatch.title ?? ""}
                onChange={(e) => updateDraftField("title", e.target.value)}
                className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm text-[var(--ink-primary)]"
              />
            </div>

            {/* Type */}
            <div className="space-y-2 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-card)] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="ai-review-type"
                  className="text-xs font-semibold text-[var(--ink-primary)]"
                >
                  Posting type
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <ConfidenceBadge confidence={extracted.fieldMeta.type.confidence} />
                  {extracted.fieldMeta.type.sourceQuote ? (
                    <SourceQuotePopover
                      fieldLabel="Posting type"
                      sourceQuote={extracted.fieldMeta.type.sourceQuote}
                    />
                  ) : null}
                </div>
              </div>
              <select
                id="ai-review-type"
                value={extracted.draftPatch.type ?? "research_assistant"}
                onChange={(e) => updateDraftField("type", e.target.value as PostingType)}
                className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm text-[var(--ink-primary)]"
              >
                <option value="thesis">Thesis</option>
                <option value="senior_project">Senior Project</option>
                <option value="research_assistant">Research Assistant</option>
                <option value="volunteer">Volunteer Research</option>
              </select>
            </div>

            {/* Stage */}
            <div className="space-y-2 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-card)] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="ai-review-stage"
                  className="text-xs font-semibold text-[var(--ink-primary)]"
                >
                  Project stage
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <ConfidenceBadge confidence={extracted.fieldMeta.stage.confidence} />
                  {extracted.fieldMeta.stage.sourceQuote ? (
                    <SourceQuotePopover
                      fieldLabel="Project stage"
                      sourceQuote={extracted.fieldMeta.stage.sourceQuote}
                    />
                  ) : null}
                </div>
              </div>
              <select
                id="ai-review-stage"
                value={extracted.draftPatch.stage ?? "just_starting"}
                onChange={(e) => updateDraftField("stage", e.target.value as ProjectStage)}
                className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm text-[var(--ink-primary)]"
              >
                <option value="just_starting">Just starting</option>
                <option value="literature_review">Literature review</option>
                <option value="data_collection">Data collection</option>
                <option value="implementation">Implementation</option>
                <option value="writing">Writing &amp; defense</option>
              </select>
            </div>

            {/* Description */}
            <div className="space-y-2 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-card)] p-3.5 md:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="ai-review-description"
                  className="text-xs font-semibold text-[var(--ink-primary)]"
                >
                  Extracted description
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <ConfidenceBadge confidence={extracted.fieldMeta.description.confidence} />
                  {extracted.fieldMeta.description.sourceQuote ? (
                    <SourceQuotePopover
                      fieldLabel="Project description"
                      sourceQuote={extracted.fieldMeta.description.sourceQuote}
                    />
                  ) : null}
                </div>
              </div>
              <textarea
                id="ai-review-description"
                rows={3}
                value={extracted.draftPatch.description ?? ""}
                onChange={(e) => updateDraftField("description", e.target.value)}
                className="w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              />
            </div>

            {/* Minimum CGPA (often Not found in circular) */}
            <div
              className={cn(
                "space-y-2 rounded-[var(--radius-control)] border p-3.5",
                extracted.fieldMeta.minCgpa.confidence === "not_found"
                  ? "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)]"
                  : "border-[var(--border-default)] bg-[var(--surface-card)]"
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="ai-review-cgpa"
                  className="text-xs font-semibold text-[var(--ink-primary)]"
                >
                  Minimum CGPA (optional)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <ConfidenceBadge confidence={extracted.fieldMeta.minCgpa.confidence} />
                  {extracted.fieldMeta.minCgpa.sourceQuote ? (
                    <SourceQuotePopover
                      fieldLabel="Minimum CGPA"
                      sourceQuote={extracted.fieldMeta.minCgpa.sourceQuote}
                    />
                  ) : null}
                </div>
              </div>
              <input
                id="ai-review-cgpa"
                type="number"
                step="0.05"
                min={0}
                max={4}
                placeholder="Not found in circular (leave blank if no minimum)"
                value={extracted.draftPatch.minCgpa ?? ""}
                onChange={(e) => {
                  const val = e.target.value.trim();
                  updateDraftField("minCgpa", val === "" ? undefined : Number(val));
                }}
                className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 font-mono-id text-sm text-[var(--ink-primary)]"
              />
            </div>

            {/* Funding Type */}
            <div className="space-y-2 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-card)] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="ai-review-funding"
                  className="text-xs font-semibold text-[var(--ink-primary)]"
                >
                  Funding arrangement
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <ConfidenceBadge confidence={extracted.fieldMeta.fundingType.confidence} />
                  {extracted.fieldMeta.fundingType.sourceQuote ? (
                    <SourceQuotePopover
                      fieldLabel="Funding arrangement"
                      sourceQuote={extracted.fieldMeta.fundingType.sourceQuote}
                    />
                  ) : null}
                </div>
              </div>
              <select
                id="ai-review-funding"
                value={extracted.draftPatch.fundingType ?? "unpaid_credit"}
                onChange={(e) =>
                  updateDraftField("fundingType", e.target.value as FundingType)
                }
                className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm text-[var(--ink-primary)]"
              >
                <option value="unpaid_credit">Course credit / unpaid</option>
                <option value="paid">Paid stipend</option>
                <option value="volunteer">Volunteer</option>
              </select>
            </div>

            {/* Mapped Catalog Summary */}
            <div className="space-y-2 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-3.5 md:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--ink-primary)]">
                  Curated skills &amp; CSE courses matched
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <ConfidenceBadge
                    confidence={extracted.fieldMeta.requiredSkills.confidence}
                  />
                  {extracted.fieldMeta.requiredSkills.sourceQuote ? (
                    <SourceQuotePopover
                      fieldLabel="Required skills"
                      sourceQuote={extracted.fieldMeta.requiredSkills.sourceQuote}
                    />
                  ) : null}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 text-xs">
                {extracted.draftPatch.requiredSkillIds.map((id) => (
                  <span
                    key={`req-${id}`}
                    className="rounded-[var(--radius-pill)] border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2.5 py-0.5 font-medium text-[var(--accent-soft-fg)]"
                  >
                    {skillLabelMap[id] ?? id} (Required)
                  </span>
                ))}
                {extracted.draftPatch.preferredSkillIds.map((id) => (
                  <span
                    key={`pref-${id}`}
                    className="rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-card)] px-2.5 py-0.5 font-medium text-[var(--ink-secondary)]"
                  >
                    {skillLabelMap[id] ?? id} (Preferred)
                  </span>
                ))}
                {extracted.draftPatch.requiredCourses.map((code) => (
                  <span
                    key={`course-${code}`}
                    className="rounded-[var(--radius-pill)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-2.5 py-0.5 font-mono-id font-medium text-[var(--ink-primary)]"
                  >
                    {code}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* G8 + Apply Footer (16px+ destructive spacing) */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-default)] pt-4">
            <AppButton
              type="button"
              variant="outline"
              onPress={handleDiscard}
              leftIcon={<RotateCcw className="size-4" strokeWidth={1.75} />}
              className="border-[var(--status-danger-border)] text-[var(--status-danger-fg)]"
            >
              Discard AI draft
            </AppButton>

            <AppButton
              type="button"
              variant="primary"
              onPress={handleApplyToForm}
              leftIcon={<CheckCircle2 className="size-4" strokeWidth={1.75} />}
            >
              Apply draft to posting form
            </AppButton>
          </div>
        </div>
      ) : null}
    </section>
  );
}
