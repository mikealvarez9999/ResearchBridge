"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Users } from "lucide-react";
import { EmptyStateCard } from "@/components/patterns/EmptyStateCard";
import { StatusTabs } from "@/components/patterns/StatusTabs";
import { AppSelect } from "@/components/ui/AppSelect";
import { AppTable, type AppTableColumn } from "@/components/ui/AppTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  buildFacultyApplicantRows,
  matchesApplicantTab,
  type ApplicantRow,
  type ApplicantTab,
} from "@/lib/applications/faculty-view";
import { DEMO_ROLE_USER_IDS } from "@/lib/data/seed-fixtures";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { formatShortDate } from "@/lib/format";

const ALL_POSTINGS = "all";

const TAB_LABELS: Array<{ id: ApplicantTab; label: string }> = [
  { id: "pending", label: "To review" },
  { id: "shortlisted", label: "Shortlisted" },
  { id: "accepted", label: "Accepted" },
  { id: "declined", label: "Declined" },
  { id: "all", label: "All" },
];

/**
 * F4 Faculty Applicants: strictly this faculty member's applicants, filterable by
 * posting and status, ranked by Eligibility Match % with an explicit tier badge.
 */
export function FacultyApplicantsClient() {
  const { snapshot } = useDemoStore();
  const facultyId = DEMO_ROLE_USER_IDS.faculty;
  const [tab, setTab] = useState<ApplicantTab>("pending");
  const [postingId, setPostingId] = useState(ALL_POSTINGS);

  const rows = useMemo(
    () => buildFacultyApplicantRows(snapshot, facultyId),
    [snapshot, facultyId]
  );

  const postingOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const row of rows) seen.set(row.posting.id, row.posting.title);
    return [
      { id: ALL_POSTINGS, label: "All postings" },
      ...Array.from(seen, ([id, label]) => ({ id, label })),
    ];
  }, [rows]);

  const postingFiltered = useMemo(
    () =>
      postingId === ALL_POSTINGS
        ? rows
        : rows.filter((r) => r.posting.id === postingId),
    [rows, postingId]
  );

  const tabs = TAB_LABELS.map((t) => ({
    ...t,
    count: postingFiltered.filter((r) =>
      matchesApplicantTab(r.application.status, t.id)
    ).length,
  }));

  const visible = postingFiltered.filter((r) =>
    matchesApplicantTab(r.application.status, tab)
  );

  const columns: AppTableColumn<ApplicantRow>[] = [
    {
      id: "student",
      header: "Applicant",
      isRowHeader: true,
      sortable: true,
      sortValue: (r) => r.application.studentName,
      renderCell: (r) => (
        <div className="space-y-0.5">
          <Link
            href={`/faculty/applicants/${r.application.id}`}
            className="inline-flex min-h-[44px] md:min-h-0 items-center font-medium text-[var(--ink-primary)] hover:text-[var(--accent-primary)] hover:underline"
          >
            {r.application.studentName}
          </Link>
          <p className="font-mono-id text-xs text-[var(--ink-muted)]">
            {r.application.studentIubId} · CGPA {r.application.studentCgpa.toFixed(2)} · Sem{" "}
            {r.application.studentSemester}
          </p>
        </div>
      ),
    },
    {
      id: "posting",
      header: "Posting",
      sortable: true,
      sortValue: (r) => r.posting.title,
      renderCell: (r) => (
        <p className="max-w-[28ch] text-sm text-[var(--ink-secondary)]">
          {r.posting.title}
        </p>
      ),
    },
    {
      id: "match",
      header: "Eligibility match",
      sortable: true,
      sortValue: (r) => r.eligibility.score,
      renderCell: (r) => (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-id text-sm font-semibold text-[var(--ink-primary)]">
            {r.eligibility.score}%
          </span>
          <StatusBadge status={r.eligibility.tier} size="sm" />
        </div>
      ),
    },
    {
      id: "status",
      header: "Status",
      sortable: true,
      sortValue: (r) => r.application.status,
      renderCell: (r) => <StatusBadge status={r.application.status} size="sm" />,
    },
    {
      id: "applied",
      header: "Applied",
      sortable: true,
      sortValue: (r) => r.application.createdAt,
      renderCell: (r) => (
        <span className="font-mono-id text-xs text-[var(--ink-secondary)]">
          {formatShortDate(r.application.createdAt)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <h1 className="font-heading text-[length:var(--text-page-title)] font-semibold leading-tight text-[var(--ink-primary)]">
          Applicants
        </h1>
        <p className="max-w-[66ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
          Review students who applied to your postings, ranked by how well they match your posted criteria.
        </p>
      </header>

      <AppSelect
        label="Posting"
        options={postingOptions}
        value={postingId}
        onChange={setPostingId}
        className="max-w-md"
      />

      <StatusTabs
        idPrefix="applicants"
        ariaLabel="Filter applicants by status"
        tabs={tabs}
        active={tab}
        onChange={setTab}
      />
      <p className="sr-only" aria-live="polite">
        Showing {visible.length} applicants in the {tab} view.
      </p>

      <div id="applicants-tabpanel" role="tabpanel" aria-labelledby={`applicants-tab-${tab}`}>
        {rows.length === 0 ? (
          <EmptyStateCard
            icon={<Users className="size-5" strokeWidth={1.75} />}
            title="No applicants yet"
            description="Applications to your postings appear here as soon as students submit them."
            actionLabel="View my postings"
            actionHref="/faculty/postings"
          />
        ) : (
          <AppTable
            ariaLabel="Applicants ranked by eligibility match"
            rows={visible}
            columns={columns}
            getRowTextValue={(r) =>
              `${r.application.studentName} ${r.posting.title} ${r.eligibility.tier}`
            }
            emptyTitle="No applicants in this view"
            emptyDescription="Try another status tab or posting filter."
          />
        )}
      </div>
    </div>
  );
}
