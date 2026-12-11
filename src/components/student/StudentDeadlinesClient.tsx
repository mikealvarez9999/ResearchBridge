"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, Calendar, Clock } from "lucide-react";
import { EmptyStateCard } from "@/components/patterns/EmptyStateCard";
import { RoleBannerHeader } from "@/components/patterns/RoleBannerHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { evaluateEligibility } from "@/lib/eligibility/evaluate";
import { formatFullDate, formatPostingTypeLabel } from "@/lib/format";

function daysUntilDeadline(isoDate: string): number {
  const target = new Date(`${isoDate}T23:59:59`);
  const diffMs = target.getTime() - Date.now();
  return Math.ceil(diffMs / (24 * 60 * 60 * 1000));
}

export function StudentDeadlinesClient() {
  const { snapshot, resolveRoleUserId } = useDemoStore();
  const studentId = resolveRoleUserId("student");
  const profile = snapshot.studentProfiles[studentId];

  const skillLabels = useMemo(
    () => Object.fromEntries(snapshot.skills.map((s) => [s.id, s.label])),
    [snapshot.skills]
  );

  const sortedDeadlines = useMemo(() => {
    const studentInput = {
      cgpa: profile?.cgpa ?? 0,
      hoursPerWeek: profile?.hoursPerWeek ?? 0,
      completedCourses: profile?.completedCourses ?? [],
      skillIds: profile?.skillIds ?? [],
    };

    return snapshot.postings
      .filter((p) => p.status === "open")
      .sort((a, b) => a.applyBy.localeCompare(b.applyBy))
      .map((posting) => ({
        posting,
        eligibility: evaluateEligibility(studentInput, posting, skillLabels),
        daysLeft: daysUntilDeadline(posting.applyBy),
      }));
  }, [profile, skillLabels, snapshot.postings]);

  return (
    <div className="space-y-6">
      <RoleBannerHeader
        role="student"
        heading="Upcoming application deadlines"
        subtitle="All open CSE research postings sorted chronologically by closing date so you can prioritize upcoming submissions."
        metaLine={`${sortedDeadlines.length} open posting${sortedDeadlines.length === 1 ? "" : "s"}`}
        actions={
          <Link
            href="/student/browse"
            className="inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
          >
            Browse all projects
          </Link>
        }
      />

      {sortedDeadlines.length === 0 ? (
        <EmptyStateCard
          icon={<Calendar className="size-5" strokeWidth={1.75} />}
          title="No upcoming deadlines right now"
          description="There are no open research postings with upcoming deadlines at the moment. You can still pitch an idea privately to an accepting faculty supervisor."
          actionLabel="Propose an idea"
          actionHref="/student/proposals/new"
        />
      ) : (
        <div className="divide-y divide-[var(--border-default)] rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--surface-card)]">
          {sortedDeadlines.map(({ posting, eligibility, daysLeft }) => (
            <article
              key={posting.id}
              className="flex flex-wrap items-center justify-between gap-4 p-5"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={eligibility.tier} size="sm" />
                  <span className="font-mono-id text-xs font-semibold text-[var(--ink-primary)]">
                    {eligibility.score}% match
                  </span>
                  <span className="rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-secondary)]">
                    {formatPostingTypeLabel(posting.type)}
                  </span>
                </div>

                <h2 className="font-heading text-lg font-semibold text-[var(--ink-primary)]">
                  <Link
                    href={`/student/projects/${posting.id}`}
                    className="hover:text-[var(--accent-primary)] hover:underline"
                  >
                    {posting.title}
                  </Link>
                </h2>

                <p className="text-xs text-[var(--ink-secondary)]">
                  {posting.facultyName} · {posting.hoursPerWeek} hrs/week ·{" "}
                  {Math.max(0, posting.openings - posting.filledCount)} of {posting.openings} seats open
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <div className="text-right">
                  <p className="font-mono-id inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-primary)]">
                    <Clock className="size-4 text-[var(--accent-primary)]" strokeWidth={1.75} aria-hidden="true" />
                    <span>{formatFullDate(posting.applyBy)}</span>
                  </p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {daysLeft > 0
                      ? `${daysLeft} day${daysLeft === 1 ? "" : "s"} remaining`
                      : daysLeft === 0
                        ? "Closes today"
                        : "Closing soon"}
                  </p>
                </div>

                <Link
                  href={`/student/projects/${posting.id}`}
                  className="inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-medium text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
                >
                  <span>View</span>
                  <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
