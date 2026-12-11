"use client";

import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import {
  Ban,
  Copy,
  Edit3,
  FilePlus2,
  FileText,
  Inbox,
  RotateCcw,
  UserCheck,
} from "lucide-react";
import { closePostingAction, reopenPostingAction } from "@/app/(portal)/faculty/postings/actions";
import { EmptyStateCard } from "@/components/patterns/EmptyStateCard";
import { AppButton } from "@/components/ui/AppButton";
import { AppTable, type AppTableColumn } from "@/components/ui/AppTable";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { notifyToast } from "@/components/ui/ToastRegion";
import { DEMO_ROLE_USER_IDS } from "@/lib/data/seed-fixtures";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { mapUserError } from "@/lib/errors/user-messages";
import {
  formatPostingTypeLabel,
  formatProjectStageLabel,
  formatShortDate,
} from "@/lib/format";
import type { Posting, PostingStatus } from "@/lib/types/domain";
import { cn } from "@/lib/utils";

type PostingFilterTab = "all" | PostingStatus;

const FILTER_TABS: Array<{ id: PostingFilterTab; label: string }> = [
  { id: "all", label: "All" },
  { id: "open", label: "Open" },
  { id: "draft", label: "Drafts" },
  { id: "filled", label: "Filled" },
  { id: "closed", label: "Closed" },
];

/**
 * F2 Faculty My Postings view:
 * Role-scoped strictly to the active faculty supervisor's postings,
 * with WAI-ARIA status tabs, counts, responsive AppTable, Edit/Duplicate/Reopen,
 * and ConfirmActionDialog-gated Close action.
 */
