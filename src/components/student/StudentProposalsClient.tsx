"use client";

import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Lightbulb,
  MapPin,
  MessageSquare,
  Plus,
  RefreshCw,
  Users,
} from "lucide-react";
import { EmptyStateCard } from "@/components/patterns/EmptyStateCard";
import { StatusTimeline } from "@/components/patterns/StatusTimeline";
import { AppButton } from "@/components/ui/AppButton";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import { StatusBadge, type CanonicalStatus } from "@/components/ui/StatusBadge";
import { notifyToast } from "@/components/ui/ToastRegion";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { mapUserError } from "@/lib/errors/user-messages";
import {
  formatShortDate,
  formatTime24To12,
  formatTimestamp,
} from "@/lib/format";
import { buildProposalTimelineSteps } from "@/lib/proposals/timeline";
import type { IdeaProposal } from "@/lib/types/domain";
import { cn } from "@/lib/utils";
import { validateSafeHttpsUrl } from "@/lib/validators/url";

type ProposalFilterTab = "all" | "active" | "meetings" | "accepted" | "declined";

const FILTER_TABS: { id: ProposalFilterTab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "active", label: "Awaiting reply" },
  { id: "meetings", label: "Meetings" },
  { id: "accepted", label: "Accepted" },
  { id: "declined", label: "Declined" },
];

function mapProposalStatusToBadge(
  status: IdeaProposal["status"]
): { status: CanonicalStatus; labelOverride?: string } {
  if (status === "appointment_confirmed") {
    return { status: "confirmed", labelOverride: "Meeting confirmed" };
  }
  return { status };
}

function matchesTab(proposal: IdeaProposal, tab: ProposalFilterTab): boolean {
  if (tab === "all") return true;
  if (tab === "active") {
    return proposal.status === "sent" || proposal.status === "viewed";
  }
  if (tab === "meetings") {
    return (
      proposal.status === "appointment_offered" ||
      proposal.status === "appointment_confirmed" ||
      proposal.status === "reschedule_requested" ||
      proposal.status === "meeting_held"
    );
  }
  return proposal.status === tab;
}

