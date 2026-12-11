"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Lightbulb,
  SearchX,
} from "lucide-react";
import { EligibilityBreakdownCard } from "@/components/patterns/EligibilityBreakdownCard";
import { EmptyStateCard } from "@/components/patterns/EmptyStateCard";
import { AppButton } from "@/components/ui/AppButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { notifyToast } from "@/components/ui/ToastRegion";
import { DEMO_ROLE_USER_IDS } from "@/lib/data/seed-fixtures";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { evaluateEligibility } from "@/lib/eligibility/evaluate";
import { mapUserError } from "@/lib/errors/user-messages";
import {
  formatFileSize,
  formatFullDate,
  formatFundingTypeLabel,
  formatPostingTypeLabel,
  formatProjectStageLabel,
} from "@/lib/format";
import type { Posting } from "@/lib/types/domain";
import { cn } from "@/lib/utils";

export interface ProjectDetailsClientProps {
  postingId: string;
}

function escapePdfText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function createSamplePdfBlob(posting: Posting): Blob {
  const title = escapePdfText(posting.title);
  const faculty = escapePdfText(`${posting.facultyName} (${posting.facultyDesignation})`);
  const filename = escapePdfText(posting.circularPdf?.name ?? "project-circular.pdf");
  const streamContent = `BT\n/F1 14 Tf\n50 750 Td\n(${title}) Tj\n0 -24 Td\n/F1 11 Tf\n(Supervisor: ${faculty}) Tj\n0 -20 Td\n(Document: ${filename}) Tj\n0 -20 Td\n(IUB CSE ResearchBridge Demo Circular) Tj\nET`;

  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (const obj of objects) {
    offsets.push(body.length);
    body += obj;
  }
  const xrefStart = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    body += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return new Blob([body], { type: "application/pdf" });
}

