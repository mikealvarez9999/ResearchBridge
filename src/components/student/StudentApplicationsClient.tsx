"use client";

import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Compass,
  ExternalLink,
  Eye,
  Inbox,
  MailOpen,
  MessageSquare,
  Trash2,
} from "lucide-react";
import { EmptyStateCard } from "@/components/patterns/EmptyStateCard";
import { StatusTimeline } from "@/components/patterns/StatusTimeline";
import { AppButton } from "@/components/ui/AppButton";
import { AppModal } from "@/components/ui/AppModal";
import { AppTable, type AppTableColumn } from "@/components/ui/AppTable";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { notifyToast } from "@/components/ui/ToastRegion";
import { buildApplicationTimelineSteps } from "@/lib/applications/timeline";
import { DEMO_ROLE_USER_IDS } from "@/lib/data/seed-fixtures";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { formatFullDate, formatShortDate } from "@/lib/format";
import type { Application } from "@/lib/types/domain";
import { cn } from "@/lib/utils";
import { validateSafeHttpsUrl } from "@/lib/validators/url";

type FilterTabId = "all" | "active" | "accepted" | "declined" | "withdrawn";

const FILTER_TABS: { id: FilterTabId; label: string }[] = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "accepted", label: "Accepted" },
  { id: "declined", label: "Declined" },
  { id: "withdrawn", label: "Withdrawn" },
];

const PENDING_STATUSES = new Set<Application["status"]>([
  "submitted",
  "under_review",
  "shortlisted",
]);

function matchesFilter(app: Application, filter: FilterTabId): boolean {
  if (filter === "all") return true;
  if (filter === "active") return PENDING_STATUSES.has(app.status);
  return app.status === filter;
}