export function StudentProposalsClient() {
  const { snapshot, repository, resolveRoleUserId } = useDemoStore();
  const studentId = resolveRoleUserId("student");

  const [activeTab, setActiveTab] = useState<ProposalFilterTab>("all");
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<IdeaProposal | null>(
    null
  );
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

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

  const studentProposals = useMemo(
    () =>
      snapshot.proposals
        .filter((p) => p.studentId === studentId)
        .sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        ),
    [snapshot.proposals, studentId]
  );

  const filteredProposals = useMemo(
    () => studentProposals.filter((p) => matchesTab(p, activeTab)),
    [studentProposals, activeTab]
  );

  async function handleConfirmMeeting(proposal: IdeaProposal) {
    setConfirmingId(proposal.id);
    try {
      await repository.confirmProposalAppointment(proposal.id);
      notifyToast("Meeting slot confirmed", {
        description: `${proposal.facultyName} will see your confirmed attendance for ${formatShortDate(proposal.appointment?.proposedDate ?? "")}.`,
        variant: "success",
      });
    } catch (error) {
      const mapped = mapUserError(error);
      notifyToast(mapped.title, {
        description: mapped.action,
        variant: "danger",
      });
    } finally {
      setConfirmingId(null);
    }
  }

  async function handleRequestReschedule(reason?: string) {
    if (!rescheduleTarget || !reason) return;
    await repository.requestProposalReschedule(
      rescheduleTarget.id,
      studentId,
      reason
    );
    notifyToast("Reschedule request sent", {
      description: `${rescheduleTarget.facultyName} received your availability note.`,
      variant: "accent",
    });
  }

  return (
    <div className="space-y-6">
      <header className="rb-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-heading text-2xl font-semibold text-[var(--ink-primary)]">
              My idea proposals
            </h1>
            <p className="text-sm text-[var(--ink-secondary)]">
              Track private supervision pitches, confirm 20-minute meeting slots, or clone a declined idea to another faculty member.
            </p>
          </div>
          <Link
            href="/student/proposals/new"
            className="inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-medium text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
          >
            <Plus className="size-4" strokeWidth={1.75} aria-hidden="true" />
            Propose an idea
          </Link>
        </div>

        {/* Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter proposals by status"
          className="mt-4 flex flex-wrap gap-2 border-t border-[var(--border-default)] pt-4"
        >
          {FILTER_TABS.map((tab, index) => {
            const count = studentProposals.filter((p) =>
              matchesTab(p, tab.id)
            ).length;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(node) => {
                  tabRefs.current[index] = node;
                }}
                id={`proposals-tab-${tab.id}`}
                role="tab"
                type="button"
                tabIndex={isActive ? 0 : -1}
                aria-selected={isActive}
                aria-controls="proposals-tabpanel"
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
                className={cn(
                  "inline-flex min-h-[44px] md:min-h-[36px] items-center gap-2 rounded-[var(--radius-pill)] border px-3.5 text-xs font-semibold transition-colors",
                  isActive
                    ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]"
                    : "border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
                )}
              >
                <span>{tab.label}</span>
                <span className="font-mono-id rounded-full bg-[var(--surface-subtle)] px-1.5 py-0.5 text-[11px] text-[var(--ink-primary)]">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </header>

      <div
        id="proposals-tabpanel"
        role="tabpanel"
        aria-labelledby={`proposals-tab-${activeTab}`}
      >
        {filteredProposals.length === 0 ? (
          activeTab === "all" && studentProposals.length === 0 ? (
            <EmptyStateCard
              icon={<Lightbulb className="size-5" strokeWidth={1.75} />}
              title="No idea proposals sent yet"
              description="Have an original Thesis or Senior Project topic? Pitch it privately to one open CSE faculty supervisor."
              actionLabel="Propose an idea"
              actionHref="/student/proposals/new"
            />
          ) : (
            <div className="rb-card p-6 text-center text-sm text-[var(--ink-secondary)]">
              No proposals in this filter right now. Switch tabs above to view other proposals.
            </div>
          )
        ) : (
        <div className="space-y-5">
          {filteredProposals.map((proposal) => {
            const badgeProps = mapProposalStatusToBadge(proposal.status);
            const timelineSteps = buildProposalTimelineSteps(proposal);
            const safeUrl = proposal.supportingUrl
              ? validateSafeHttpsUrl(proposal.supportingUrl)
              : null;
            const appt = proposal.appointment;
            const canConfirmMeeting =
              proposal.status === "appointment_offered" && Boolean(appt);
            const canAskAnotherTime =
              (proposal.status === "appointment_offered" ||
                proposal.status === "appointment_confirmed") &&
              Boolean(appt);

            return (
              <article
                key={proposal.id}
                aria-labelledby={`proposal-title-${proposal.id}`}
                className="rb-card p-5 sm:p-6 space-y-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-default)] pb-4">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        status={badgeProps.status}
                        labelOverride={badgeProps.labelOverride}
                      />
                      <span className="font-mono-id text-xs text-[var(--ink-muted)]">
                        Target: {proposal.facultyName}
                      </span>
                      <span className="text-xs text-[var(--ink-muted)]">
                        Updated {formatTimestamp(proposal.updatedAt)}
                      </span>
                    </div>
                    <h2
                      id={`proposal-title-${proposal.id}`}
                      className="font-heading text-xl font-semibold text-[var(--ink-primary)]"
                    >
                      {proposal.title}
                    </h2>
                  </div>

                  {/* Primary status CTAs */}
                  <div className="flex flex-wrap items-center gap-3">
                    {canConfirmMeeting ? (
                      <AppButton
                        variant="primary"
                        isLoading={confirmingId === proposal.id}
                        loadingLabel="Confirming..."
                        onPress={() => handleConfirmMeeting(proposal)}
                        leftIcon={
                          <CheckCircle2 className="size-4" strokeWidth={1.75} />
                        }
                      >
                        Confirm meeting
                      </AppButton>
                    ) : null}

                    {canAskAnotherTime ? (
                      <AppButton
                        variant="outline"
                        onPress={() => setRescheduleTarget(proposal)}
                        leftIcon={
                          <CalendarClock className="size-4" strokeWidth={1.75} />
                        }
                      >
                        Ask for another time
                      </AppButton>
                    ) : null}

                    {proposal.status === "accepted" ? (
                      <Link
                        href={
                          proposal.channelId
                            ? `/channels/${proposal.channelId}`
                            : "/student/channels"
                        }
                        className="inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-medium text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
                      >
                        <MessageSquare
                          className="size-4"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        Open communication channel
                      </Link>
                    ) : null}

                    {proposal.status === "declined" ? (
                      <Link
                        href={`/student/proposals/new?cloneFrom=${proposal.id}`}
                        className="inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-medium text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
                      >
                        <RefreshCw
                          className="size-4"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        Send to another faculty member
                        <ArrowRight
                          className="size-4"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </Link>
                    ) : null}
                  </div>
                </div>

                {/* Proposal Content & Timeline */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.35fr_1fr]">
                  <div className="space-y-4">
                    {appt ? (
                      <div className="rounded-[var(--radius-control)] border border-[var(--status-info-border)] bg-[var(--status-info-bg)] p-4 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--status-info-fg)]">
                            <Calendar
                              className="size-4"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                            Supervision meeting details
                          </span>
                          <span className="font-mono-id text-xs font-semibold text-[var(--status-info-fg)]">
                            {formatShortDate(appt.proposedDate)} at{" "}
                            {formatTime24To12(appt.proposedTime)} (
                            {appt.durationMinutes} min)
                          </span>
                        </div>
                        <p className="flex items-center gap-1.5 text-xs text-[var(--ink-primary)]">
                          <MapPin
                            className="size-3.5 shrink-0"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          {appt.meetingType === "in_person"
                            ? "In person: "
                            : "Online: "}
                          {appt.locationOrUrl}
                        </p>
                        {appt.note ? (
                          <p className="text-xs text-[var(--ink-secondary)]">
                            Note: {appt.note}
                          </p>
                        ) : null}
                      </div>
                    ) : null}

                    {proposal.facultyMessage ? (
                      <div className="rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-3.5 text-sm text-[var(--ink-secondary)]">
                        <p className="text-xs font-semibold text-[var(--ink-primary)]">
                          Message from {proposal.facultyName}
                        </p>
                        <p className="mt-1">{proposal.facultyMessage}</p>
                      </div>
                    ) : null}

                    <dl className="space-y-2.5 text-sm">
                      <div>
                        <dt className="text-xs font-medium text-[var(--ink-muted)]">
                          Problem
                        </dt>
                        <dd className="mt-0.5 text-[var(--ink-secondary)]">
                          {proposal.problem}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium text-[var(--ink-muted)]">
                          Approach
                        </dt>
                        <dd className="mt-0.5 text-[var(--ink-secondary)]">
                          {proposal.approach}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium text-[var(--ink-muted)]">
                          Expected outcome
                        </dt>
                        <dd className="mt-0.5 text-[var(--ink-secondary)]">
                          {proposal.expectedOutcome}
                        </dd>
                      </div>
                    </dl>

                    <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-[var(--ink-muted)]">
                      <span>Availability: {proposal.availabilitySummary}</span>
                      {proposal.teammateIubIds.length > 0 ? (
                        <span className="inline-flex items-center gap-1 font-mono-id">
                          <Users
                            className="size-3.5"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          Teammates: {proposal.teammateIubIds.join(", ")}
                        </span>
                      ) : null}
                      {safeUrl && safeUrl.ok ? (
                        <a
                          href={safeUrl.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] md:min-h-[32px] items-center gap-1 font-medium text-[var(--accent-primary)] hover:underline"
                        >
                          Supporting link ({safeUrl.host})
                          <ExternalLink
                            className="size-3.5"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </a>
                      ) : null}
                    </div>
                  </div>

                  <div className="rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4">
                    <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                      Proposal progress
                    </h3>
                    <StatusTimeline
                      steps={timelineSteps}
                      ariaLabel={`Progress timeline for ${proposal.title}`}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        )}
      </div>

      <ConfirmActionDialog
        isOpen={Boolean(rescheduleTarget)}
        onOpenChange={(open) => {
          if (!open) setRescheduleTarget(null);
        }}
        title="Ask for another meeting time"
        consequence={
          rescheduleTarget
            ? `Let ${rescheduleTarget.facultyName} know why the offered slot conflicts and share two or three times that work for you.`
            : ""
        }
        confirmLabel="Send reschedule note"
        intent="primary"
        requireReason
        reasonLabel="Your conflict & preferred meeting windows"
        reasonPlaceholder="e.g., I have a CSE 317 lab on Monday afternoon. I am free Tuesday 11 AM - 1 PM or Thursday morning."
        onConfirm={handleRequestReschedule}
      />
    </div>
  );
}
