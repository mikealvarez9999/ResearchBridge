"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Lightbulb,
  MessageSquare,
  XCircle,
} from "lucide-react";
import { EmptyStateCard } from "@/components/patterns/EmptyStateCard";
import { StatusTabs } from "@/components/patterns/StatusTabs";
import { AppButton } from "@/components/ui/AppButton";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { notifyToast } from "@/components/ui/ToastRegion";
import { DEMO_ROLE_USER_IDS } from "@/lib/data/seed-fixtures";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { mapUserError } from "@/lib/errors/user-messages";
import { formatShortDate } from "@/lib/format";
import {
  buildFacultyProposalRows,
  mapProposalStatusToBadge,
  matchesProposalTab,
  type ProposalTab,
} from "@/lib/proposals/faculty-view";
import type { IdeaProposal } from "@/lib/types/domain";
import { validateSafeHttpsUrl } from "@/lib/validators/url";

const TAB_LABELS: Array<{ id: ProposalTab; label: string }> = [
  { id: "pending", label: "Needs review" },
  { id: "offered", label: "Meeting offered" },
  { id: "meeting", label: "Ready to decide" },
  { id: "accepted", label: "Accepted" },
  { id: "declined", label: "Declined" },
  { id: "all", label: "All" },
];

const SCHEDULABLE_STATUSES = new Set<IdeaProposal["status"]>([
  "sent",
  "viewed",
  "appointment_offered",
  "reschedule_requested",
]);

/**
 * F6 Faculty Proposals: strictly scoped to proposals addressed to this faculty
 * member, with status tabs, availability preview, Schedule CTA, and post-meeting decisions.
 */
