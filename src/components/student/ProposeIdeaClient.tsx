"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Lightbulb,
  Lock,
  MapPin,
  Plus,
  Search,
  Send,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { AppButton } from "@/components/ui/AppButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { notifyToast } from "@/components/ui/ToastRegion";
import { DEMO_ROLE_USER_IDS } from "@/lib/data/seed-fixtures";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { mapUserError } from "@/lib/errors/user-messages";
import type { FacultyProfile, IdeaProposal } from "@/lib/types/domain";
import { cn } from "@/lib/utils";
import { validateSafeHttpsUrl } from "@/lib/validators/url";

const DRAFT_STORAGE_KEY = "researchbridge.proposal.draft.v1";

const WEEK_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu"] as const;
const TIME_SLOTS = [
  { id: "morning", label: "Morning (9:30 AM - 12:30 PM)" },
  { id: "afternoon", label: "Afternoon (1:30 PM - 4:30 PM)" },
  { id: "late", label: "Late (4:30 PM - 6:30 PM)" },
] as const;

type WizardStep = 1 | 2 | 3;

interface SavedDraftState {
  draftId: string;
  selectedFacultyId: string | null;
  title: string;
  problem: string;
  approach: string;
  expectedOutcome: string;
  supportingUrl: string;
  teammateIubIds: string[];
  selectedSlots: string[];
  updatedAt: string;
}