export function FacultyPostingsClient() {
  const { snapshot, repository } = useDemoStore();
  const facultyId = DEMO_ROLE_USER_IDS.faculty;

  const [activeTab, setActiveTab] = useState<PostingFilterTab>("all");
  const [closingPostingId, setClosingPostingId] = useState<string | null>(null);
  const [busyPostingId, setBusyPostingId] = useState<string | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const myPostings = useMemo(
    () =>
      snapshot.postings
        .filter((p) => p.facultyId === facultyId)
        .sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        ),
    [facultyId, snapshot.postings]
  );

  const applicantCountByPosting = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const app of snapshot.applications) {
      if (app.facultyId === facultyId && app.status !== "withdrawn") {
        counts[app.postingId] = (counts[app.postingId] ?? 0) + 1;
      }
    }
    return counts;
  }, [facultyId, snapshot.applications]);

  const tabCounts = useMemo(() => {
    const counts: Record<PostingFilterTab, number> = {
      all: myPostings.length,
      open: 0,
      draft: 0,
      filled: 0,
      closed: 0,
    };
    for (const p of myPostings) {
      counts[p.status] += 1;
    }
    return counts;
  }, [myPostings]);

  const filteredPostings = useMemo(
    () =>
      activeTab === "all"
        ? myPostings
        : myPostings.filter((p) => p.status === activeTab),
    [activeTab, myPostings]
  );

  const closingPosting =
    myPostings.find((p) => p.id === closingPostingId) ?? null;

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const nextIndex =
      event.key === "ArrowRight"
        ? (index + 1) % FILTER_TABS.length
        : (index - 1 + FILTER_TABS.length) % FILTER_TABS.length;
    const nextTab = FILTER_TABS[nextIndex];
    if (nextTab) {
      setActiveTab(nextTab.id);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  async function handleConfirmClose() {
    if (!closingPosting) return;
    await closePostingAction(closingPosting.id, facultyId, repository);
    notifyToast("Posting closed", {
      description: `"${closingPosting.title}" no longer accepts new student applications.`,
      variant: "default",
    });
  }

  async function handleReopen(posting: Posting) {
    setBusyPostingId(posting.id);
    try {
      await reopenPostingAction(posting.id, facultyId, repository);
      notifyToast(
        posting.status === "draft" ? "Posting published" : "Posting reopened",
        {
          description: `"${posting.title}" is now visible in student Browse.`,
          variant: "success",
        }
      );
    } catch (error) {
      const mapped = mapUserError(error);
      notifyToast(mapped.title, {
        description: mapped.action,
        variant: "danger",
      });
    } finally {
      setBusyPostingId(null);
    }
  }

  const columns: AppTableColumn<Posting>[] = [
    {
      id: "title",
      header: "Posting",
      isRowHeader: true,
      sortable: true,
      sortValue: (row) => row.title,
      renderCell: (row) => (
        <div className="space-y-1.5">
          <Link
            href={`/faculty/postings/${row.id}/edit`}
            className="font-medium text-[var(--ink-primary)] hover:text-[var(--accent-primary)] hover:underline"
          >
            {row.title}
          </Link>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
            <span>{formatPostingTypeLabel(row.type)}</span>
            <span>·</span>
            <span>{formatProjectStageLabel(row.stage)}</span>
            <span className="inline-flex items-center gap-1 rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--ink-secondary)]">
              <UserCheck className="size-3" strokeWidth={1.75} aria-hidden="true" />
              <span>
                {row.postedByStaffName
                  ? `Posted by: ${row.postedByStaffName}`
                  : "Posted by: You"}
              </span>
            </span>
            {row.circularPdf ? (
              <span className="inline-flex items-center gap-1 font-mono-id text-xs text-[var(--status-info-fg)]">
                <FileText className="size-3" strokeWidth={1.75} aria-hidden="true" />
                <span className="break-all">{row.circularPdf.name}</span>
              </span>
            ) : null}
          </div>
        </div>
      ),
    },
    {
      id: "seats",
      header: "Seats & applicants",
      sortable: true,
      sortValue: (row) => row.openings - row.filledCount,
      renderCell: (row) => {
        const applicantCount = applicantCountByPosting[row.id] ?? 0;
        return (
          <div className="space-y-0.5 text-xs">
            <p className="font-mono-id font-semibold text-[var(--ink-primary)]">
              {row.filledCount} / {row.openings} filled
            </p>
            <p className="text-[var(--ink-muted)]">
              {applicantCount} applicant{applicantCount === 1 ? "" : "s"}
            </p>
          </div>
        );
      },
    },
    {
      id: "deadline",
      header: "Deadline",
      sortable: true,
      sortValue: (row) => row.applyBy,
      renderCell: (row) => (
        <div className="space-y-0.5 text-xs">
          <p className="font-mono-id font-medium text-[var(--ink-primary)]">
            {formatShortDate(row.applyBy)}
          </p>
          <p className="font-mono-id text-[var(--ink-muted)]">
            {row.hoursPerWeek} hrs/wk
          </p>
        </div>
      ),
    },
    {
      id: "status",
      header: "Status",
      sortable: true,
      sortValue: (row) => row.status,
      renderCell: (row) => <StatusBadge status={row.status} size="sm" />,
    },
    {
      id: "actions",
      header: "Actions",
      renderCell: (row) => (
        <div className="flex flex-wrap items-center justify-end gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/faculty/postings/${row.id}/edit`}
              aria-label={`Edit ${row.title}`}
              className="inline-flex min-h-[44px] md:min-h-[34px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
            >
              <Edit3 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Edit</span>
            </Link>

            <Link
              href={`/faculty/postings/new?duplicateFrom=${row.id}`}
              aria-label={`Duplicate ${row.title}`}
              className="inline-flex min-h-[44px] md:min-h-[34px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-3 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
            >
              <Copy className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Duplicate</span>
            </Link>

            {row.status === "closed" || row.status === "draft" ? (
              <AppButton
                variant="primary"
                size="sm"
                aria-label={`${row.status === "draft" ? "Publish" : "Reopen"} ${row.title}`}
                isLoading={busyPostingId === row.id}
                onPress={() => void handleReopen(row)}
                leftIcon={<RotateCcw className="size-3.5" strokeWidth={1.75} />}
              >
                {row.status === "draft" ? "Publish" : "Reopen"}
              </AppButton>
            ) : null}
          </div>

          {row.status === "open" || row.status === "filled" ? (
            <AppButton
              variant="outline"
              size="sm"
              aria-label={`Close ${row.title}`}
              onPress={() => setClosingPostingId(row.id)}
              leftIcon={<Ban className="size-3.5" strokeWidth={1.75} />}
              className="border-[var(--status-danger-border)] text-[var(--status-danger-fg)]"
            >
              Close
            </AppButton>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-heading text-[length:var(--text-page-title)] font-semibold leading-tight text-[var(--ink-primary)]">
            My research postings
          </h1>
          <p className="max-w-[66ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
            Publish open projects, import PDF circulars into structured drafts, edit criteria, or close filled postings.
          </p>
        </div>

        <Link
          href="/faculty/postings/new"
          className="inline-flex min-h-[44px] md:min-h-[38px] items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-medium text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
        >
          <FilePlus2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>New posting</span>
        </Link>
      </header>

      {/* WAI-ARIA Status Filter Tabs */}
      <div
        role="tablist"
        aria-label="Filter postings by status"
        className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border-default)] pb-3"
      >
        {FILTER_TABS.map((tab, index) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`postings-tab-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              aria-selected={isSelected}
              aria-controls="postings-tabpanel"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
              className={cn(
                "inline-flex min-h-[44px] md:min-h-[36px] items-center gap-2 rounded-[var(--radius-control)] border px-3.5 text-sm font-medium transition-colors",
                isSelected
                  ? "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]"
                  : "border-transparent bg-transparent text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
              )}
            >
              <span>{tab.label}</span>
              <span className="font-mono-id rounded-[var(--radius-pill)] bg-[var(--surface-card)] px-2 py-0.5 text-xs font-semibold text-[var(--ink-secondary)]">
                {tabCounts[tab.id]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Live region announcing count */}
      <p className="sr-only" aria-live="polite">
        Showing {filteredPostings.length} postings in {activeTab} view.
      </p>

      <div
        id="postings-tabpanel"
        role="tabpanel"
        aria-labelledby={`postings-tab-${activeTab}`}
      >
        {myPostings.length === 0 ? (
          <EmptyStateCard
            icon={<Inbox className="size-5" strokeWidth={1.75} />}
            title="You have not created any research postings yet"
            description="Create a structured posting manually or import an existing PDF circular to recruit IUB CSE students."
            actionLabel="Create your first posting"
            actionHref="/faculty/postings/new"
          />
        ) : filteredPostings.length === 0 ? (
          <EmptyStateCard
            icon={<Inbox className="size-5" strokeWidth={1.75} />}
            title={`No ${activeTab} postings right now`}
            description="None of your research postings currently match this status filter."
            actionLabel="Show all postings"
            onAction={() => setActiveTab("all")}
            secondaryLabel="New posting"
            secondaryHref="/faculty/postings/new"
          />
        ) : (
          <AppTable
            ariaLabel="Faculty research postings"
            rows={filteredPostings}
            columns={columns}
            getRowTextValue={(row) =>
              `${row.title} ${row.type} ${row.status}`
            }
          />
        )}
      </div>

      {/* Close Confirmation Dialog (Nielsen H-5) */}
      <ConfirmActionDialog
        isOpen={Boolean(closingPosting)}
        onOpenChange={(open) => {
          if (!open) setClosingPostingId(null);
        }}
        title="Close this research posting?"
        consequence={
          closingPosting
            ? `Closing "${closingPosting.title}" removes it from student Browse and blocks new applications. Existing applicants remain reviewable and you can reopen it later.`
            : ""
        }
        confirmLabel="Close posting"
        cancelLabel="Keep posting open"
        intent="danger"
        onConfirm={handleConfirmClose}
      />
    </div>
  );
}