export function FacultyProposalsClient() {
  const { snapshot, repository } = useDemoStore();
  const facultyId = DEMO_ROLE_USER_IDS.faculty;
  const [tab, setTab] = useState<ProposalTab>("pending");
  const [acceptTarget, setAcceptTarget] = useState<IdeaProposal | null>(null);
  const [declineTarget, setDeclineTarget] = useState<IdeaProposal | null>(null);

  const proposals = useMemo(
    () => buildFacultyProposalRows(snapshot, facultyId),
    [snapshot, facultyId]
  );

  const tabs = TAB_LABELS.map((t) => ({
    ...t,
    count: proposals.filter((p) => matchesProposalTab(p.status, t.id)).length,
  }));

  const visible = proposals.filter((p) => matchesProposalTab(p.status, tab));

  async function handleAccept(proposal: IdeaProposal) {
    try {
      await repository.acceptProposal(proposal.id, facultyId);
      notifyToast("Proposal accepted", {
        description: `A research channel is now open with ${proposal.studentName}.`,
        variant: "success",
      });
    } catch (err) {
      const mapped = mapUserError(err);
      notifyToast(mapped.title, { description: mapped.action, variant: "danger" });
      throw err;
    }
  }

  async function handleDecline(proposal: IdeaProposal, reason?: string) {
    try {
      await repository.declineProposal(proposal.id, facultyId, reason);
      notifyToast("Proposal declined", {
        description: `${proposal.studentName} has been notified.`,
        variant: "default",
      });
    } catch (err) {
      const mapped = mapUserError(err);
      notifyToast(mapped.title, { description: mapped.action, variant: "danger" });
      throw err;
    }
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <h1 className="font-heading text-[length:var(--text-page-title)] font-semibold leading-tight text-[var(--ink-primary)]">
          Student proposals
        </h1>
        <p className="max-w-[66ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
          Private research ideas sent directly to you. Schedule a short meeting to discuss feasibility before accepting.
        </p>
      </header>

      <StatusTabs
        idPrefix="proposals"
        ariaLabel="Filter proposals by status"
        tabs={tabs}
        active={tab}
        onChange={setTab}
      />
      <p className="sr-only" aria-live="polite">
        Showing {visible.length} proposals in the {tab} view.
      </p>

      <div
        id="proposals-tabpanel"
        role="tabpanel"
        aria-labelledby={`proposals-tab-${tab}`}
      >
        {proposals.length === 0 ? (
          <EmptyStateCard
            icon={<Lightbulb className="size-5" strokeWidth={1.75} />}
            title="No proposals addressed to you yet"
            description="When students send a private idea proposal to you, it will appear here."
          />
        ) : visible.length === 0 ? (
          <EmptyStateCard
            icon={<Lightbulb className="size-5" strokeWidth={1.75} />}
            title="No proposals in this view"
            description="Switch to another status tab to review other proposals."
          />
        ) : (
          <ul className="space-y-4">
            {visible.map((proposal) => {
              const safeUrl = proposal.supportingUrl
                ? validateSafeHttpsUrl(proposal.supportingUrl)
                : null;
              const canSchedule = SCHEDULABLE_STATUSES.has(proposal.status);
              const canAccept =
                proposal.status === "appointment_confirmed" ||
                proposal.status === "meeting_held";
              const isClosed =
                proposal.status === "accepted" || proposal.status === "declined";

              return (
                <li
                  key={proposal.id}
                  className="rb-card space-y-4 p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="font-heading text-lg font-semibold text-[var(--ink-primary)]">
                          {proposal.title}
                        </h2>
                        <StatusBadge
                          status={mapProposalStatusToBadge(proposal.status)}
                          size="sm"
                        />
                      </div>
                      <p className="font-mono-id text-xs text-[var(--ink-secondary)]">
                        {proposal.studentName} · IUB ID {proposal.studentIubId}
                        {proposal.teammateIubIds.length > 0
                          ? ` · Teammates: ${proposal.teammateIubIds.join(", ")}`
                          : ""}
                        {` · Updated ${formatShortDate(proposal.updatedAt)}`}
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-3 md:grid-cols-3">
                    <div className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                        Problem
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-[var(--ink-primary)]">
                        {proposal.problem}
                      </p>
                    </div>
                    <div className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                        Approach
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-[var(--ink-primary)]">
                        {proposal.approach}
                      </p>
                    </div>
                    <div className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                        Expected outcome
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-[var(--ink-primary)]">
                        {proposal.expectedOutcome}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--ink-secondary)]">
                    <p>
                      <span className="font-semibold text-[var(--ink-primary)]">
                        Student availability:
                      </span>{" "}
                      {proposal.availabilitySummary}
                    </p>
                    {safeUrl && safeUrl.ok ? (
                      <a
                        href={safeUrl.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] md:min-h-[36px] items-center gap-1.5 font-medium text-[var(--accent-primary)] hover:underline"
                      >
                        Supporting link
                        <ExternalLink className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </a>
                    ) : null}
                  </div>

                  {proposal.appointment ? (
                    <div className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-xs text-[var(--ink-secondary)]">
                      <span className="font-semibold text-[var(--ink-primary)]">
                        Meeting slot:
                      </span>{" "}
                      {proposal.appointment.proposedDate} at{" "}
                      {proposal.appointment.proposedTime} ({proposal.appointment.durationMinutes} min,{" "}
                      {proposal.appointment.meetingType === "online" ? "Online" : "In person"}:{" "}
                      {proposal.appointment.locationOrUrl})
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-default)] pt-3">
                    <div className="flex flex-wrap items-center gap-3">
                      {canSchedule ? (
                        <Link
                          href={`/faculty/proposals/${proposal.id}/schedule`}
                          className="inline-flex min-h-[44px] md:min-h-[38px] items-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-medium text-[var(--accent-primary-fg)] hover:opacity-95"
                        >
                          <CalendarClock className="size-4" strokeWidth={1.75} aria-hidden="true" />
                          {proposal.status === "appointment_offered"
                            ? "Update meeting slot"
                            : "Schedule meeting"}
                        </Link>
                      ) : null}

                      {canAccept ? (
                        <>
                          <AppButton
                            variant="primary"
                            onPress={() => setAcceptTarget(proposal)}
                            leftIcon={<CheckCircle2 className="size-4" strokeWidth={1.75} />}
                          >
                            Accept &amp; open channel
                          </AppButton>
                          <Link
                            href={`/faculty/proposals/${proposal.id}/schedule`}
                            className="inline-flex min-h-[44px] md:min-h-[38px] items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-default)] px-3.5 text-sm font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                          >
                            Review &amp; checklist
                          </Link>
                        </>
                      ) : null}

                      {proposal.status === "accepted" ? (
                        <Link
                          href="/faculty#faculty-students"
                          className="inline-flex min-h-[44px] md:min-h-[38px] items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--accent-soft)] px-4 text-sm font-semibold text-[var(--accent-soft-fg)] hover:opacity-90"
                        >
                          <MessageSquare className="size-4" strokeWidth={1.75} aria-hidden="true" />
                          View active research channel
                        </Link>
                      ) : null}
                    </div>

                    {!isClosed ? (
                      <AppButton
                        variant="danger-soft"
                        onPress={() => setDeclineTarget(proposal)}
                        leftIcon={<XCircle className="size-4" strokeWidth={1.75} />}
                      >
                        Decline
                      </AppButton>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <ConfirmActionDialog
        isOpen={Boolean(acceptTarget)}
        onOpenChange={(open) => {
          if (!open) setAcceptTarget(null);
        }}
        title={acceptTarget ? `Accept "${acceptTarget.title}"?` : "Accept proposal?"}
        consequence={
          acceptTarget
            ? `This will accept ${acceptTarget.studentName}'s proposal, open a research channel, and notify the student.`
            : ""
        }
        confirmLabel="Accept & open channel"
        intent="primary"
        onConfirm={async () => {
          if (!acceptTarget) return;
          await handleAccept(acceptTarget);
          setAcceptTarget(null);
        }}
      />

      <ConfirmActionDialog
        isOpen={Boolean(declineTarget)}
        onOpenChange={(open) => {
          if (!open) setDeclineTarget(null);
        }}
        title={declineTarget ? `Decline "${declineTarget.title}"?` : "Decline proposal?"}
        consequence="The student will be notified politely and can send a revised proposal to another supervisor."
        confirmLabel="Decline proposal"
        intent="danger"
        reasonOptional
        reasonLabel="Optional note for the student"
        reasonPlaceholder="For example: Outside my current supervision capacity this semester."
        onConfirm={async (reason) => {
          if (!declineTarget) return;
          await handleDecline(declineTarget, reason);
          setDeclineTarget(null);
        }}
      />
    </div>
  );
}
