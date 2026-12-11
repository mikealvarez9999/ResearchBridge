"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BellRing,
  CheckCircle2,
  Clock,
  FilePlus2,
  History,
  ShieldCheck,
} from "lucide-react";
import { DashboardSpotlight } from "@/components/patterns/DashboardSpotlight";
import { RoleBannerHeader } from "@/components/patterns/RoleBannerHeader";
import { AppButton } from "@/components/ui/AppButton";
import { AppModal } from "@/components/ui/AppModal";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import { InlineHelpPopover } from "@/components/ui/InlineHelpPopover";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { notifyToast } from "@/components/ui/ToastRegion";
import { DEMO_ROLE_USER_IDS } from "@/lib/data/seed-fixtures";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { mapUserError } from "@/lib/errors/user-messages";
import { formatAuditActionLabel, formatShortDate } from "@/lib/format";
import type { Application } from "@/lib/types/domain";

export function StaffDashboardClient() {
  const { snapshot, repository } = useDemoStore();
  const staffId = DEMO_ROLE_USER_IDS.staff;

  const [pendingNudgeApp, setPendingNudgeApp] = useState<Application | null>(
    null
  );
  const [proxyHintOpen, setProxyHintOpen] = useState(false);

  const staffProfile = snapshot.staffProfiles[staffId];
  const waitingApplications = snapshot.applications
    .filter((a) => a.status === "submitted" && a.waitingDays >= 5)
    .sort((a, b) => b.waitingDays - a.waitingDays);

  const unremindedCount = waitingApplications.filter(
    (a) => !a.facultyNotifiedByStaffAt
  ).length;

  const facultyList = Object.values(snapshot.facultyProfiles);
  const proxyPostings = snapshot.postings.filter((p) =>
    Boolean(p.postedByStaffId)
  );

  async function handleConfirmNudge() {
    if (!pendingNudgeApp) return;
    try {
      await repository.markFacultyNotifiedByStaff(pendingNudgeApp.id, staffId);
      notifyToast(`Reminder logged for ${pendingNudgeApp.facultyName}`, {
        description:
          "An intercepted reminder email was added to the Demo Mail Inspector and recorded in the CSE Office audit log.",
        variant: "success",
      });
      setPendingNudgeApp(null);
    } catch (error) {
      const mapped = mapUserError(error);
      notifyToast(mapped.title, { description: mapped.action, variant: "danger" });
      throw error;
    }
  }

  return (
    <div className="space-y-6">
      <RoleBannerHeader
        role="staff"
        heading={`CSE Office coordination, ${staffProfile?.name.split(" ")[0] ?? "Nabila"}`}
        subtitle="Publish postings on behalf of faculty, monitor applications waiting more than 5 days, and log reminders while keeping admissions decisions strictly with supervisors."
        metaLine={`${staffProfile?.designation ?? "Program Officer, Department of CSE"} · Room ${staffProfile?.officeRoom ?? "BC 5002"}`}
        actions={
          <Link
            href="/staff/post-for-faculty"
            className="inline-flex min-h-[44px] md:min-h-[38px] items-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
          >
            <FilePlus2 className="size-4" strokeWidth={1.75} />
            Post for a faculty member
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.65fr)_340px]">
        {/* Primary editorial column */}
        <div className="min-w-0 space-y-6">
          <DashboardSpotlight
            tone={unremindedCount > 0 ? "warm" : "default"}
            badge={
              <>
                <StatusBadge
                  status={unremindedCount > 0 ? "pending" : "confirmed"}
                  labelOverride={
                    unremindedCount > 0
                      ? "Follow-up needed"
                      : "All reminders logged"
                  }
                />
                <span className="inline-flex items-center gap-1 text-xs text-[var(--ink-muted)]">
                  <ShieldCheck className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  Read-only applicant visibility
                  <InlineHelpPopover
                    title="Staff permission boundary"
                    body="Department Staff can publish proxy postings and remind faculty about applications waiting 5+ days, while Accept and Decline authority stays strictly with faculty supervisors."
                  />
                </span>
              </>
            }
            title={
              unremindedCount > 0
                ? `${unremindedCount} applications waiting on faculty review for 5+ days`
                : "Every waiting application has a logged faculty reminder"
            }
            description="Logging a reminder records an audit entry and delivers a calm follow-up email (captured in Demo Mail Inspector) without altering the faculty member's admission decision."
            highlightFigure={{
              value: String(unremindedCount),
              caption: "Awaiting office follow-up",
            }}
            details={[
              {
                label: "Department postings",
                value: `${snapshot.postings.length} total`,
              },
              {
                label: "Posted via CSE Office",
                value: `${proxyPostings.length} proxy`,
              },
              {
                label: "Faculty active",
                value: `${facultyList.filter((f) => f.acceptingStudents).length} of ${facultyList.length}`,
              },
            ]}
          />

          {/* Waiting on Faculty (5+ Days) Priority Queue */}
          <section
            id="staff-waiting"
            aria-labelledby="staff-waiting-heading"
            className="rb-card scroll-mt-20 p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] pb-4">
              <h2
                id="staff-waiting-heading"
                className="font-heading text-xl font-semibold text-[var(--ink-primary)]"
              >
                Waiting on faculty (5+ days)
              </h2>
              <span className="font-mono-id text-xs text-[var(--ink-muted)]">
                {waitingApplications.length} tracked
              </span>
            </div>

            <div className="divide-y divide-[var(--border-default)]">
              {waitingApplications.map((app) => {
                const alreadyNotified = Boolean(app.facultyNotifiedByStaffAt);
                return (
                  <article
                    key={app.id}
                    className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-start gap-3.5">
                      <span
                        aria-hidden="true"
                        className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] font-mono-id text-xs font-bold text-[var(--status-warning-fg)]"
                      >
                        {app.waitingDays}d
                      </span>
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 rounded-[var(--radius-pill)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2.5 py-0.5 font-mono-id text-xs font-semibold text-[var(--status-warning-fg)]">
                            <Clock className="size-3" strokeWidth={1.75} aria-hidden="true" />
                            {app.waitingDays} days waiting
                          </span>
                          {alreadyNotified ? (
                            <StatusBadge
                              status="confirmed"
                              labelOverride="Faculty updated"
                            />
                          ) : (
                            <StatusBadge status="submitted" labelOverride="Unread" />
                          )}
                        </div>

                        <h3 className="text-[length:var(--text-card-title)] font-semibold leading-snug text-[var(--ink-primary)]">
                          {app.postingTitle}
                        </h3>

                        <p className="text-[length:var(--text-caption)] text-[var(--ink-secondary)]">
                          Supervisor:{" "}
                          <strong className="font-medium text-[var(--ink-primary)]">
                            {app.facultyName}
                          </strong>{" "}
                          · Applicant: {app.studentName}{" "}
                          <span className="font-mono-id text-[var(--ink-muted)]">
                            ({app.studentIubId})
                          </span>
                        </p>
                      </div>
                    </div>

                    {alreadyNotified ? (
                      <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-[var(--status-success-fg)]">
                        <CheckCircle2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
                        Reminder logged
                      </span>
                    ) : (
                      <AppButton
                        variant="outline"
                        onPress={() => setPendingNudgeApp(app)}
                        leftIcon={<BellRing className="size-4" strokeWidth={1.75} />}
                        className="shrink-0"
                      >
                        Mark faculty updated
                      </AppButton>
                    )}
                  </article>
                );
              })}
            </div>
          </section>

          {/* Department Postings Attribution List */}
          <section
            id="staff-postings"
            aria-labelledby="staff-postings-heading"
            className="rb-card scroll-mt-20 p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] pb-4">
              <h2
                id="staff-postings-heading"
                className="font-heading text-xl font-semibold text-[var(--ink-primary)]"
              >
                Active department postings
              </h2>
              <span className="font-mono-id text-xs text-[var(--ink-muted)]">
                {snapshot.postings.length} active
              </span>
            </div>

            <div className="divide-y divide-[var(--border-default)]">
              {snapshot.postings.map((posting) => (
                <div
                  key={posting.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-4 last:pb-1"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={posting.status} />
                      <span className="inline-flex items-center rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-medium leading-none text-[var(--ink-secondary)]">
                        {posting.postedByStaffName
                          ? `Posted by ${posting.postedByStaffName} (${posting.proxyChannel === "email" ? "Email" : "In person"})`
                          : "Posted directly by faculty"}
                      </span>
                    </div>
                    <h3 className="text-[length:var(--text-card-title)] font-semibold leading-snug text-[var(--ink-primary)]">
                      {posting.title}
                    </h3>
                    <p className="text-xs text-[var(--ink-secondary)]">
                      {posting.facultyName} · Deadline{" "}
                      <span className="font-mono-id">
                        {formatShortDate(posting.applyBy)}
                      </span>
                    </p>
                  </div>

                  <span className="font-mono-id shrink-0 text-xs font-semibold text-[var(--ink-primary)]">
                    {posting.filledCount} / {posting.openings} filled
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Purposeful Sticky Right Rail */}
        <aside
          aria-label="Faculty status and office activity"
          className="min-w-0 space-y-6 xl:sticky xl:top-24 xl:self-start"
        >
          <section
            id="staff-faculty"
            className="rb-card scroll-mt-20 space-y-3.5 p-5"
          >
            <h2 className="font-heading text-lg font-semibold text-[var(--ink-primary)]">
              Faculty intake status
            </h2>
            <ul className="divide-y divide-[var(--border-default)] text-xs">
              {facultyList.map((fac) => (
                <li
                  key={fac.userId}
                  className="space-y-1.5 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--ink-primary)]">
                      {fac.name}
                    </span>
                    <span className="font-mono-id text-[var(--ink-muted)]">
                      {fac.officeRoom}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <StatusBadge
                      status={fac.acceptingStudents ? "open" : "closed"}
                      labelOverride={
                        fac.acceptingStudents
                          ? "Taking applicants"
                          : "Applicants paused"
                      }
                    />
                    <StatusBadge
                      status={fac.acceptingProposals ? "active" : "closed"}
                      labelOverride={
                        fac.acceptingProposals ? "Open to ideas" : "Ideas closed"
                      }
                    />
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--surface-subtle)] space-y-3.5 p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-lg font-semibold text-[var(--ink-primary)]">
                Recent CSE Office activity
              </h2>
              <History className="size-4 text-[var(--ink-muted)]" strokeWidth={1.75} aria-hidden="true" />
            </div>

            <ul className="divide-y divide-[var(--border-default)] text-xs">
              {snapshot.auditEvents.slice(0, 5).map((event) => (
                <li
                  key={event.id}
                  className="space-y-1 py-2.5 first:pt-0 last:pb-0"
                >
                  <p className="leading-relaxed text-[var(--ink-primary)]">
                    {event.summary}
                  </p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {event.actorName} · {formatAuditActionLabel(event.action)}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>

      {/* Confirmation dialog before logging faculty reminder */}
      <ConfirmActionDialog
        isOpen={Boolean(pendingNudgeApp)}
        onOpenChange={(open) => {
          if (!open) setPendingNudgeApp(null);
        }}
        title="Log faculty follow-up reminder?"
        consequence={
          pendingNudgeApp
            ? `This records that ${pendingNudgeApp.facultyName} was updated about ${pendingNudgeApp.studentName} (${pendingNudgeApp.studentIubId}) waiting ${pendingNudgeApp.waitingDays} days, and adds a reminder copy to the Demo Mail Inspector.`
            : ""
        }
        confirmLabel="Mark faculty updated"
        intent="primary"
        onConfirm={handleConfirmNudge}
      />

      {/* Proxy-posting overview modal */}
      <AppModal
        isOpen={proxyHintOpen}
        onOpenChange={setProxyHintOpen}
        title="Post for a faculty member"
        subtitle="CSE Office proxy-posting workflow"
        size="sm"
      >
        <div className="space-y-4 text-sm text-[var(--ink-secondary)]">
          <p>
            Staff proxy-posting lets the CSE Office select any faculty member (including pre-invited faculty), record the intake channel (Email or In person), preview the student card live, and email the faculty a copy upon publication.
          </p>
          <p className="text-xs text-[var(--ink-muted)]">
            AI PDF circular auto-import remains restricted strictly to Faculty accounts.
          </p>
          <div className="flex justify-end">
            <AppButton variant="primary" onPress={() => setProxyHintOpen(false)}>
              Got it
            </AppButton>
          </div>
        </div>
      </AppModal>
    </div>
  );
}
