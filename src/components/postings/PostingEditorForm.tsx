"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  FileText,
  Plus,
  RotateCcw,
  Save,
  Send,
  Trash2,
} from "lucide-react";
import { PostingCard } from "@/components/patterns/PostingCard";
import {
  ConfidenceBadge,
  PdfCircularImportPanel,
  SourceQuotePopover,
} from "@/components/postings/PdfCircularImportPanel";
import { AppButton } from "@/components/ui/AppButton";
import { AppDatePicker } from "@/components/ui/AppDatePicker";
import { AppSelect, type SelectOption } from "@/components/ui/AppSelect";
import { AppSkillMultiSelect } from "@/components/ui/AppSkillMultiSelect";
import { notifyToast } from "@/components/ui/ToastRegion";
import type {
  CircularFieldKey,
  ExtractedFieldMeta,
  NormalizedCircularExtraction,
} from "@/lib/ai/circular-schema";
import { evaluateEligibility } from "@/lib/eligibility/evaluate";
import type {
  CircularPdfAttachment,
  CourseCatalogItem,
  FundingType,
  Posting,
  PostingType,
  ProjectStage,
  ProxyChannel,
  SkillCatalogItem,
} from "@/lib/types/domain";
import { cn } from "@/lib/utils";
import {
  validatePostingForm,
  type PostingFormInput,
} from "@/lib/validators/posting";
import { validateSafeHttpsUrl } from "@/lib/validators/url";

export interface PostingFormSubmitPayload extends PostingFormInput {
  circularPdf?: CircularPdfAttachment | null;
  status: "draft" | "open";
}

export interface PostingEditorFormProps {
  mode: "faculty" | "staff";
  initialData?: Partial<Posting>;
  facultyId?: string;
  facultyName?: string;
  facultyDesignation?: string;
  facultyOptions?: SelectOption[];
  skills: SkillCatalogItem[];
  courses: CourseCatalogItem[];
  stepDelayMs?: number;
  showPdfImport?: boolean;
  submitError?: string | null;
  isSubmitting?: boolean;
  onCancelHref?: string;
  onSubmit: (payload: PostingFormSubmitPayload) => void | Promise<void>;
}

const POSTING_TYPE_OPTIONS: SelectOption[] = [
  { id: "research_assistant", label: "Research Assistant" },
  { id: "thesis", label: "Thesis" },
  { id: "senior_project", label: "Senior Project" },
  { id: "volunteer", label: "Volunteer Research" },
];

const PROJECT_STAGE_OPTIONS: SelectOption[] = [
  { id: "just_starting", label: "Just starting" },
  { id: "literature_review", label: "Literature review" },
  { id: "data_collection", label: "Data collection" },
  { id: "implementation", label: "Implementation" },
  { id: "writing", label: "Writing & defense" },
];

const FUNDING_OPTIONS: SelectOption[] = [
  { id: "unpaid_credit", label: "Course credit / unpaid" },
  { id: "paid", label: "Paid stipend" },
  { id: "volunteer", label: "Volunteer" },
];

const PROXY_CHANNEL_OPTIONS: SelectOption[] = [
  { id: "email", label: "Email request" },
  { id: "in_person", label: "In-person office request" },
];

