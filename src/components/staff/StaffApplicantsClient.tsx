"use client";

import { useMemo, useState } from "react";
import { BellRing, CheckCircle2, Clock, ShieldCheck } from "lucide-react";
import { EmptyStateCard } from "@/components/patterns/EmptyStateCard";
import { RoleBannerHeader } from "@/components/patterns/RoleBannerHeader";
import { StatusTabs, type StatusTabItem } from "@/components/patterns/StatusTabs";
import { AppButton } from "@/components/ui/AppButton";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { notifyToast } from "@/components/ui/ToastRegion";
import { DEMO_ROLE_USER_IDS } from "@/lib/data/seed-fixtures";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { mapUserError } from "@/lib/errors/user-messages";
import { formatShortDate } from "@/lib/format";
import type { Application } from "@/lib/types/domain";

type WaitingScope = "overdue" | "all_pending";

const PENDING_STATUSES = new Set<Application["status"]>([
  "submitted",
  "under_review",
  "shortlisted",
]);

export function StaffApplicantsClient() {
  const { snapshot, repository } = useDemoStore();
  const staffId = DEMO_ROLE_USER_IDS.staff;
  const staffProfile = snapshot.staffProfiles[staffId];

  const [scope, setScope] = useState<WaitingScope>("overdue");
  const [pendingNudgeApp, setPendingNudgeApp] = useState<Application | null>(
    null
  );

  const allPendingOldestFirst = useMemo(
    () =>
      snapshot.applications
        .filter((a) => PENDING_STATUSES.has(a.status))
        .sort((a, b) => b.waitingDays - a.waitingDays),
    [snapshot.applications]
  );

  const overdueOldestFirst = useMemo(
    () => allPendingOldestFirst.filter((a) => a.waitingDays >= 5),
    [allPendingOldestFirst]
  );

  const visibleApplications =
    scope === "overdue" ? overdueOldestFirst : allPendingOldestFirst;

  const tabs: StatusTabItem<WaitingScope>[] = [
    {
      id: "overdue",
      label: "Waiting 5+ days",
      count: overdueOldestFirst.length,
    },
    {
      id: "all_pending",
      label: "All pending applications",
      count: allPendingOldestFirst.length,
    },
  ];

  async function handleConfirmNudge() {
    if (!pendingNudgeApp) return;
    try {
      await repository.markFacultyNotifiedByStaff(pendingNudgeApp.id, staffId);
      notifyToast(`Marked ${pendingNudgeApp.facultyName} updated`, {
        description:
          "Logged in the CSE Office audit trail and captured in Demo Mail Inspector.",
        variant: "success",
      });
      setPendingNudgeApp(null);
    } catch (error) {
      const mapped = mapUserError(error);
      notifyToast(mapped.title, {
        description: mapped.action,
        variant: "danger",
      });
      throw error;
    }
  }

  return (
    <div className="space-y-6">
      <RoleBannerHeader
        role="staff"
        heading="Waiting-age overview (read-only)"
        subtitle="Monitor how long student applications have been waiting on faculty review, sorted oldest first. Admissions decisions stay strictly with faculty supervisors."
        metaLine={`${staffProfile?.name ?? "Nabila Islam"} · Read-only audit view`}
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)]">
            <ShieldCheck className="size-3.5 shrink-0" strokeWidth={1.75} />
            Read-only · Faculty-only decisions
          </span>
        }
      />

      <StatusTabs
        idPrefix="staff-applicants"
        ariaLabel="Filter waiting applications"
        tabs={tabs}
        active={scope}
        onChange={setScope}
      />

      <div
        id="staff-applicants-tabpanel"
        role="tabpanel"
        aria-labelledby={`staff-applicants-tab-${scope}`}
        className="space-y-4"
      >
        <p aria-live="polite" className="text-xs text-[var(--ink-muted)]">
          Showing {visibleApplications.length} pending applications, oldest
          first.
        </p>

        {visibleApplications.length === 0 ? (
          <EmptyStateCard
            icon={<Clock className="size-6" strokeWidth={1.75} />}
            title="No applications waiting in this view"
            description="All pending applications are within the normal faculty review window."
            actionLabel={
              scope === "overdue" ? "View all pending applications" : undefined
            }
            onAction={
              scope === "overdue" ? () => setScope("all_pending") : undefined
            }
          />
        ) : (
          <ul className="space-y-3">
            {visibleApplications.map((app) => (
              <li
                key={app.id}
                className="rb-card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-heading text-base font-semibold text-[var(--ink-primary)]">
                      {app.studentName}
                    </span>
                    <span className="font-mono-id text-xs text-[var(--ink-muted)]">
                      {app.studentIubId}
                    </span>
                    <StatusBadge status={app.status} />
                    <StatusBadge
                      status={app.waitingDays >= 5 ? "pending" : "submitted"}
                      labelOverride={`Waiting ${app.waitingDays} ${app.waitingDays === 1 ? "day" : "days"}`}
                    />
                  </div>
                  <p className="text-sm text-[var(--ink-secondary)]">
                    <span className="font-medium text-[var(--ink-primary)]">
                      {app.postingTitle}
                    </span>{" "}
                    · Supervisor: {app.facultyName}
                  </p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Applied {formatShortDate(app.createdAt)}
                    {app.facultyNotifiedByStaffAt
                      ? ` · Faculty updated ${formatShortDate(app.facultyNotifiedByStaffAt)}`
                      : " · No staff reminder logged yet"}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {app.facultyNotifiedByStaffAt ? (
                    <span className="inline-flex min-h-[44px] md:min-h-[36px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3 text-xs font-semibold text-[var(--status-success-fg)]">
                      <CheckCircle2 className="size-3.5" strokeWidth={1.75} />
                      Faculty updated
                    </span>
                  ) : (
                    <AppButton
                      variant="outline"
                      onPress={() => setPendingNudgeApp(app)}
                      leftIcon={
                        <BellRing className="size-3.5" strokeWidth={1.75} />
                      }
                    >
                      Mark faculty updated
                    </AppButton>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmActionDialog
        isOpen={Boolean(pendingNudgeApp)}
        onOpenChange={(open) => {
          if (!open) setPendingNudgeApp(null);
        }}
        title={
          pendingNudgeApp
            ? `Mark ${pendingNudgeApp.facultyName} updated?`
            : "Mark faculty updated?"
        }
        consequence={
          pendingNudgeApp
            ? `This logs a CSE Office audit entry and sends a calm reminder email to ${pendingNudgeApp.facultyName} about ${pendingNudgeApp.studentName} (${pendingNudgeApp.waitingDays} days waiting). It does not change the application status.`
            : ""
        }
        confirmLabel="Mark faculty updated"
        intent="primary"
        onConfirm={handleConfirmNudge}
      />
    </div>
  );
}
