"use client";

import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Clock,
  FileText,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { EligibilityResult } from "@/lib/eligibility/evaluate";
import {
  formatFundingTypeLabel,
  formatPostingTypeLabel,
  formatProjectStageLabel,
  formatShortDate,
} from "@/lib/format";
import type { Posting } from "@/lib/types/domain";
import { cn } from "@/lib/utils";

export interface PostingCardProps {
  posting: Posting;
  eligibility: EligibilityResult;
  isSaved: boolean;
  onToggleSave: (posting: Posting) => void;
  detailsHref?: string;
  applyHref?: string;
  previewMode?: boolean;
  className?: string;
}

/**
 * Reusable editorial posting card for student browse and dashboard surfaces.
 * Uses only Layer 2/3 semantic tokens and sensory-redundant eligibility badges.
 */
export function PostingCard({
  posting,
  eligibility,
  isSaved,
  onToggleSave,
  detailsHref = `/student/projects/${posting.id}`,
  applyHref = `/student/projects/${posting.id}/apply`,
  previewMode = false,
  className,
}: PostingCardProps) {
  const openSeats = Math.max(0, posting.openings - posting.filledCount);

  return (
    <article
      className={cn(
        "rb-card flex flex-col gap-4 p-5 sm:p-6 transition-colors duration-150",
        className
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={eligibility.tier} />
            <span className="font-mono-id text-xs font-semibold text-[var(--ink-primary)]">
              {eligibility.score}% match
            </span>
            <span className="rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-secondary)]">
              {formatPostingTypeLabel(posting.type)}
            </span>
            <span className="text-xs text-[var(--ink-muted)]">
              Stage: {formatProjectStageLabel(posting.stage)}
            </span>
          </div>

          <h3 className="font-heading text-[length:var(--text-card-title)] font-semibold leading-snug text-[var(--ink-primary)]">
            {previewMode ? (
              <span>{posting.title}</span>
            ) : (
              <Link
                href={detailsHref}
                className="hover:text-[var(--accent-primary)] hover:underline focus-visible:underline"
              >
                {posting.title}
              </Link>
            )}
          </h3>

          <p className="text-xs text-[var(--ink-secondary)]">
            <span className="font-medium text-[var(--ink-primary)]">
              {posting.facultyName}
            </span>{" "}
            ({posting.facultyDesignation})
          </p>
        </div>

        <button
          type="button"
          aria-pressed={isSaved}
          aria-label={isSaved ? `Remove ${posting.title} from saved` : `Save ${posting.title}`}
          onClick={() => onToggleSave(posting)}
          className={cn(
            "inline-flex min-h-[44px] min-w-[44px] md:min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-[var(--radius-control)] border px-3 text-xs font-medium transition-colors duration-150",
            isSaved
              ? "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]"
              : "border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
          )}
        >
          {isSaved ? (
            <BookmarkCheck className="size-4" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Bookmark className="size-4" strokeWidth={1.75} aria-hidden="true" />
          )}
          <span>{isSaved ? "Saved" : "Save"}</span>
        </button>
      </div>

      <p className="max-w-[68ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
        {posting.description}
      </p>

      {/* Funding, duration, weekly hours, deadline */}
      <dl className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-xs">
        <div className="flex items-center gap-1.5">
          <dt className="text-[var(--ink-muted)]">Funding:</dt>
          <dd className="font-medium text-[var(--ink-primary)]">
            {formatFundingTypeLabel(posting.fundingType)}
          </dd>
        </div>
        <div className="flex items-center gap-1.5">
          <dt className="text-[var(--ink-muted)]">Duration:</dt>
          <dd className="font-medium text-[var(--ink-primary)]">{posting.duration}</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <dt className="text-[var(--ink-muted)]">Pace:</dt>
          <dd className="font-mono-id font-medium text-[var(--ink-primary)]">
            {posting.hoursPerWeek} hrs/week
          </dd>
        </div>
        <div className="flex items-center gap-1.5">
          <Clock className="size-3.5 text-[var(--ink-muted)]" strokeWidth={1.75} aria-hidden="true" />
          <dt className="text-[var(--ink-muted)]">Apply by:</dt>
          <dd className="font-mono-id font-semibold text-[var(--ink-primary)]">
            {formatShortDate(posting.applyBy)}
          </dd>
        </div>
      </dl>

      {/* Matched / Missing skills & circular PDF indicator */}
      <div role="group" className="flex flex-wrap items-center gap-1.5" aria-label="Skill match indicators">
        {eligibility.matchedSkillLabels.map((label) => (
          <span
            key={`matched-${label}`}
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2.5 py-1 text-xs font-medium leading-none text-[var(--status-success-fg)]"
          >
            <CheckCircle2 className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{label}</span>
          </span>
        ))}
        {eligibility.missingSkillLabels.map((label) => (
          <span
            key={`missing-${label}`}
            className="inline-flex items-center rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-medium leading-none text-[var(--ink-secondary)]"
          >
            Missing: {label}
          </span>
        ))}
        {posting.circularPdf ? (
          <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--status-info-border)] bg-[var(--status-info-bg)] px-2.5 py-1 text-xs font-medium leading-none text-[var(--status-info-fg)]">
            <FileText className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Circular PDF</span>
          </span>
        ) : null}
      </div>

      {/* Footer actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-default)] pt-3.5">
        <span className="font-mono-id text-xs text-[var(--ink-muted)]">
          {openSeats} of {posting.openings} seats open
        </span>

        <div className="flex flex-wrap items-center gap-2.5">
          {previewMode ? (
            <>
              <span className="inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3.5 text-sm font-medium text-[var(--ink-primary)]">
                View details
              </span>
              <span className="inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-medium text-[var(--accent-primary-fg)]">
                <span>Apply</span>
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </span>
            </>
          ) : (
            <>
              <Link
                href={detailsHref}
                className="inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3.5 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
              >
                View details
              </Link>
              <Link
                href={applyHref}
                className="inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-medium text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
              >
                <span>Apply</span>
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
