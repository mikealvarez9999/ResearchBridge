"use client";

import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { EligibilityResult } from "@/lib/eligibility/evaluate";
import type { EligibilityCriterion } from "@/lib/types/domain";
import { cn } from "@/lib/utils";

export interface EligibilityBreakdownCardProps {
  result: EligibilityResult;
  viewer?: "student" | "faculty";
  className?: string;
}

function CriterionIcon({ status }: { status: EligibilityCriterion["status"] }) {
  if (status === "met") {
    return (
      <CheckCircle2
        className="mt-0.5 size-4 shrink-0 text-[var(--status-success-fg)]"
        strokeWidth={1.75}
        aria-hidden="true"
      />
    );
  }
  if (status === "partial") {
    return (
      <AlertTriangle
        className="mt-0.5 size-4 shrink-0 text-[var(--status-warning-fg)]"
        strokeWidth={1.75}
        aria-hidden="true"
      />
    );
  }
  return (
    <XCircle
      className="mt-0.5 size-4 shrink-0 text-[var(--status-danger-fg)]"
      strokeWidth={1.75}
      aria-hidden="true"
    />
  );
}

/**
 * Displays a transparent, sensory-redundant eligibility breakdown for either
 * a student previewing a posting or a faculty member reviewing an application.
 */
export function EligibilityBreakdownCard({
  result,
  viewer = "student",
  className,
}: EligibilityBreakdownCardProps) {
  const viewerNote =
    result.tier === "eligible"
      ? null
      : viewer === "student"
        ? "You can still apply through Exceptional Enrolment by explaining your relevant preparation in your application."
        : "Some posted criteria are not met. Review the applicant's exceptional rationale and relevant experience before deciding.";

  return (
    <section
      aria-label="Eligibility breakdown"
      className={cn(
        "rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--surface-card)] p-4 sm:p-5",
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <StatusBadge status={result.tier} size="md" />
          <span className="text-[length:var(--text-body-sm)] font-semibold text-[var(--ink-primary)]">
            {result.score}% match
          </span>
        </div>
        {result.requiredSkillsTotal > 0 ? (
          <span className="text-[length:var(--text-caption)] text-[var(--ink-secondary)]">
            {result.requiredSkillsMatched}/{result.requiredSkillsTotal} required skills
          </span>
        ) : null}
      </div>

      <p className="mt-2.5 text-[length:var(--text-body-sm)] text-[var(--ink-secondary)]">
        {result.summary}
      </p>

      <ul className="mt-4 space-y-2.5" aria-label="Eligibility criteria">
        {result.criteria.map((criterion) => (
          <li
            key={criterion.key}
            className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-3 py-2.5"
          >
            <CriterionIcon status={criterion.status} />
            <div className="min-w-0 flex-1">
              <div className="text-[length:var(--text-body-sm)] font-medium text-[var(--ink-primary)]">
                {criterion.label}
              </div>
              <p className="mt-0.5 text-[length:var(--text-caption)] text-[var(--ink-secondary)]">
                {criterion.detail}
              </p>
            </div>
          </li>
        ))}
      </ul>

      {viewerNote ? (
        <div className="mt-4 flex items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--accent-track-border)] bg-[var(--accent-track-bg)] px-3 py-2.5 text-[length:var(--text-caption)] text-[var(--accent-track-fg)]">
          <Info className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <p>{viewerNote}</p>
        </div>
      ) : null}
    </section>
  );
}