function createDraftId(): string {
  return `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function formatSlotsSummary(slotKeys: string[]): string {
  if (slotKeys.length === 0) return "";
  const byDay = new Map<string, string[]>();
  for (const key of slotKeys) {
    const [day, slotId] = key.split(":");
    if (!day || !slotId) continue;
    const slotLabel =
      slotId === "morning"
        ? "Morning"
        : slotId === "afternoon"
          ? "Afternoon"
          : "Late Afternoon";
    const list = byDay.get(day) ?? [];
    list.push(slotLabel);
    byDay.set(day, list);
  }
  return Array.from(byDay.entries())
    .map(([day, labels]) => `${day} (${labels.join(", ")})`)
    .join("; ");
}

function readSavedDraftFromStorage(): SavedDraftState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedDraftState;
    return parsed && parsed.draftId ? parsed : null;
  } catch {
    return null;
  }
}

export function ProposeIdeaClient() {
  const { snapshot, repository } = useDemoStore();
  const searchParams = useSearchParams();
  const studentId = DEMO_ROLE_USER_IDS.student;

  const queryFacultyId = searchParams.get("facultyId");
  const queryCloneFrom = searchParams.get("cloneFrom");

  const clonedFromProposal = useMemo<IdeaProposal | null>(() => {
    if (!queryCloneFrom) return null;
    return (
      snapshot.proposals.find(
        (p) =>
          p.id === queryCloneFrom &&
          p.studentId === studentId &&
          p.status === "declined"
      ) ?? null
    );
  }, [queryCloneFrom, snapshot.proposals, studentId]);

  const [step, setStep] = useState<WizardStep>(1);
  const [draftId, setDraftId] = useState<string>("draft-initial");
  const [selectedFacultyId, setSelectedFacultyId] = useState<string | null>(() => {
    if (clonedFromProposal) return null;
    if (queryFacultyId) {
      const target = snapshot.facultyProfiles[queryFacultyId];
      if (target && target.acceptingProposals) return target.userId;
    }
    return null;
  });

  // Step 1 filters
  const [facultyQuery, setFacultyQuery] = useState("");
  const [onlyOpenFaculty, setOnlyOpenFaculty] = useState(false);

  // Step 2 fields
  const [title, setTitle] = useState(() => clonedFromProposal?.title ?? "");
  const [problem, setProblem] = useState(() => clonedFromProposal?.problem ?? "");
  const [approach, setApproach] = useState(() => clonedFromProposal?.approach ?? "");
  const [expectedOutcome, setExpectedOutcome] = useState(
    () => clonedFromProposal?.expectedOutcome ?? ""
  );
  const [supportingUrl, setSupportingUrl] = useState(
    () => clonedFromProposal?.supportingUrl ?? ""
  );
  const [teammateInput, setTeammateInput] = useState("");
  const [teammateError, setTeammateError] = useState<string | null>(null);
  const [teammateIubIds, setTeammateIubIds] = useState<string[]>(() =>
    clonedFromProposal ? [...clonedFromProposal.teammateIubIds] : []
  );
  const [selectedSlots, setSelectedSlots] = useState<string[]>([]);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);

  // Hydrate saved draft from localStorage after mount (SSR-safe, only when not cloning)
  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      if (clonedFromProposal) {
        setDraftId(createDraftId());
        return;
      }
      const saved = readSavedDraftFromStorage();
      if (!saved) {
        setDraftId(createDraftId());
        return;
      }
      setDraftId(saved.draftId);
      if (!queryFacultyId && saved.selectedFacultyId) {
        const target = snapshot.facultyProfiles[saved.selectedFacultyId];
        if (target && target.acceptingProposals) {
          setSelectedFacultyId(target.userId);
        }
      }
      setTitle(saved.title ?? "");
      setProblem(saved.problem ?? "");
      setApproach(saved.approach ?? "");
      setExpectedOutcome(saved.expectedOutcome ?? "");
      setSupportingUrl(saved.supportingUrl ?? "");
      setTeammateIubIds(
        Array.isArray(saved.teammateIubIds) ? saved.teammateIubIds : []
      );
      setSelectedSlots(
        Array.isArray(saved.selectedSlots) ? saved.selectedSlots : []
      );
      setDraftSavedAt(saved.updatedAt ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [clonedFromProposal, queryFacultyId, snapshot.facultyProfiles]);

  // Submission state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedProposal, setSubmittedProposal] = useState<IdeaProposal | null>(null);

  const facultyList = useMemo(
    () => Object.values(snapshot.facultyProfiles),
    [snapshot.facultyProfiles]
  );

  // Auto-save draft to localStorage
  useEffect(() => {
    if (submittedProposal || typeof window === "undefined") return;
    const hasContent =
      Boolean(selectedFacultyId) ||
      Boolean(title.trim()) ||
      Boolean(problem.trim()) ||
      Boolean(approach.trim()) ||
      Boolean(expectedOutcome.trim()) ||
      Boolean(supportingUrl.trim()) ||
      teammateIubIds.length > 0 ||
      selectedSlots.length > 0;
    if (!hasContent) return;

    const timer = window.setTimeout(() => {
      const nowLabel = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      const payload: SavedDraftState = {
        draftId,
        selectedFacultyId,
        title,
        problem,
        approach,
        expectedOutcome,
        supportingUrl,
        teammateIubIds,
        selectedSlots,
        updatedAt: nowLabel,
      };
      try {
        window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
        setDraftSavedAt(nowLabel);
      } catch {
        // Ignore storage quota errors
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [
    approach,
    draftId,
    expectedOutcome,
    problem,
    selectedFacultyId,
    selectedSlots,
    submittedProposal,
    supportingUrl,
    teammateIubIds,
    title,
  ]);

  const selectedFaculty: FacultyProfile | null = selectedFacultyId
    ? snapshot.facultyProfiles[selectedFacultyId] ?? null
    : null;

  const filteredFaculty = useMemo(() => {
    const q = facultyQuery.trim().toLowerCase();
    return facultyList.filter((f) => {
      if (onlyOpenFaculty && !f.acceptingProposals) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.designation.toLowerCase().includes(q) ||
        f.researchAreas.some((area) => area.toLowerCase().includes(q))
      );
    });
  }, [facultyList, facultyQuery, onlyOpenFaculty]);

  // Field-level early validation (Shneiderman & Norman)
  const titleError =
    touched.title && title.trim().length < 8
      ? "Enter a concise project title of at least 8 characters."
      : null;
  const problemError =
    touched.problem && problem.trim().length < 20
      ? "Describe the research problem in at least 20 characters."
      : null;
  const approachError =
    touched.approach && approach.trim().length < 20
      ? "Outline your proposed approach in at least 20 characters."
      : null;
  const outcomeError =
    touched.expectedOutcome && expectedOutcome.trim().length < 15
      ? "Describe your expected outcome in at least 15 characters."
      : null;

  const urlError = useMemo(() => {
    if (!touched.supportingUrl || !supportingUrl.trim()) return null;
    const res = validateSafeHttpsUrl(supportingUrl);
    return res.ok ? null : res.message;
  }, [supportingUrl, touched.supportingUrl]);

  const availabilitySummary = useMemo(() => {
    const formatted = formatSlotsSummary(selectedSlots);
    if (formatted) return formatted;
    return clonedFromProposal?.availabilitySummary ?? "";
  }, [clonedFromProposal?.availabilitySummary, selectedSlots]);

  const availabilityError =
    touched.availability && !availabilitySummary
      ? "Select at least one weekly meeting window so the faculty member can offer a time."
      : null;

  function markTouched(field: string) {
    setTouched((prev) => ({ ...prev, [field]: true }));
  }

  function handleSelectFaculty(faculty: FacultyProfile) {
    if (!faculty.acceptingProposals) return;
    setSelectedFacultyId(faculty.userId);
  }

  function handleToggleSlot(day: string, slotId: string) {
    const key = `${day}:${slotId}`;
    setTouched((prev) => ({ ...prev, availability: true }));
    setSelectedSlots((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  }

  function handleAddTeammate() {
    const trimmed = teammateInput.trim();
    if (!/^\d{7}$/.test(trimmed)) {
      setTeammateError("Enter a 7-digit IUB Student ID (for example, 2120843).");
      return;
    }
    if (teammateIubIds.includes(trimmed)) {
      setTeammateError("That teammate IUB ID is already added.");
      return;
    }
    setTeammateError(null);
    setTeammateIubIds((prev) => [...prev, trimmed]);
    setTeammateInput("");
  }

  function handleRemoveTeammate(id: string) {
    setTeammateIubIds((prev) => prev.filter((item) => item !== id));
  }

  function canProceedToStep2(): boolean {
    return Boolean(selectedFaculty && selectedFaculty.acceptingProposals);
  }

  function handleNextFromStep2() {
    setTouched({
      title: true,
      problem: true,
      approach: true,
      expectedOutcome: true,
      supportingUrl: true,
      availability: true,
    });

    const urlOk =
      !supportingUrl.trim() || validateSafeHttpsUrl(supportingUrl).ok;
    const valid =
      title.trim().length >= 8 &&
      problem.trim().length >= 20 &&
      approach.trim().length >= 20 &&
      expectedOutcome.trim().length >= 15 &&
      urlOk &&
      availabilitySummary.length > 0;

    if (!valid) {
      notifyToast("Check highlighted fields", {
        description:
          "Complete the required proposal sections and select at least one meeting window.",
        variant: "warning",
      });
      return;
    }
    setStep(3);
  }

  async function handleSubmitProposal() {
    if (!selectedFaculty) return;
    setIsSubmitting(true);
    try {
      const created = await repository.submitIdeaProposal({
        draftId,
        studentId,
        facultyId: selectedFaculty.userId,
        title,
        problem,
        approach,
        expectedOutcome,
        supportingUrl: supportingUrl.trim() || undefined,
        teammateIubIds,
        availabilitySummary,
      });

      if (typeof window !== "undefined") {
        window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      }

      setSubmittedProposal(created);
      notifyToast(`Proposal sent to ${selectedFaculty.name}`, {
        description:
          "Your pitch was delivered privately. You can track replies from My Proposals.",
        variant: "success",
      });
    } catch (error) {
      const mapped = mapUserError(error);
      notifyToast(mapped.title, {
        description: mapped.action,
        variant: "danger",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  if (submittedProposal) {
    return (
      <section
        aria-labelledby="proposal-sent-heading"
        className="rb-card mx-auto max-w-2xl p-6 sm:p-8 space-y-5"
      >
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-fg)]">
            <CheckCircle2 className="size-5" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <StatusBadge status="sent" labelOverride="Sent privately" />
            <h1
              id="proposal-sent-heading"
              className="font-heading text-2xl font-semibold text-[var(--ink-primary)]"
            >
              Proposal sent to {submittedProposal.facultyName}
            </h1>
            <p className="text-sm text-[var(--ink-secondary)]">
              Only {submittedProposal.facultyName} can view &ldquo;{submittedProposal.title}&rdquo;. You will receive a notification if they offer a 20-minute meeting slot or respond.
            </p>
          </div>
        </div>

        <dl className="grid gap-3 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-[var(--ink-muted)]">Target supervisor</dt>
            <dd className="font-semibold text-[var(--ink-primary)]">
              {submittedProposal.facultyName}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ink-muted)]">Your availability</dt>
            <dd className="text-[var(--ink-primary)]">
              {submittedProposal.availabilitySummary}
            </dd>
          </div>
        </dl>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            href="/student/proposals"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-medium text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
          >
            Track in My Proposals
            <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
          <Link
            href="/student"
            className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
          >
            Back to dashboard
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header & Step Indicator */}
      <header className="rb-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink-secondary)]">
                <Lightbulb className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                Step {step} of 3
              </span>
              {draftSavedAt ? (
                <span
                  aria-live="polite"
                  className="inline-flex items-center gap-1 text-xs text-[var(--status-success-fg)]"
                >
                  <CheckCircle2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                  Draft saved at {draftSavedAt}
                </span>
              ) : null}
            </div>
            <h1 className="font-heading text-2xl font-semibold text-[var(--ink-primary)]">
              Propose a research idea
            </h1>
            <p className="text-sm text-[var(--ink-secondary)]">
              Pitch an original Thesis or Senior Project idea privately to one CSE faculty supervisor at a time.
            </p>
          </div>

          <Link
            href="/student/proposals"
            className="inline-flex min-h-[44px] md:min-h-[38px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3.5 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
          >
            <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
            My proposals
          </Link>
        </div>

        {/* Visual 3-Step Bar */}
        <nav aria-label="Proposal steps">
          <ol className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {[
              { num: 1 as WizardStep, title: "Choose target faculty" },
              { num: 2 as WizardStep, title: "Craft your idea" },
              { num: 3 as WizardStep, title: "Review & send" },
            ].map((item) => {
              const isCurrent = step === item.num;
              const isCompleted = step > item.num;
              return (
                <li
                  key={item.num}
                  aria-current={isCurrent ? "step" : undefined}
                  className={cn(
                    "flex items-center gap-2.5 rounded-[var(--radius-control)] border px-3 py-2 text-sm",
                    isCurrent
                      ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--ink-primary)] font-semibold"
                      : isCompleted
                        ? "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-fg)] font-medium"
                        : "border-[var(--border-default)] bg-[var(--surface-subtle)] text-[var(--ink-muted)]"
                  )}
                >
                  <span className="font-mono-id inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-current text-xs">
                    {item.num}
                  </span>
                  <span>{item.title}</span>
                </li>
              );
            })}
          </ol>
        </nav>

        {clonedFromProposal ? (
          <div
            role="status"
            className="rounded-[var(--radius-control)] border border-[var(--status-info-border)] bg-[var(--status-info-bg)] p-3 text-xs text-[var(--status-info-fg)]"
          >
            Cloned from your declined proposal previously sent to{" "}
            <strong>{clonedFromProposal.facultyName}</strong>. Choose a new target faculty member below; your idea details are pre-filled in Step 2.
          </div>
        ) : null}
      </header>

      {/* Step 1: Choose Target Faculty */}
      {step === 1 ? (
        <section aria-labelledby="step1-heading" className="rb-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-default)] pb-4">
            <div>
              <h2
                id="step1-heading"
                className="font-heading text-xl font-semibold text-[var(--ink-primary)]"
              >
                Step 1: Choose one target faculty supervisor
              </h2>
              <p className="text-xs text-[var(--ink-secondary)]">
                ResearchBridge locks each pitch to a single faculty member so supervisors know your proposal is tailored to their lab.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--ink-secondary)]">
              <Lock className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              Single-faculty lock
            </span>
          </div>

          {/* Search & Availability Filter */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[240px] flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ink-muted)]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                type="search"
                value={facultyQuery}
                onChange={(e) => setFacultyQuery(e.target.value)}
                placeholder="Search faculty by name or research area (e.g. Bangla NLP, Vision)"
                aria-label="Search faculty directory"
                className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] pl-9 pr-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
              />
            </div>

            <button
              type="button"
              aria-pressed={onlyOpenFaculty}
              onClick={() => setOnlyOpenFaculty((prev) => !prev)}
              className={cn(
                "inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-control)] border px-3.5 text-sm font-medium transition-colors",
                onlyOpenFaculty
                  ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]"
                  : "border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
              )}
            >
              <UserCheck className="size-4" strokeWidth={1.75} aria-hidden="true" />
              Open to ideas only
            </button>
          </div>

          {/* Faculty Directory Cards */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredFaculty.map((faculty) => {
              const isSelected = selectedFacultyId === faculty.userId;
              const isOpen = faculty.acceptingProposals;
              const wasPreviousDecline =
                clonedFromProposal?.facultyId === faculty.userId;

              return (
                <button
                  key={faculty.userId}
                  type="button"
                  disabled={!isOpen}
                  aria-pressed={isSelected}
                  onClick={() => handleSelectFaculty(faculty)}
                  className={cn(
                    "flex min-h-[44px] flex-col justify-between gap-3 rounded-[var(--radius-card)] border p-4 text-left transition-colors",
                    !isOpen
                      ? "cursor-not-allowed border-[var(--border-default)] bg-[var(--surface-subtle)] opacity-75"
                      : isSelected
                        ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] ring-2 ring-[var(--accent-primary)]"
                        : "border-[var(--border-default)] bg-[var(--surface-card)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]"
                  )}
                >
                  <div className="space-y-2.5 w-full">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-heading text-base font-semibold text-[var(--ink-primary)]">
                          {faculty.name}
                        </p>
                        <p className="text-xs text-[var(--ink-secondary)]">
                          {faculty.designation}
                        </p>
                      </div>
                      <StatusBadge
                        status={isOpen ? "open" : "closed"}
                        labelOverride={
                          isOpen
                            ? "Open to ideas"
                            : "Not taking ideas right now"
                        }
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--ink-muted)]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                        {faculty.officeRoom}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                        {faculty.typicalReplyWindow}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {faculty.researchAreas.map((area) => (
                        <span
                          key={area}
                          className="rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs text-[var(--ink-secondary)]"
                        >
                          {area}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex w-full items-center justify-between border-t border-[var(--border-default)] pt-2.5 text-xs">
                    {wasPreviousDecline ? (
                      <span className="text-[var(--ink-muted)]">
                        Previously declined this topic
                      </span>
                    ) : (
                      <span className="text-[var(--ink-muted)]">
                        {isOpen
                          ? isSelected
                            ? "Selected target supervisor"
                            : "Click to select"
                          : "Proposal inbox paused"}
                      </span>
                    )}
                    {isSelected ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)]">
                        <CheckCircle2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
                        Selected
                      </span>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-default)] pt-4">
            <p className="text-xs text-[var(--ink-secondary)]">
              {selectedFaculty
                ? `Target locked to ${selectedFaculty.name}.`
                : "Select one open faculty member to continue."}
            </p>
            <AppButton
              variant="primary"
              isDisabled={!canProceedToStep2()}
              onPress={() => setStep(2)}
              rightIcon={<ArrowRight className="size-4" strokeWidth={1.75} />}
            >
              Continue to Step 2
            </AppButton>
          </div>
        </section>
      ) : null}

      {/* Step 2: Craft Your Idea */}
      {step === 2 ? (
        <section aria-labelledby="step2-heading" className="rb-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-default)] pb-4">
            <div>
              <h2
                id="step2-heading"
                className="font-heading text-xl font-semibold text-[var(--ink-primary)]"
              >
                Step 2: Craft your idea for {selectedFaculty?.name}
              </h2>
              <p className="text-xs text-[var(--ink-secondary)]">
                Keep each section crisp and concrete. Your draft saves automatically on this device.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {/* Title */}
            <div className="space-y-1.5">
              <label
                htmlFor="proposal-title"
                className="block text-sm font-medium text-[var(--ink-primary)]"
              >
                Project title <span className="text-[var(--status-danger-fg)]">*</span>
              </label>
              <input
                id="proposal-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={() => markTouched("title")}
                aria-invalid={Boolean(titleError)}
                aria-describedby={titleError ? "proposal-title-error" : undefined}
                placeholder="e.g., Low-Latency Bangla Sign-Language Captioning for Lectures"
                className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm text-[var(--ink-primary)]"
              />
              {titleError ? (
                <p
                  id="proposal-title-error"
                  role="alert"
                  className="text-xs text-[var(--status-danger-fg)]"
                >
                  {titleError}
                </p>
              ) : null}
            </div>

            {/* Problem */}
            <div className="space-y-1.5">
              <label
                htmlFor="proposal-problem"
                className="block text-sm font-medium text-[var(--ink-primary)]"
              >
                Research problem <span className="text-[var(--status-danger-fg)]">*</span>
              </label>
              <textarea
                id="proposal-problem"
                rows={3}
                value={problem}
                onChange={(e) => setProblem(e.target.value)}
                onBlur={() => markTouched("problem")}
                aria-invalid={Boolean(problemError)}
                aria-describedby={problemError ? "proposal-problem-error" : undefined}
                placeholder="What gap or practical problem are you addressing, and why does it matter?"
                className="w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] p-3 text-sm text-[var(--ink-primary)]"
              />
              {problemError ? (
                <p
                  id="proposal-problem-error"
                  role="alert"
                  className="text-xs text-[var(--status-danger-fg)]"
                >
                  {problemError}
                </p>
              ) : null}
            </div>

            {/* Approach */}
            <div className="space-y-1.5">
              <label
                htmlFor="proposal-approach"
                className="block text-sm font-medium text-[var(--ink-primary)]"
              >
                Proposed approach &amp; methods{" "}
                <span className="text-[var(--status-danger-fg)]">*</span>
              </label>
              <textarea
                id="proposal-approach"
                rows={3}
                value={approach}
                onChange={(e) => setApproach(e.target.value)}
                onBlur={() => markTouched("approach")}
                aria-invalid={Boolean(approachError)}
                aria-describedby={approachError ? "proposal-approach-error" : undefined}
                placeholder="What datasets, models, systems, or user studies do you plan to use?"
                className="w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] p-3 text-sm text-[var(--ink-primary)]"
              />
              {approachError ? (
                <p
                  id="proposal-approach-error"
                  role="alert"
                  className="text-xs text-[var(--status-danger-fg)]"
                >
                  {approachError}
                </p>
              ) : null}
            </div>

            {/* Expected Outcome */}
            <div className="space-y-1.5">
              <label
                htmlFor="proposal-outcome"
                className="block text-sm font-medium text-[var(--ink-primary)]"
              >
                Expected outcome <span className="text-[var(--status-danger-fg)]">*</span>
              </label>
              <textarea
                id="proposal-outcome"
                rows={2}
                value={expectedOutcome}
                onChange={(e) => setExpectedOutcome(e.target.value)}
                onBlur={() => markTouched("expectedOutcome")}
                aria-invalid={Boolean(outcomeError)}
                aria-describedby={outcomeError ? "proposal-outcome-error" : undefined}
                placeholder="What deliverable, prototype, or evaluation do you aim to finish this semester?"
                className="w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] p-3 text-sm text-[var(--ink-primary)]"
              />
              {outcomeError ? (
                <p
                  id="proposal-outcome-error"
                  role="alert"
                  className="text-xs text-[var(--status-danger-fg)]"
                >
                  {outcomeError}
                </p>
              ) : null}
            </div>

            {/* Supporting URL */}
            <div className="space-y-1.5">
              <label
                htmlFor="proposal-url"
                className="block text-sm font-medium text-[var(--ink-primary)]"
              >
                Supporting brief or repo link (optional, https:// only)
              </label>
              <input
                id="proposal-url"
                type="url"
                value={supportingUrl}
                onChange={(e) => setSupportingUrl(e.target.value)}
                onBlur={() => markTouched("supportingUrl")}
                aria-invalid={Boolean(urlError)}
                aria-describedby={urlError ? "proposal-url-error" : undefined}
                placeholder="https://github.com/username/project-notes"
                className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm text-[var(--ink-primary)]"
              />
              {urlError ? (
                <p
                  id="proposal-url-error"
                  role="alert"
                  className="text-xs text-[var(--status-danger-fg)]"
                >
                  {urlError}
                </p>
              ) : null}
            </div>

            {/* Optional Teammates */}
            <div className="space-y-2 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4">
              <div className="flex items-center gap-2">
                <Users className="size-4 text-[var(--ink-secondary)]" strokeWidth={1.75} aria-hidden="true" />
                <label
                  htmlFor="proposal-teammate"
                  className="text-sm font-medium text-[var(--ink-primary)]"
                >
                  Optional teammates (7-digit IUB Student ID)
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  id="proposal-teammate"
                  type="text"
                  inputMode="numeric"
                  maxLength={7}
                  value={teammateInput}
                  onChange={(e) => {
                    setTeammateInput(e.target.value);
                    if (teammateError) setTeammateError(null);
                  }}
                  aria-invalid={Boolean(teammateError)}
                  aria-describedby={teammateError ? "proposal-teammate-error" : undefined}
                  placeholder="e.g., 2120843"
                  className="min-h-[44px] w-44 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 font-mono-id text-sm text-[var(--ink-primary)]"
                />
                <AppButton
                  variant="outline"
                  onPress={handleAddTeammate}
                  leftIcon={<Plus className="size-4" strokeWidth={1.75} />}
                >
                  Add teammate
                </AppButton>
              </div>
              {teammateError ? (
                <p
                  id="proposal-teammate-error"
                  role="alert"
                  className="text-xs text-[var(--status-danger-fg)]"
                >
                  {teammateError}
                </p>
              ) : null}
              {teammateIubIds.length > 0 ? (
                <div className="flex flex-wrap gap-2 pt-1">
                  {teammateIubIds.map((id) => (
                    <span
                      key={id}
                      className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--border-strong)] bg-[var(--surface-card)] pl-3 pr-1.5 py-1 font-mono-id text-xs text-[var(--ink-primary)]"
                    >
                      {id}
                      <button
                        type="button"
                        onClick={() => handleRemoveTeammate(id)}
                        aria-label={`Remove teammate ${id}`}
                        className="inline-flex size-11 md:size-8 items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
                      >
                        <X className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Interactive Weekly Availability Slot Grid */}
            <div className="space-y-3 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calendar className="size-4 text-[var(--ink-secondary)]" strokeWidth={1.75} aria-hidden="true" />
                  <span className="text-sm font-medium text-[var(--ink-primary)]">
                    Weekly meeting availability <span className="text-[var(--status-danger-fg)]">*</span>
                  </span>
                </div>
                <span className="text-xs text-[var(--ink-muted)]">
                  Tap slots when you can meet for 20 minutes
                </span>
              </div>

              <div className="overflow-x-auto">
                <div className="grid min-w-[520px] grid-cols-6 gap-2 text-xs">
                  <div className="font-medium text-[var(--ink-muted)] py-2">Window</div>
                  {WEEK_DAYS.map((day) => (
                    <div
                      key={day}
                      className="text-center font-semibold text-[var(--ink-primary)] py-2"
                    >
                      {day}
                    </div>
                  ))}
                  {TIME_SLOTS.map((slot) => (
                    <div key={slot.id} className="contents">
                      <div className="flex items-center font-medium text-[var(--ink-secondary)] pr-2">
                        {slot.label}
                      </div>
                      {WEEK_DAYS.map((day) => {
                        const key = `${day}:${slot.id}`;
                        const active = selectedSlots.includes(key);
                        return (
                          <button
                            key={key}
                            type="button"
                            aria-label={`${day} ${slot.label}`}
                            aria-pressed={active}
                            onClick={() => handleToggleSlot(day, slot.id)}
                            className={cn(
                              "min-h-[44px] rounded-[var(--radius-control)] border px-2 text-xs font-medium transition-colors",
                              active
                                ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]"
                                : "border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]"
                            )}
                          >
                            {active ? "Available" : "Select"}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>

              {availabilitySummary ? (
                <p className="text-xs text-[var(--ink-primary)]">
                  <strong>Summary:</strong> {availabilitySummary}
                </p>
              ) : null}
              {availabilityError ? (
                <p role="alert" className="text-xs text-[var(--status-danger-fg)]">
                  {availabilityError}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-default)] pt-4">
            <AppButton
              variant="outline"
              onPress={() => setStep(1)}
              leftIcon={<ArrowLeft className="size-4" strokeWidth={1.75} />}
            >
              Back to faculty
            </AppButton>
            <AppButton
              variant="primary"
              onPress={handleNextFromStep2}
              rightIcon={<ArrowRight className="size-4" strokeWidth={1.75} />}
            >
              Review &amp; send
            </AppButton>
          </div>
        </section>
      ) : null}

      {/* Step 3: Review & Send */}
      {step === 3 && selectedFaculty ? (
        <section aria-labelledby="step3-heading" className="rb-card p-5 sm:p-6 space-y-5">
          <div className="space-y-2 border-b border-[var(--border-default)] pb-4">
            <h2
              id="step3-heading"
              className="font-heading text-xl font-semibold text-[var(--ink-primary)]"
            >
              Step 3: Review &amp; send privately
            </h2>
            <div className="flex items-start gap-2.5 rounded-[var(--radius-control)] border border-[var(--status-info-border)] bg-[var(--status-info-bg)] p-3 text-sm text-[var(--status-info-fg)]">
              <Lock className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <p className="font-medium">
                This proposal will be sent privately to {selectedFaculty.name} only
              </p>
            </div>
          </div>

          <dl className="space-y-4 text-sm">
            <div className="rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4">
              <dt className="text-xs font-medium text-[var(--ink-muted)]">Project title</dt>
              <dd className="mt-1 font-heading text-base font-semibold text-[var(--ink-primary)]">
                {title}
              </dd>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4">
                <dt className="text-xs font-medium text-[var(--ink-muted)]">Target supervisor</dt>
                <dd className="mt-1 font-semibold text-[var(--ink-primary)]">
                  {selectedFaculty.name} ({selectedFaculty.officeRoom})
                </dd>
              </div>
              <div className="rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4">
                <dt className="text-xs font-medium text-[var(--ink-muted)]">Meeting availability</dt>
                <dd className="mt-1 text-[var(--ink-primary)]">{availabilitySummary}</dd>
              </div>
            </div>

            <div className="rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4 space-y-3">
              <div>
                <dt className="text-xs font-medium text-[var(--ink-muted)]">Research problem</dt>
                <dd className="mt-1 text-[var(--ink-secondary)]">{problem}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[var(--ink-muted)]">Proposed approach</dt>
                <dd className="mt-1 text-[var(--ink-secondary)]">{approach}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[var(--ink-muted)]">Expected outcome</dt>
                <dd className="mt-1 text-[var(--ink-secondary)]">{expectedOutcome}</dd>
              </div>
              {teammateIubIds.length > 0 ? (
                <div>
                  <dt className="text-xs font-medium text-[var(--ink-muted)]">Teammates</dt>
                  <dd className="mt-1 font-mono-id text-[var(--ink-primary)]">
                    {teammateIubIds.join(", ")}
                  </dd>
                </div>
              ) : null}
              {supportingUrl.trim() ? (
                <div>
                  <dt className="text-xs font-medium text-[var(--ink-muted)]">Supporting link</dt>
                  <dd className="mt-1">
                    <a
                      href={supportingUrl.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] md:min-h-[32px] items-center gap-1 text-[var(--accent-primary)] hover:underline"
                    >
                      {supportingUrl.trim()}
                      <ExternalLink className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </a>
                  </dd>
                </div>
              ) : null}
            </div>
          </dl>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-default)] pt-4">
            <AppButton
              variant="outline"
              onPress={() => setStep(2)}
              isDisabled={isSubmitting}
              leftIcon={<ArrowLeft className="size-4" strokeWidth={1.75} />}
            >
              Edit idea
            </AppButton>

            <AppButton
              variant="primary"
              isLoading={isSubmitting}
              loadingLabel={`Sending to ${selectedFaculty.name}...`}
              onPress={handleSubmitProposal}
              leftIcon={<Send className="size-4" strokeWidth={1.75} />}
            >
              Send to {selectedFaculty.name}
            </AppButton>
          </div>
        </section>
      ) : null}
    </div>
  );
}