function defaultDeadlineIso(daysAhead = 21): string {
  const date = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return date.toISOString().slice(0, 10);
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function PostingEditorForm({
  mode,
  initialData,
  facultyId = "",
  facultyName = "Faculty Supervisor",
  facultyDesignation = "Faculty Member, CSE",
  facultyOptions = [],
  skills,
  courses,
  stepDelayMs = 280,
  showPdfImport = mode === "faculty",
  submitError,
  isSubmitting = false,
  onCancelHref = mode === "faculty" ? "/faculty/postings" : "/staff/postings",
  onSubmit,
}: PostingEditorFormProps) {
  const initialFacultyId =
    initialData?.facultyId || facultyId || facultyOptions[0]?.id || "";

  const [selectedFacultyId, setSelectedFacultyId] = useState(initialFacultyId);
  const [proxyChannel, setProxyChannel] = useState<ProxyChannel>(
    initialData?.proxyChannel ?? "email"
  );
  const [proxyReference, setProxyReference] = useState(
    initialData?.proxyReference ?? ""
  );
  const [emailFacultyCopy, setEmailFacultyCopy] = useState(true);

  const [title, setTitle] = useState(initialData?.title ?? "");
  const [type, setType] = useState<PostingType>(
    initialData?.type ?? "research_assistant"
  );
  const [stage, setStage] = useState<ProjectStage>(
    initialData?.stage ?? "just_starting"
  );
  const [description, setDescription] = useState(initialData?.description ?? "");
  const [responsibilities, setResponsibilities] = useState<string[]>(
    initialData?.responsibilities && initialData.responsibilities.length > 0
      ? initialData.responsibilities
      : [""]
  );
  const [openingsInput, setOpeningsInput] = useState(
    String(initialData?.openings ?? 2)
  );
  const [hoursInput, setHoursInput] = useState(
    String(initialData?.hoursPerWeek ?? 10)
  );
  const [duration, setDuration] = useState(
    initialData?.duration ?? "6 to 8 months"
  );
  const [fundingType, setFundingType] = useState<FundingType>(
    initialData?.fundingType ?? "unpaid_credit"
  );
  const [authorshipPlan, setAuthorshipPlan] = useState(
    initialData?.authorshipPlan ??
      "Co-authorship based on experimental and writing contribution"
  );
  const [minCgpaInput, setMinCgpaInput] = useState(
    typeof initialData?.minCgpa === "number"
      ? initialData.minCgpa.toFixed(2)
      : ""
  );
  const [requiredCourses, setRequiredCourses] = useState<string[]>(
    initialData?.requiredCourses ?? []
  );
  const [requiredSkillIds, setRequiredSkillIds] = useState<string[]>(
    initialData?.requiredSkillIds ?? []
  );
  const [preferredSkillIds, setPreferredSkillIds] = useState<string[]>(
    initialData?.preferredSkillIds ?? []
  );
  const [applyBy, setApplyBy] = useState(
    initialData?.applyBy ?? defaultDeadlineIso(21)
  );
  const [referenceUrl, setReferenceUrl] = useState(
    initialData?.referenceUrl ?? ""
  );
  const [circularPdf, setCircularPdf] = useState<CircularPdfAttachment | null>(
    initialData?.circularPdf ?? null
  );

  // AI PDF Import Review Tracking (HCI G2, G8, G9, G11)
  const [seededFromPdf, setSeededFromPdf] = useState(false);
  const [hasReviewedPdfSeed, setHasReviewedPdfSeed] = useState(false);
  const [extractionMeta, setExtractionMeta] = useState<
    Record<CircularFieldKey, ExtractedFieldMeta> | null
  >(null);

  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof PostingFormInput, string>>
  >({});
  const [localError, setLocalError] = useState<string | null>(null);

  const todayIso = useMemo(() => getTodayIso(), []);
  const skillLabels = useMemo(
    () => Object.fromEntries(skills.map((s) => [s.id, s.label])),
    [skills]
  );

  const parsedOpenings = Number(openingsInput);
  const parsedHours = Number(hoursInput);
  const parsedCgpa =
    minCgpaInput.trim() === "" ? undefined : Number(minCgpaInput);

  // Early on-blur inline error checks
  const titleError = useMemo(() => {
    if (fieldErrors.title) return fieldErrors.title;
    if (!touched.title) return undefined;
    if (title.trim().length < 8) {
      return "Enter a descriptive project title of at least 8 characters.";
    }
    return undefined;
  }, [fieldErrors.title, title, touched.title]);

  const descriptionError = useMemo(() => {
    if (fieldErrors.description) return fieldErrors.description;
    if (!touched.description) return undefined;
    if (description.trim().length < 30) {
      return `Describe the research goal in at least 30 characters (${description.trim().length}/30).`;
    }
    return undefined;
  }, [description, fieldErrors.description, touched.description]);

  const openingsError = useMemo(() => {
    if (fieldErrors.openings) return fieldErrors.openings;
    if (!touched.openings) return undefined;
    if (
      openingsInput.trim() === "" ||
      Number.isNaN(parsedOpenings) ||
      !Number.isInteger(parsedOpenings) ||
      parsedOpenings < 1 ||
      parsedOpenings > 20
    ) {
      return "Enter a whole number of student openings between 1 and 20.";
    }
    return undefined;
  }, [fieldErrors.openings, openingsInput, parsedOpenings, touched.openings]);

  const hoursError = useMemo(() => {
    if (fieldErrors.hoursPerWeek) return fieldErrors.hoursPerWeek;
    if (!touched.hoursPerWeek) return undefined;
    if (
      hoursInput.trim() === "" ||
      Number.isNaN(parsedHours) ||
      !Number.isInteger(parsedHours) ||
      parsedHours < 1 ||
      parsedHours > 40
    ) {
      return "Enter expected weekly hours as a whole number between 1 and 40.";
    }
    return undefined;
  }, [fieldErrors.hoursPerWeek, hoursInput, parsedHours, touched.hoursPerWeek]);

  const cgpaError = useMemo(() => {
    if (fieldErrors.minCgpa) return fieldErrors.minCgpa;
    if (!touched.minCgpa) return undefined;
    if (minCgpaInput.trim() === "") return undefined;
    if (
      parsedCgpa === undefined ||
      Number.isNaN(parsedCgpa) ||
      parsedCgpa < 0 ||
      parsedCgpa > 4
    ) {
      return "Enter a minimum CGPA between 0.00 and 4.00, or leave blank.";
    }
    return undefined;
  }, [fieldErrors.minCgpa, minCgpaInput, parsedCgpa, touched.minCgpa]);

  const applyByError = useMemo(() => {
    if (fieldErrors.applyBy) return fieldErrors.applyBy;
    if (!touched.applyBy) return undefined;
    if (!applyBy || applyBy <= todayIso) {
      return "Choose an application deadline after today so students have time to apply.";
    }
    return undefined;
  }, [applyBy, fieldErrors.applyBy, todayIso, touched.applyBy]);

  const referenceUrlError = useMemo(() => {
    if (fieldErrors.referenceUrl) return fieldErrors.referenceUrl;
    if (!touched.referenceUrl) return undefined;
    const trimmed = referenceUrl.trim();
    if (!trimmed) return undefined;
    const check = validateSafeHttpsUrl(trimmed);
    return check.ok ? undefined : check.message;
  }, [fieldErrors.referenceUrl, referenceUrl, touched.referenceUrl]);

  const authorshipError = useMemo(() => {
    if (fieldErrors.authorshipPlan) return fieldErrors.authorshipPlan;
    if (!touched.authorshipPlan) return undefined;
    if (authorshipPlan.trim().length < 5) {
      return "Explain the authorship or publication expectation in at least 5 characters.";
    }
    return undefined;
  }, [authorshipPlan, fieldErrors.authorshipPlan, touched.authorshipPlan]);

  const responsibilitiesError = useMemo(() => {
    if (fieldErrors.responsibilities) return fieldErrors.responsibilities;
    if (!touched.responsibilities) return undefined;
    const nonEmpty = responsibilities.map((r) => r.trim()).filter(Boolean);
    if (nonEmpty.length === 0) {
      return "Add at least one student responsibility before publishing.";
    }
    if (nonEmpty.some((item) => item.length < 5)) {
      return "Write at least 5 characters for each responsibility item.";
    }
    return undefined;
  }, [fieldErrors.responsibilities, responsibilities, touched.responsibilities]);

  function markTouched(field: string) {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setFieldErrors((prev) => {
      if (!(field in prev)) return prev;
      const copy = { ...prev };
      delete copy[field as keyof PostingFormInput];
      return copy;
    });
  }

  function handleApplyPdfDraft(
    normalized: NormalizedCircularExtraction,
    file: CircularPdfAttachment
  ) {
    const patch = normalized.draftPatch;
    if (patch.title) setTitle(patch.title);
    if (patch.description) setDescription(patch.description);
    if (patch.type) setType(patch.type);
    if (patch.stage) setStage(patch.stage);
    if (patch.responsibilities.length > 0) {
      setResponsibilities(patch.responsibilities);
    }
    if (patch.requiredSkillIds.length > 0) {
      setRequiredSkillIds(patch.requiredSkillIds);
    }
    if (patch.preferredSkillIds.length > 0) {
      setPreferredSkillIds(patch.preferredSkillIds);
    }
    if (patch.requiredCourses.length > 0) {
      setRequiredCourses(patch.requiredCourses);
    }
    if (typeof patch.minCgpa === "number") {
      setMinCgpaInput(patch.minCgpa.toFixed(2));
    } else if (normalized.fieldMeta.minCgpa.confidence === "not_found") {
      setMinCgpaInput("");
    }
    if (typeof patch.hoursPerWeek === "number") {
      setHoursInput(String(patch.hoursPerWeek));
    }
    if (typeof patch.openings === "number") {
      setOpeningsInput(String(patch.openings));
    }
    if (patch.duration) setDuration(patch.duration);
    if (patch.applyBy) setApplyBy(patch.applyBy);
    if (patch.fundingType) setFundingType(patch.fundingType);
    if (patch.authorshipPlan) setAuthorshipPlan(patch.authorshipPlan);

    setCircularPdf(file);
    setExtractionMeta(normalized.fieldMeta);
    setSeededFromPdf(true);
    setHasReviewedPdfSeed(false);
    setFieldErrors({});
    setLocalError(null);
  }

  function handleDiscardPdfSeed() {
    setSeededFromPdf(false);
    setHasReviewedPdfSeed(false);
    setExtractionMeta(null);
    setCircularPdf(initialData?.circularPdf ?? null);
    if (!initialData?.title) {
      setTitle("");
      setDescription("");
      setResponsibilities([""]);
      setRequiredSkillIds([]);
      setPreferredSkillIds([]);
      setRequiredCourses([]);
      setMinCgpaInput("");
    }
    notifyToast("AI draft cleared", {
      description: "Continue editing manually or upload a different circular.",
      variant: "default",
    });
  }

  function toggleCourse(code: string) {
    setRequiredCourses((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }

  function updateResponsibility(index: number, value: string) {
    setResponsibilities((prev) =>
      prev.map((item, idx) => (idx === index ? value : item))
    );
  }

  function addResponsibility() {
    setResponsibilities((prev) => [...prev, ""]);
  }

  function removeResponsibility(index: number) {
    setResponsibilities((prev) =>
      prev.length <= 1 ? [""] : prev.filter((_, idx) => idx !== index)
    );
  }

  async function submitWithStatus(targetStatus: "draft" | "open") {
    setLocalError(null);

    if (targetStatus === "open" && seededFromPdf && !hasReviewedPdfSeed) {
      setLocalError(
        "Confirm the mandatory AI draft review check before publishing this posting."
      );
      return;
    }

    const input: PostingFormInput = {
      facultyId: selectedFacultyId,
      proxyChannel: mode === "staff" ? proxyChannel : undefined,
      proxyReference: mode === "staff" ? proxyReference : undefined,
      emailFacultyCopy: mode === "staff" ? emailFacultyCopy : undefined,
      title,
      type,
      stage,
      description,
      responsibilities,
      openings: Number.isNaN(parsedOpenings) ? 0 : parsedOpenings,
      hoursPerWeek: Number.isNaN(parsedHours) ? 0 : parsedHours,
      duration,
      fundingType,
      authorshipPlan,
      requiredCourses,
      minCgpa:
        minCgpaInput.trim() === ""
          ? undefined
          : Number.isNaN(parsedCgpa)
            ? -1
            : parsedCgpa,
      requiredSkillIds,
      preferredSkillIds,
      applyBy,
      referenceUrl,
      status: targetStatus,
    };

    const validation = validatePostingForm(input, { mode });
    if (!validation.ok) {
      setFieldErrors(validation.fieldErrors);
      setLocalError(validation.message);
      setTouched({
        title: true,
        description: true,
        responsibilities: true,
        openings: true,
        hoursPerWeek: true,
        minCgpa: true,
        applyBy: true,
        referenceUrl: true,
        authorshipPlan: true,
      });
      return;
    }

    setFieldErrors({});
    await onSubmit({
      ...validation.data,
      circularPdf,
      status: targetStatus,
    });
  }

  function handleFormSubmit(event: FormEvent) {
    event.preventDefault();
    void submitWithStatus("open");
  }

  const activeFacultyMeta = useMemo(() => {
    if (mode === "staff") {
      const opt = facultyOptions.find((o) => o.id === selectedFacultyId);
      return {
        name: opt?.label ?? facultyName,
        designation: opt?.description ?? facultyDesignation,
      };
    }
    return { name: facultyName, designation: facultyDesignation };
  }, [facultyDesignation, facultyName, facultyOptions, mode, selectedFacultyId]);

  const previewPosting = useMemo<Posting>(
    () => ({
      id: initialData?.id ?? "preview-posting",
      facultyId: selectedFacultyId || "faculty-preview",
      facultyName: activeFacultyMeta.name,
      facultyDesignation: activeFacultyMeta.designation,
      title: title.trim() || "Untitled research project posting",
      type,
      stage,
      description:
        description.trim() ||
        "Add a clear project summary so IUB CSE students understand the research goal and expected deliverable.",
      responsibilities: responsibilities.map((r) => r.trim()).filter(Boolean),
      openings:
        !Number.isNaN(parsedOpenings) && parsedOpenings >= 1 ? parsedOpenings : 1,
      filledCount: initialData?.filledCount ?? 0,
      hoursPerWeek:
        !Number.isNaN(parsedHours) && parsedHours >= 1 ? parsedHours : 10,
      duration: duration.trim() || "6 months",
      fundingType,
      authorshipPlan: authorshipPlan.trim() || "Co-authorship based on contribution",
      requiredCourses,
      minCgpa:
        typeof parsedCgpa === "number" && !Number.isNaN(parsedCgpa)
          ? parsedCgpa
          : undefined,
      requiredSkillIds,
      preferredSkillIds,
      applyBy: applyBy || defaultDeadlineIso(21),
      referenceUrl: referenceUrl.trim() || undefined,
      status: initialData?.status ?? "open",
      circularPdf: circularPdf ?? undefined,
      createdAt: initialData?.createdAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }),
    [
      activeFacultyMeta.designation,
      activeFacultyMeta.name,
      applyBy,
      authorshipPlan,
      circularPdf,
      description,
      duration,
      fundingType,
      initialData?.createdAt,
      initialData?.filledCount,
      initialData?.id,
      initialData?.status,
      parsedCgpa,
      parsedHours,
      parsedOpenings,
      preferredSkillIds,
      referenceUrl,
      requiredCourses,
      requiredSkillIds,
      responsibilities,
      selectedFacultyId,
      stage,
      title,
      type,
    ]
  );

  // Sample student preview so faculty see how match badges render on Student Browse
  const previewEligibility = useMemo(
    () =>
      evaluateEligibility(
        {
          cgpa: 3.65,
          hoursPerWeek: 12,
          completedCourses: requiredCourses,
          skillIds: requiredSkillIds,
        },
        previewPosting,
        skillLabels
      ),
    [previewPosting, requiredCourses, requiredSkillIds, skillLabels]
  );

  function renderFieldCue(key: CircularFieldKey, label: string) {
    if (!seededFromPdf || !extractionMeta) return null;
    const meta = extractionMeta[key];
    return (
      <span className="inline-flex flex-wrap items-center gap-1.5">
        <ConfidenceBadge confidence={meta.confidence} />
        {meta.sourceQuote ? (
          <SourceQuotePopover fieldLabel={label} sourceQuote={meta.sourceQuote} />
        ) : null}
      </span>
    );
  }

  const coreCourses = courses.filter((c) => !c.code.startsWith("CSE 4"));
  const upperCourses = courses.filter((c) => c.code.startsWith("CSE 4"));

  const notFoundSummary = useMemo(() => {
    if (!seededFromPdf || !extractionMeta) return [];
    const labels: string[] = [];
    if (extractionMeta.minCgpa.confidence === "not_found" && !minCgpaInput.trim()) {
      labels.push("Minimum CGPA (left optional)");
    }
    if (
      extractionMeta.authorshipPlan.confidence === "not_found" &&
      !authorshipPlan.trim()
    ) {
      labels.push("Authorship plan");
    }
    return labels;
  }, [authorshipPlan, extractionMeta, minCgpaInput, seededFromPdf]);

  return (
    <div className="space-y-6">
      {showPdfImport && mode === "faculty" ? (
        <PdfCircularImportPanel
          mode={mode}
          skills={skills}
          courses={courses}
          stepDelayMs={stepDelayMs}
          onApplyDraft={handleApplyPdfDraft}
          onDiscard={handleDiscardPdfSeed}
        />
      ) : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,1fr)]">
        {/* Main Structured Form */}
        <form
          onSubmit={handleFormSubmit}
          noValidate
          className="rb-card min-w-0 space-y-6 p-5 sm:p-7"
        >
          {mode === "staff" ? (
            <section className="space-y-4 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4">
              <div className="space-y-1">
                <h2 className="font-heading text-base font-semibold text-[var(--ink-primary)]">
                  Proxy intake details
                </h2>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Record which faculty member requested this posting and how the request arrived at the CSE Office.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <AppSelect
                  label="Target faculty"
                  options={facultyOptions}
                  value={selectedFacultyId}
                  onChange={setSelectedFacultyId}
                  isRequired
                  errorMessage={fieldErrors.facultyId}
                />
                <AppSelect
                  label="Intake channel"
                  options={PROXY_CHANNEL_OPTIONS}
                  value={proxyChannel}
                  onChange={(val) => setProxyChannel(val as ProxyChannel)}
                  isRequired
                  errorMessage={fieldErrors.proxyChannel}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="posting-proxy-ref"
                  className="text-sm font-medium text-[var(--ink-primary)]"
                >
                  Reference note (optional)
                </label>
                <input
                  id="posting-proxy-ref"
                  type="text"
                  value={proxyReference}
                  onChange={(e) => setProxyReference(e.target.value)}
                  placeholder="e.g. Email request from Dr. Mahbub Alam on Dec 10"
                  className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
                />
              </div>

              <label
                htmlFor="posting-email-faculty-copy"
                className="flex min-h-[44px] cursor-pointer items-center gap-3 text-sm text-[var(--ink-primary)]"
              >
                <input
                  id="posting-email-faculty-copy"
                  type="checkbox"
                  checked={emailFacultyCopy}
                  onChange={(e) => setEmailFacultyCopy(e.target.checked)}
                  className="size-5 shrink-0 rounded border-[var(--border-strong)] accent-[var(--accent-primary)]"
                />
                <span>Email the faculty member a copy when published</span>
              </label>
            </section>
          ) : null}

          {/* Project Title */}
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="posting-title"
                className="text-sm font-medium text-[var(--ink-primary)]"
              >
                Project title <span className="text-[var(--status-danger-fg)]">*</span>
              </label>
              {renderFieldCue("title", "Project title")}
            </div>
            <input
              id="posting-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => markTouched("title")}
              placeholder="e.g. Lightweight Diabetic Retinopathy Screening for Rural Clinics"
              aria-invalid={Boolean(titleError)}
              aria-describedby={titleError ? "posting-title-error" : undefined}
              className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
            />
            {titleError ? (
              <p id="posting-title-error" role="alert" className="text-xs text-[var(--status-danger-fg)]">
                {titleError}
              </p>
            ) : null}
          </div>

          {/* Type, Stage, Funding */}
          <div className="grid gap-4 sm:grid-cols-3">
            <AppSelect
              label="Project type"
              options={POSTING_TYPE_OPTIONS}
              value={type}
              onChange={(val) => setType(val as PostingType)}
              isRequired
            />
            <AppSelect
              label="Current stage"
              options={PROJECT_STAGE_OPTIONS}
              value={stage}
              onChange={(val) => setStage(val as ProjectStage)}
              isRequired
            />
            <AppSelect
              label="Funding / credit"
              options={FUNDING_OPTIONS}
              value={fundingType}
              onChange={(val) => setFundingType(val as FundingType)}
              isRequired
            />
          </div>

          {/* Description */}
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="posting-description"
                className="text-sm font-medium text-[var(--ink-primary)]"
              >
                Project summary &amp; research context{" "}
                <span className="text-[var(--status-danger-fg)]">*</span>
              </label>
              {renderFieldCue("description", "Project description")}
            </div>
            <textarea
              id="posting-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={() => markTouched("description")}
              placeholder="Explain what the student will investigate, datasets or systems involved, and the expected outcome..."
              aria-invalid={Boolean(descriptionError)}
              aria-describedby={
                descriptionError ? "posting-description-error" : undefined
              }
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 py-2.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
            />
            {descriptionError ? (
              <p
                id="posting-description-error"
                role="alert"
                className="text-xs text-[var(--status-danger-fg)]"
              >
                {descriptionError}
              </p>
            ) : null}
          </div>

          {/* Responsibilities */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-[var(--ink-primary)]">
                Student responsibilities{" "}
                <span className="text-[var(--status-danger-fg)]">*</span>
              </span>
              {renderFieldCue("responsibilities", "Student responsibilities")}
            </div>
            <div className="space-y-2">
              {responsibilities.map((item, idx) => (
                <div key={`resp-${idx}`} className="flex items-center gap-2">
                  <input
                    type="text"
                    aria-label={`Responsibility ${idx + 1}`}
                    value={item}
                    onChange={(e) => updateResponsibility(idx, e.target.value)}
                    onBlur={() => markTouched("responsibilities")}
                    placeholder="e.g. Clean and benchmark baseline PyTorch vision models"
                    className="min-h-[44px] flex-1 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
                  />
                  <button
                    type="button"
                    onClick={() => removeResponsibility(idx)}
                    aria-label={`Remove responsibility ${idx + 1}`}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-default)] text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--status-danger-fg)]"
                  >
                    <Trash2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
            <AppButton
              type="button"
              variant="outline"
              size="sm"
              onPress={addResponsibility}
              leftIcon={<Plus className="size-4" strokeWidth={1.75} />}
            >
              Add responsibility
            </AppButton>
            {responsibilitiesError ? (
              <p role="alert" className="text-xs text-[var(--status-danger-fg)]">
                {responsibilitiesError}
              </p>
            ) : null}
          </div>

          {/* Logistics & Eligibility Criteria */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="posting-openings"
                className="text-sm font-medium text-[var(--ink-primary)]"
              >
                Openings <span className="text-[var(--status-danger-fg)]">*</span>
              </label>
              <input
                id="posting-openings"
                type="number"
                min={1}
                max={20}
                value={openingsInput}
                onChange={(e) => setOpeningsInput(e.target.value)}
                onBlur={() => markTouched("openings")}
                aria-invalid={Boolean(openingsError)}
                className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 font-mono-id text-sm text-[var(--ink-primary)]"
              />
              {openingsError ? (
                <p role="alert" className="text-xs text-[var(--status-danger-fg)]">
                  {openingsError}
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="posting-hours"
                className="text-sm font-medium text-[var(--ink-primary)]"
              >
                Hours / week <span className="text-[var(--status-danger-fg)]">*</span>
              </label>
              <input
                id="posting-hours"
                type="number"
                min={1}
                max={40}
                value={hoursInput}
                onChange={(e) => setHoursInput(e.target.value)}
                onBlur={() => markTouched("hoursPerWeek")}
                aria-invalid={Boolean(hoursError)}
                className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 font-mono-id text-sm text-[var(--ink-primary)]"
              />
              {hoursError ? (
                <p role="alert" className="text-xs text-[var(--status-danger-fg)]">
                  {hoursError}
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="posting-cgpa"
                className="text-sm font-medium text-[var(--ink-primary)]"
              >
                Minimum CGPA
              </label>
              <input
                id="posting-cgpa"
                type="text"
                inputMode="decimal"
                value={minCgpaInput}
                onChange={(e) =>
                  setMinCgpaInput(e.target.value.replace(/[^0-9.]/g, ""))
                }
                onBlur={() => markTouched("minCgpa")}
                placeholder="Optional (e.g. 3.20)"
                aria-invalid={Boolean(cgpaError)}
                className={cn(
                  "min-h-[44px] w-full rounded-[var(--radius-control)] border px-3 font-mono-id text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]",
                  seededFromPdf &&
                    extractionMeta?.minCgpa.confidence === "not_found" &&
                    !minCgpaInput.trim()
                    ? "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)]"
                    : "border-[var(--border-strong)] bg-[var(--surface-card)]"
                )}
              />
              {cgpaError ? (
                <p role="alert" className="text-xs text-[var(--status-danger-fg)]">
                  {cgpaError}
                </p>
              ) : (
                renderFieldCue("minCgpa", "Minimum CGPA")
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="posting-duration"
                className="text-sm font-medium text-[var(--ink-primary)]"
              >
                Duration <span className="text-[var(--status-danger-fg)]">*</span>
              </label>
              <input
                id="posting-duration"
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                onBlur={() => markTouched("duration")}
                placeholder="e.g. 6 to 8 months"
                className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm text-[var(--ink-primary)]"
              />
            </div>
          </div>

          {/* Deadline + Optional Reference HTTPS Link */}
          <div className="grid gap-4 sm:grid-cols-2">
            <AppDatePicker
              label="Application deadline"
              value={applyBy}
              onChange={(iso) => {
                setApplyBy(iso);
                markTouched("applyBy");
              }}
              disallowPastDates
              isRequired
              errorMessage={applyByError}
              description="Students can apply through this date."
            />

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="posting-reference-url"
                className="text-sm font-medium text-[var(--ink-primary)]"
              >
                Reference or lab link (optional, https://)
              </label>
              <input
                id="posting-reference-url"
                type="url"
                value={referenceUrl}
                onChange={(e) => setReferenceUrl(e.target.value)}
                onBlur={() => markTouched("referenceUrl")}
                placeholder="https://cse.iub.edu.bd/labs/..."
                aria-invalid={Boolean(referenceUrlError)}
                aria-describedby={
                  referenceUrlError ? "posting-reference-url-error" : undefined
                }
                className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
              />
              {referenceUrlError ? (
                <p
                  id="posting-reference-url-error"
                  role="alert"
                  className="text-xs text-[var(--status-danger-fg)]"
                >
                  {referenceUrlError}
                </p>
              ) : (
                <p className="text-xs text-[var(--ink-muted)]">
                  Optional HTTPS link to lab notes, preprint, or project brief.
                </p>
              )}
            </div>
          </div>

          {/* Authorship Plan */}
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="posting-authorship"
                className="text-sm font-medium text-[var(--ink-primary)]"
              >
                Authorship &amp; credit plan{" "}
                <span className="text-[var(--status-danger-fg)]">*</span>
              </label>
              {renderFieldCue("authorshipPlan", "Authorship plan")}
            </div>
            <input
              id="posting-authorship"
              type="text"
              value={authorshipPlan}
              onChange={(e) => setAuthorshipPlan(e.target.value)}
              onBlur={() => markTouched("authorshipPlan")}
              placeholder="e.g. Co-authorship based on experimental and writing contribution"
              aria-invalid={Boolean(authorshipError)}
              className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm text-[var(--ink-primary)]"
            />
            {authorshipError ? (
              <p role="alert" className="text-xs text-[var(--status-danger-fg)]">
                {authorshipError}
              </p>
            ) : null}
          </div>

          {/* Curated Required & Preferred Skills */}
          <div className="space-y-4 border-t border-[var(--border-default)] pt-5">
            <AppSkillMultiSelect
              label="Required skills (curated IUB CSE catalog)"
              options={skills}
              selectedIds={requiredSkillIds}
              onChange={setRequiredSkillIds}
              description="Used directly in deterministic student eligibility scoring."
            />

            <AppSkillMultiSelect
              label="Preferred bonus skills (optional)"
              options={skills.filter((s) => !requiredSkillIds.includes(s.id))}
              selectedIds={preferredSkillIds}
              onChange={setPreferredSkillIds}
              description="Bonus preparation signals that do not block standard eligibility."
            />
          </div>

          {/* Required CSE Courses */}
          <fieldset className="space-y-3 border-t border-[var(--border-default)] pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <legend className="text-sm font-medium text-[var(--ink-primary)]">
                Required IUB CSE prerequisite courses (optional)
              </legend>
              {renderFieldCue("requiredCourses", "Required courses")}
            </div>

            {[
              { heading: "Core CSE courses (200 to 300 level)", items: coreCourses },
              { heading: "Upper-level electives & capstone (400 level)", items: upperCourses },
            ].map((group) => (
              <div key={group.heading} className="space-y-2">
                <p className="text-xs font-semibold text-[var(--ink-muted)]">
                  {group.heading}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {group.items.map((course) => {
                    const checked = requiredCourses.includes(course.code);
                    return (
                      <button
                        key={course.code}
                        type="button"
                        aria-pressed={checked}
                        onClick={() => toggleCourse(course.code)}
                        className={cn(
                          "flex min-h-[44px] items-center justify-between gap-2 rounded-[var(--radius-control)] border px-3 py-2 text-left text-xs font-medium transition-colors",
                          checked
                            ? "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]"
                            : "border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
                        )}
                      >
                        <span className="min-w-0">
                          <span className="font-mono-id font-semibold text-[var(--ink-primary)]">
                            {course.code}
                          </span>{" "}
                          <span>{course.title}</span>
                        </span>
                        {checked ? (
                          <Check className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </fieldset>

          {/* Attached Circular PDF Summary */}
          {circularPdf ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border border-[var(--status-info-border)] bg-[var(--status-info-bg)] p-3.5 text-xs text-[var(--status-info-fg)]">
              <div className="flex min-w-0 items-center gap-2">
                <FileText className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="truncate font-mono-id font-semibold">
                  {circularPdf.name}
                </span>
                <span>attached for students</span>
              </div>
              <button
                type="button"
                onClick={() => setCircularPdf(null)}
                className="inline-flex min-h-[44px] md:min-h-[32px] items-center gap-1 rounded-[var(--radius-control)] border border-[var(--status-info-border)] bg-[var(--surface-card)] px-2.5 text-xs font-medium text-[var(--ink-primary)]"
              >
                Remove PDF
              </button>
            </div>
          ) : null}

          {/* Mandatory AI Review Gate (HCI G9) */}
          {seededFromPdf ? (
            <div className="space-y-3 rounded-[var(--radius-control)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-4">
              <div className="flex items-start gap-2.5 text-xs text-[var(--status-warning-fg)]">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-semibold">
                    Mandatory review required before publishing AI-imported circular
                  </p>
                  <p className="leading-relaxed">
                    Verify all extracted dates, skills, courses, and funding notes against the original circular PDF.
                    {notFoundSummary.length > 0
                      ? ` Note: ${notFoundSummary.join(", ")} not found in circular.`
                      : ""}
                  </p>
                </div>
              </div>

              <label
                htmlFor="posting-ai-review-confirm"
                className="flex min-h-[44px] cursor-pointer items-start gap-3 text-sm font-medium text-[var(--ink-primary)]"
              >
                <input
                  id="posting-ai-review-confirm"
                  type="checkbox"
                  checked={hasReviewedPdfSeed}
                  onChange={(e) => setHasReviewedPdfSeed(e.target.checked)}
                  className="mt-0.5 size-5 shrink-0 rounded border-[var(--border-strong)] accent-[var(--accent-primary)]"
                />
                <span className="leading-relaxed">
                  I have reviewed the AI-extracted fields and confirmed missing items before publishing
                </span>
              </label>
            </div>
          ) : null}

          {localError || submitError ? (
            <div
              role="alert"
              className="rounded-[var(--radius-control)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3.5 text-sm text-[var(--status-danger-fg)]"
            >
              {localError ?? submitError}
            </div>
          ) : null}

          {/* Form Action Footer */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-default)] pt-5">
            <div className="flex flex-wrap items-center gap-4">
              <Link
                href={onCancelHref}
                className="inline-flex min-h-[44px] md:min-h-[38px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
              >
                <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Cancel</span>
              </Link>

              {seededFromPdf ? (
                <AppButton
                  type="button"
                  variant="outline"
                  onPress={handleDiscardPdfSeed}
                  leftIcon={<RotateCcw className="size-4" strokeWidth={1.75} />}
                  className="border-[var(--status-danger-border)] text-[var(--status-danger-fg)]"
                >
                  Reset AI fields
                </AppButton>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {mode === "faculty" ? (
                <AppButton
                  type="button"
                  variant="outline"
                  isDisabled={isSubmitting}
                  onPress={() => void submitWithStatus("draft")}
                  leftIcon={<Save className="size-4" strokeWidth={1.75} />}
                >
                  Save draft
                </AppButton>
              ) : null}

              <AppButton
                type="submit"
                variant="primary"
                isLoading={isSubmitting}
                loadingLabel="Publishing..."
                isDisabled={seededFromPdf && !hasReviewedPdfSeed}
                disabledReason={
                  seededFromPdf && !hasReviewedPdfSeed
                    ? "Check the mandatory AI review box above before publishing."
                    : undefined
                }
                leftIcon={<Send className="size-4" strokeWidth={1.75} />}
              >
                Publish posting
              </AppButton>
            </div>
          </div>
        </form>

        {/* Live Student PostingCard Preview */}
        <aside
          aria-label="Live student card preview"
          className="min-w-0 space-y-4 xl:sticky xl:top-24 xl:self-start"
        >
          <section
            role="region"
            aria-label="Live student card preview"
            className="space-y-3"
          >
            <div className="flex items-center justify-between gap-2 px-0.5">
              <h2 className="font-heading text-lg font-semibold text-[var(--ink-primary)]">
                Live student card preview
              </h2>
              <span className="font-mono-id text-xs text-[var(--ink-muted)]">
                Browse view
              </span>
            </div>
            <p className="px-0.5 text-xs text-[var(--ink-secondary)]">
              Previewing how students see your posting with sample 3.65 CGPA and matched criteria badges.
            </p>

            <PostingCard
              previewMode
              posting={previewPosting}
              eligibility={previewEligibility}
              isSaved={false}
              onToggleSave={() => {}}
            />
          </section>
        </aside>
      </div>
    </div>
  );
}