export function StudentApplicationsClient() {
  const { snapshot, repository } = useDemoStore();
  const studentId = DEMO_ROLE_USER_IDS.student;

  const [activeTab, setActiveTab] = useState<FilterTabId>("all");
  const [detailAppId, setDetailAppId] = useState<string | null>(null);
  const [messageAppId, setMessageAppId] = useState<string | null>(null);
  const [withdrawAppId, setWithdrawAppId] = useState<string | null>(null);

  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const studentApplications = useMemo(
    () =>
      snapshot.applications
        .filter((a) => a.studentId === studentId)
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        ),
    [snapshot.applications, studentId]
  );

  const tabCounts = useMemo(() => {
    const counts: Record<FilterTabId, number> = {
      all: studentApplications.length,
      active: 0,
      accepted: 0,
      declined: 0,
      withdrawn: 0,
    };
    for (const app of studentApplications) {
      if (PENDING_STATUSES.has(app.status)) counts.active += 1;
      else if (app.status === "accepted") counts.accepted += 1;
      else if (app.status === "declined") counts.declined += 1;
      else if (app.status === "withdrawn") counts.withdrawn += 1;
    }
    return counts;
  }, [studentApplications]);

  const filteredApplications = useMemo(
    () =>
      studentApplications.filter((app) => matchesFilter(app, activeTab)),
    [studentApplications, activeTab]
  );

  const detailApp =
    studentApplications.find((a) => a.id === detailAppId) ?? null;
  const messageApp =
    studentApplications.find((a) => a.id === messageAppId) ?? null;
  const withdrawApp =
    studentApplications.find((a) => a.id === withdrawAppId) ?? null;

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

  async function handleConfirmWithdraw() {
    if (!withdrawApp) return;
    await repository.withdrawApplication(withdrawApp.id, studentId);
    notifyToast("Application withdrawn", {
      description: `Your application for "${withdrawApp.postingTitle}" has been withdrawn.`,
      variant: "default",
    });
  }

  const columns: AppTableColumn<Application>[] = [
    {
      id: "posting",
      header: "Project posting",
      isRowHeader: true,
      sortable: true,
      sortValue: (row) => row.postingTitle,
      renderCell: (row) => (
        <div className="space-y-1">
          <Link
            href={`/student/projects/${row.postingId}`}
            className="font-medium text-[var(--ink-primary)] hover:text-[var(--accent-primary)] hover:underline"
          >
            {row.postingTitle}
          </Link>
          {row.enrolmentType === "exceptional" ? (
            <div>
              <StatusBadge status="exceptional" size="sm" />
            </div>
          ) : null}
        </div>
      ),
    },
    {
      id: "faculty",
      header: "Supervisor",
      sortable: true,
      sortValue: (row) => row.facultyName,
      renderCell: (row) => (
        <span className="text-sm text-[var(--ink-secondary)]">
          {row.facultyName}
        </span>
      ),
    },
    {
      id: "applied",
      header: "Applied",
      sortable: true,
      sortValue: (row) => row.createdAt,
      renderCell: (row) => (
        <span className="whitespace-nowrap text-sm text-[var(--ink-secondary)]">
          {formatShortDate(row.createdAt)}
        </span>
      ),
    },
    {
      id: "eligibility",
      header: "Eligibility",
      sortable: true,
      sortValue: (row) => row.eligibilityScore,
      renderCell: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge status={row.eligibilityTier} size="sm" />
          <span className="text-xs font-medium text-[var(--ink-muted)]">
            {row.eligibilityScore}%
          </span>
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
      renderCell: (row) => {
        const isPending = PENDING_STATUSES.has(row.status);
        const showMessageBtn =
          row.status === "declined" || Boolean(row.facultyMessage);

        return (
          <div className="flex flex-wrap items-center justify-end gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <AppButton
                variant="outline"
                size="sm"
                onPress={() => setDetailAppId(row.id)}
                leftIcon={<Eye className="size-3.5" strokeWidth={1.75} />}
              >
                Details
              </AppButton>

              {row.status === "accepted" ? (
                <Link
                  href={
                    row.channelId
                      ? `/channels/${row.channelId}`
                      : "/student/channels"
                  }
                  className="inline-flex min-h-[44px] md:min-h-[34px] items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-3 text-xs font-medium text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
                >
                  <MessageSquare
                    className="size-3.5"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>Open communication channel</span>
                </Link>
              ) : null}

              {showMessageBtn ? (
                <AppButton
                  variant="secondary"
                  size="sm"
                  onPress={() => setMessageAppId(row.id)}
                  leftIcon={<MailOpen className="size-3.5" strokeWidth={1.75} />}
                >
                  See message
                </AppButton>
              ) : null}
            </div>

            {isPending ? (
              <AppButton
                variant="danger"
                size="sm"
                onPress={() => setWithdrawAppId(row.id)}
                leftIcon={<Trash2 className="size-3.5" strokeWidth={1.75} />}
              >
                Withdraw
              </AppButton>
            ) : null}
          </div>
        );
      },
    },
  ];

  const safeDetailPortfolio =
    detailApp?.portfolioUrl &&
    validateSafeHttpsUrl(detailApp.portfolioUrl).ok
      ? validateSafeHttpsUrl(detailApp.portfolioUrl)
      : null;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-heading text-[length:var(--text-page-title)] font-semibold leading-tight text-[var(--ink-primary)]">
            My applications
          </h1>
          <p className="max-w-[64ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
            Track review progress, read faculty feedback, open accepted research channels, or withdraw pending applications.
          </p>
        </div>
        <Link
          href="/student/browse"
          className="inline-flex min-h-[44px] md:min-h-[38px] items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-medium text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
        >
          <Compass className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Browse projects</span>
        </Link>
      </header>

      {/* Filter tabs */}
      <div
        role="tablist"
        aria-label="Filter applications by status"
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
              id={`apps-tab-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              aria-selected={isSelected}
              aria-controls="apps-tabpanel"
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
              <span className="rounded-[var(--radius-pill)] bg-[var(--surface-card)] px-2 py-0.5 text-xs font-semibold text-[var(--ink-secondary)]">
                {tabCounts[tab.id]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tabpanel */}
      <div
        id="apps-tabpanel"
        role="tabpanel"
        aria-labelledby={`apps-tab-${activeTab}`}
      >
        {studentApplications.length === 0 ? (
          <EmptyStateCard
            icon={<Inbox className="size-5" strokeWidth={1.75} />}
            title="You have not applied to any projects yet"
            description="Explore open IUB CSE thesis, senior project, and research assistant postings to see your eligibility match and submit your first application."
            actionLabel="Browse open projects"
            actionHref="/student/browse"
          />
        ) : filteredApplications.length === 0 ? (
          <EmptyStateCard
            icon={<Inbox className="size-5" strokeWidth={1.75} />}
            title={`No ${activeTab} applications`}
            description="None of your applications currently match this filter."
            actionLabel="Show all applications"
            onAction={() => setActiveTab("all")}
          />
        ) : (
          <AppTable
            ariaLabel="Student research applications"
            rows={filteredApplications}
            columns={columns}
            getRowTextValue={(row) =>
              `${row.postingTitle} ${row.facultyName} ${row.status}`
            }
          />
        )}
      </div>

      {/* Details + StatusTimeline Modal */}
      <AppModal
        isOpen={Boolean(detailApp)}
        onOpenChange={(open) => {
          if (!open) setDetailAppId(null);
        }}
        title={detailApp?.postingTitle ?? "Application details"}
        subtitle={
          detailApp
            ? `Supervised by ${detailApp.facultyName} · Applied ${formatFullDate(detailApp.createdAt)}`
            : undefined
        }
        size="lg"
        footer={
          detailApp ? (
            <div className="flex w-full flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                {detailApp.status === "accepted" ? (
                  <Link
                    href={
                      detailApp.channelId
                        ? `/channels/${detailApp.channelId}`
                        : "/student/channels"
                    }
                    className="inline-flex min-h-[44px] md:min-h-[38px] items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-medium text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
                  >
                    <MessageSquare className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    <span>Open communication channel</span>
                  </Link>
                ) : null}
                {PENDING_STATUSES.has(detailApp.status) ? (
                  <AppButton
                    variant="danger"
                    onPress={() => {
                      const targetId = detailApp.id;
                      setDetailAppId(null);
                      setWithdrawAppId(targetId);
                    }}
                    leftIcon={<Trash2 className="size-4" strokeWidth={1.75} />}
                  >
                    Withdraw application
                  </AppButton>
                ) : null}
              </div>

              <AppButton
                variant="outline"
                onPress={() => setDetailAppId(null)}
              >
                Close
              </AppButton>
            </div>
          ) : null
        }
      >
        {detailApp ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <StatusBadge status={detailApp.status} size="md" />
              <StatusBadge status={detailApp.eligibilityTier} size="md" />
              {detailApp.enrolmentType === "exceptional" ? (
                <StatusBadge status="exceptional" size="md" />
              ) : null}
              <span className="text-xs font-medium text-[var(--ink-secondary)]">
                {detailApp.eligibilityScore}% match · {detailApp.hoursPerWeek} hrs/week
              </span>
            </div>

            <section className="rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4">
              <h3 className="mb-4 text-sm font-semibold text-[var(--ink-primary)]">
                Progress timeline
              </h3>
              <StatusTimeline steps={buildApplicationTimelineSteps(detailApp)} />
            </section>

            {detailApp.facultyMessage ? (
              <section className="rounded-[var(--radius-control)] border border-[var(--status-info-border)] bg-[var(--status-info-bg)] p-4 text-sm text-[var(--status-info-fg)] space-y-1">
                <h3 className="font-semibold">
                  Message from {detailApp.facultyName}
                </h3>
                <p className="leading-relaxed">{detailApp.facultyMessage}</p>
              </section>
            ) : null}

            <section className="space-y-4">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                  Motivation
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[var(--ink-primary)]">
                  {detailApp.motivation}
                </p>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                  Relevant experience
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[var(--ink-primary)]">
                  {detailApp.relevantExperience}
                </p>
              </div>

              {safeDetailPortfolio && safeDetailPortfolio.ok ? (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                    Attached portfolio or CV link
                  </h3>
                  <a
                    href={safeDetailPortfolio.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex min-h-[44px] md:min-h-[36px] items-center gap-1.5 text-sm font-medium text-[var(--accent-primary)] hover:underline"
                  >
                    <span>{safeDetailPortfolio.url}</span>
                    <ExternalLink className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </a>
                </div>
              ) : null}
            </section>
          </div>
        ) : null}
      </AppModal>

      {/* Faculty Message Modal */}
      <AppModal
        isOpen={Boolean(messageApp)}
        onOpenChange={(open) => {
          if (!open) setMessageAppId(null);
        }}
        title={`Message from ${messageApp?.facultyName ?? "faculty"}`}
        subtitle={messageApp?.postingTitle}
        size="sm"
        footer={
          <div className="flex w-full flex-wrap items-center justify-end gap-4">
            <Link
              href="/student/browse"
              className="inline-flex min-h-[44px] md:min-h-[38px] items-center gap-1.5 text-sm font-medium text-[var(--accent-primary)] hover:underline"
            >
              <span>Browse other projects</span>
              <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
            <AppButton variant="primary" onPress={() => setMessageAppId(null)}>
              Done
            </AppButton>
          </div>
        }
      >
        {messageApp ? (
          <div className="space-y-3">
            <StatusBadge status={messageApp.status} size="md" />
            <p className="rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4 text-sm leading-relaxed text-[var(--ink-primary)]">
              {messageApp.facultyMessage ??
                "No additional note was included with this decision."}
            </p>
          </div>
        ) : null}
      </AppModal>

      {/* Withdraw Confirmation Dialog */}
      <ConfirmActionDialog
        isOpen={Boolean(withdrawApp)}
        onOpenChange={(open) => {
          if (!open) setWithdrawAppId(null);
        }}
        title="Withdraw this application?"
        consequence={
          withdrawApp
            ? `Withdrawing removes your application for "${withdrawApp.postingTitle}" from ${withdrawApp.facultyName}'s review queue. You can re-apply later if the posting remains open.`
            : ""
        }
        confirmLabel="Withdraw application"
        cancelLabel="Keep application"
        intent="danger"
        onConfirm={handleConfirmWithdraw}
      />
    </div>
  );
}