export function ProjectDetailsClient({ postingId }: ProjectDetailsClientProps) {
  const { snapshot, repository } = useDemoStore();
  const studentId = DEMO_ROLE_USER_IDS.student;
  const profile = snapshot.studentProfiles[studentId];

  const posting = snapshot.postings.find((p) => p.id === postingId) ?? null;
  const faculty = posting
    ? snapshot.facultyProfiles[posting.facultyId] ?? null
    : null;

  const savedIds = useMemo(
    () => new Set(snapshot.savedPostingIdsByStudent[studentId] ?? []),
    [snapshot.savedPostingIdsByStudent, studentId]
  );

  const skillLabels = useMemo(
    () => Object.fromEntries(snapshot.skills.map((s) => [s.id, s.label])),
    [snapshot.skills]
  );

  const eligibility = useMemo(() => {
    if (!posting) return null;
    return evaluateEligibility(
      {
        cgpa: profile?.cgpa ?? 0,
        hoursPerWeek: profile?.hoursPerWeek ?? 0,
        completedCourses: profile?.completedCourses ?? [],
        skillIds: profile?.skillIds ?? [],
      },
      posting,
      skillLabels
    );
  }, [posting, profile, skillLabels]);

  if (!posting || !eligibility) {
    return (
      <div className="space-y-6">
        <Link
          href="/student/browse"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:underline"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Back to browse postings</span>
        </Link>

        <EmptyStateCard
          icon={<SearchX className="size-5" strokeWidth={1.75} />}
          title="We could not find that project posting"
          description="This posting may have been closed, removed, or the link may be outdated. Browse all currently open IUB CSE research opportunities instead."
          actionLabel="Browse open postings"
          actionHref="/student/browse"
          secondaryLabel="Return to Student home"
          secondaryHref="/student"
        />
      </div>
    );
  }

  const isSaved = savedIds.has(posting.id);
  const openSeats = Math.max(0, posting.openings - posting.filledCount);

  async function handleToggleSave() {
    if (!posting) return;
    try {
      const nextSaved = await repository.toggleSavedPosting(studentId, posting.id);
      notifyToast(nextSaved ? "Saved posting" : "Removed from saved", {
        description: posting.title,
        variant: nextSaved ? "accent" : "default",
        undoLabel: "Undo",
        onUndo: () => {
          void repository.toggleSavedPosting(studentId, posting.id);
        },
      });
    } catch (error) {
      const mapped = mapUserError(error);
      notifyToast(mapped.title, {
        description: mapped.action,
        variant: "danger",
      });
    }
  }

  async function handleDownloadCircularPdf() {
    if (!posting?.circularPdf) return;
    let blob: Blob | null = null;

    if (posting.circularPdf.path) {
      try {
        const params = new URLSearchParams({
          path: posting.circularPdf.path,
          name: posting.circularPdf.name,
        });
        const res = await fetch(
          `/api/postings/${encodeURIComponent(posting.id)}/circular?${params.toString()}`
        );
        if (res.ok) {
          blob = await res.blob();
        }
      } catch {
        // Fall back to deterministic client circular generation if offline/test.
      }
    }

    if (!blob) {
      blob = createSamplePdfBlob(posting);
    }

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = posting.circularPdf.name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);

    notifyToast("Downloading circular PDF", {
      description: `${posting.circularPdf.name} (${formatFileSize(posting.circularPdf.sizeBytes)})`,
      variant: "success",
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/student/browse"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:underline"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Back to browse postings</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            aria-pressed={isSaved}
            onClick={handleToggleSave}
            className={cn(
              "inline-flex min-h-[44px] md:min-h-[38px] items-center gap-1.5 rounded-[var(--radius-control)] border px-3.5 text-sm font-medium transition-colors",
              isSaved
                ? "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]"
                : "border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
            )}
          >
            {isSaved ? (
              <BookmarkCheck className="size-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Bookmark className="size-4" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{isSaved ? "Saved" : "Save posting"}</span>
          </button>

          <Link
            href={`/student/projects/${posting.id}/apply`}
            className="inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-medium text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
          >
            <span>Apply now</span>
            <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.65fr)_340px]">
        {/* Primary Project Brief */}
        <div className="min-w-0 space-y-6">
          <section className="rb-card space-y-5 p-5 sm:p-7">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={posting.status} />
                <span className="rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-secondary)]">
                  {formatPostingTypeLabel(posting.type)}
                </span>
                <span className="text-xs text-[var(--ink-muted)]">
                  Stage: {formatProjectStageLabel(posting.stage)}
                </span>
              </div>

              <h1 className="font-heading text-[length:var(--text-page-title)] font-semibold leading-tight text-[var(--ink-primary)]">
                {posting.title}
              </h1>

              <p className="text-sm text-[var(--ink-secondary)]">
                Supervised by{" "}
                <span className="font-semibold text-[var(--ink-primary)]">
                  {posting.facultyName}
                </span>{" "}
                ({posting.facultyDesignation})
              </p>
            </div>

            <p className="max-w-[70ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
              {posting.description}
            </p>

            {/* Key Facts Grid */}
            <dl className="grid gap-3 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Openings</dt>
                <dd className="font-mono-id text-sm font-semibold text-[var(--ink-primary)]">
                  {openSeats} of {posting.openings} seats open ({posting.filledCount} filled)
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Weekly commitment</dt>
                <dd className="font-mono-id text-sm font-semibold text-[var(--ink-primary)]">
                  {posting.hoursPerWeek} hrs/week
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Duration</dt>
                <dd className="text-sm font-semibold text-[var(--ink-primary)]">
                  {posting.duration}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Funding</dt>
                <dd className="text-sm font-semibold text-[var(--ink-primary)]">
                  {formatFundingTypeLabel(posting.fundingType)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Minimum CGPA</dt>
                <dd className="font-mono-id text-sm font-semibold text-[var(--ink-primary)]">
                  {posting.minCgpa ? posting.minCgpa.toFixed(2) : "No minimum"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Application deadline</dt>
                <dd className="inline-flex items-center gap-1 font-mono-id text-sm font-semibold text-[var(--ink-primary)]">
                  <Clock className="size-3.5 text-[var(--ink-muted)]" strokeWidth={1.75} aria-hidden="true" />
                  <span>{formatFullDate(posting.applyBy)}</span>
                </dd>
              </div>
            </dl>

            {/* Responsibilities */}
            <div className="space-y-2.5">
              <h2 className="font-heading text-lg font-semibold text-[var(--ink-primary)]">
                Student responsibilities
              </h2>
              <ul className="space-y-2 text-sm text-[var(--ink-secondary)]">
                {posting.responsibilities.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-[var(--accent-primary)]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Authorship Plan */}
            <div className="space-y-1.5 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4">
              <h2 className="text-xs font-semibold text-[var(--ink-primary)]">
                Authorship &amp; publication plan
              </h2>
              <p className="text-sm text-[var(--ink-secondary)]">
                {posting.authorshipPlan}
              </p>
            </div>

            {/* Required Courses & Skills */}
            <div className="grid gap-5 border-t border-[var(--border-default)] pt-5 sm:grid-cols-2">
              <div className="space-y-2">
                <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                  Required CSE courses
                </h2>
                {posting.requiredCourses.length === 0 ? (
                  <p className="text-xs text-[var(--ink-muted)]">
                    No prerequisite courses required.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {posting.requiredCourses.map((code) => (
                      <span
                        key={code}
                        className="rounded-[var(--radius-pill)] border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-2.5 py-1 font-mono-id text-xs font-medium text-[var(--ink-primary)]"
                      >
                        {code}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                  Required &amp; preferred skills
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {posting.requiredSkillIds.map((id) => (
                    <span
                      key={`req-${id}`}
                      className="rounded-[var(--radius-pill)] border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--accent-soft-fg)]"
                    >
                      {skillLabels[id] ?? id} (Required)
                    </span>
                  ))}
                  {posting.preferredSkillIds.map((id) => (
                    <span
                      key={`pref-${id}`}
                      className="rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--ink-secondary)]"
                    >
                      {skillLabels[id] ?? id} (Preferred)
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Original Circular PDF Download Card */}
          {posting.circularPdf ? (
            <section
              aria-label="Original circular PDF"
              className="rb-card flex flex-wrap items-center justify-between gap-4 p-5"
            >
              <div className="flex min-w-0 items-start gap-3">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info-fg)]">
                  <FileText className="size-5" strokeWidth={1.75} aria-hidden="true" />
                </div>
                <div className="min-w-0 space-y-1">
                  <h2 className="font-heading text-base font-semibold text-[var(--ink-primary)]">
                    Original circular PDF
                  </h2>
                  <p className="truncate font-mono-id text-xs font-medium text-[var(--ink-primary)]">
                    {posting.circularPdf.name}
                  </p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {formatFileSize(posting.circularPdf.sizeBytes)} · Uploaded{" "}
                    {formatFullDate(posting.circularPdf.uploadedAt)}
                  </p>
                </div>
              </div>

              <AppButton
                type="button"
                variant="outline"
                onPress={handleDownloadCircularPdf}
                leftIcon={<Download className="size-4" strokeWidth={1.75} />}
              >
                Download circular PDF
              </AppButton>
            </section>
          ) : null}
        </div>

        {/* Sticky Right Rail: Eligibility + Faculty Card */}
        <aside
          aria-label="Eligibility and supervisor details"
          className="min-w-0 space-y-6 lg:sticky lg:top-24 lg:self-start"
        >
          <EligibilityBreakdownCard result={eligibility} viewer="student" />

          <section className="rb-card space-y-4 p-5">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[var(--ink-muted)]">
                Faculty supervisor
              </p>
              <h2 className="font-heading text-lg font-semibold text-[var(--ink-primary)]">
                {faculty?.name ?? posting.facultyName}
              </h2>
              <p className="text-xs text-[var(--ink-secondary)]">
                {faculty?.designation ?? posting.facultyDesignation}
              </p>
            </div>

            {faculty ? (
              <dl className="space-y-2 border-y border-[var(--border-default)] py-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="inline-flex items-center gap-1.5 text-[var(--ink-muted)]">
                    <Building2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>Office</span>
                  </dt>
                  <dd className="font-mono-id font-medium text-[var(--ink-primary)]">
                    {faculty.officeRoom}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--ink-muted)]">Typical reply</dt>
                  <dd className="font-medium text-[var(--ink-primary)]">
                    {faculty.typicalReplyWindow}
                  </dd>
                </div>
              </dl>
            ) : null}

            <div className="space-y-2.5">
              <Link
                href={`/student/projects/${posting.id}/apply`}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-medium text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
              >
                <span>Apply now</span>
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>

              <Link
                href={`/student/proposals/new?facultyId=${posting.facultyId}`}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
              >
                <Lightbulb className="size-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Propose your own idea</span>
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
