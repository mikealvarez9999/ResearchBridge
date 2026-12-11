"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  MapPin,
  MessageSquare,
  Video,
  XCircle,
} from "lucide-react";
import { Input, Label, TextArea } from "@heroui/react";
import { EmptyStateCard } from "@/components/patterns/EmptyStateCard";
import {
  ReviewChecklistPanel,
  type ReviewChecklistItem,
} from "@/components/patterns/ReviewChecklistPanel";
import { AppButton } from "@/components/ui/AppButton";
import { useOverlayState } from "@/components/ui/AppModal";
import { AppSelect } from "@/components/ui/AppSelect";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { notifyToast } from "@/components/ui/ToastRegion";
import { DEMO_ROLE_USER_IDS } from "@/lib/data/seed-fixtures";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { mapUserError } from "@/lib/errors/user-messages";
import {
  extractFreeDaysFromAvailability,
  mapProposalStatusToBadge,
} from "@/lib/proposals/faculty-view";
import type { IdeaProposal } from "@/lib/types/domain";
import { cn } from "@/lib/utils";
import { validateSafeHttpsUrl } from "@/lib/validators/url";

const PROPOSAL_REVIEW_ITEMS: ReviewChecklistItem[] = [
  {
    id: "scope",
    label: "Problem and approach reviewed",
    description: "Checked feasibility for a single-semester or thesis scope.",
  },
  {
    id: "availability",
    label: "Student free days matched",
    description: "Picked a slot that overlaps with the student's listed days.",
  },
  {
    id: "venue",
    label: "Room or HTTPS meeting link verified",
    description: "Confirmed room number or valid https:// meeting URL.",
  },
];

const DURATION_OPTIONS = [
  { id: "15", label: "15 minutes" },
  { id: "30", label: "30 minutes" },
  { id: "45", label: "45 minutes" },
  { id: "60", label: "60 minutes" },
];

const SCHEDULABLE_STATUSES = new Set<IdeaProposal["status"]>([
  "sent",
  "viewed",
  "appointment_offered",
  "reschedule_requested",
]);

export interface FacultyProposalScheduleClientProps {
  propId: string;
}

/**
 * F7 Schedule Appointment: highlights student's free days, lets faculty offer
 * a date/time/duration/in-person-or-online slot, and provides post-meeting
 * Accept & open channel / Decline actions.
 */
export function FacultyProposalScheduleClient({
  propId,
}: FacultyProposalScheduleClientProps) {
  const { snapshot, repository } = useDemoStore();
  const facultyId = DEMO_ROLE_USER_IDS.faculty;

  const proposal = snapshot.proposals.find(
    (p) => p.id === propId && p.facultyId === facultyId
  );

  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [date, setDate] = useState(proposal?.appointment?.proposedDate ?? "2026-12-20");
  const [time, setTime] = useState(proposal?.appointment?.proposedTime ?? "11:00");
  const [duration, setDuration] = useState(
    String(proposal?.appointment?.durationMinutes ?? 30)
  );
  const [meetingType, setMeetingType] = useState<"in_person" | "online">(
    proposal?.appointment?.meetingType ?? "in_person"
  );
  const [locationOrUrl, setLocationOrUrl] = useState(
    proposal?.appointment?.locationOrUrl ?? "BC 5014"
  );
  const [message, setMessage] = useState(proposal?.appointment?.note ?? "");
  const [locationError, setLocationError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const acceptDialog = useOverlayState();
  const declineDialog = useOverlayState();

  const freeDays = useMemo(
    () =>
      proposal
        ? extractFreeDaysFromAvailability(proposal.availabilitySummary)
        : [],
    [proposal]
  );

  if (!proposal) {
    return (
      <EmptyStateCard
        icon={<AlertTriangle className="size-5" strokeWidth={1.75} />}
        title="Proposal not found"
        description="This proposal does not exist or is addressed to another supervisor."
        actionLabel="Back to proposals"
        actionHref="/faculty/proposals"
      />
    );
  }

  const canSchedule = SCHEDULABLE_STATUSES.has(proposal.status);
  const canAccept =
    proposal.status === "appointment_confirmed" ||
    proposal.status === "meeting_held";
  const isClosed =
    proposal.status === "accepted" || proposal.status === "declined";

  function validateLocation(value: string, type: "in_person" | "online"): string | null {
    const trimmed = value.trim();
    if (type === "online") {
      const checked = validateSafeHttpsUrl(trimmed);
      return checked.ok ? null : checked.message;
    }
    return trimmed ? null : "Enter a room or campus location, for example BC 5014.";
  }

  async function handleScheduleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!proposal) return;
    const errMsg = validateLocation(locationOrUrl, meetingType);
    if (errMsg) {
      setLocationError(errMsg);
      return;
    }
    setIsSaving(true);
    setLocationError(null);
    try {
      await repository.scheduleProposalMeeting(proposal.id, facultyId, {
        date,
        time,
        durationMinutes: Number(duration),
        meetingType,
        locationOrUrl: locationOrUrl.trim(),
        message: message.trim() || undefined,
      });
      notifyToast("Meeting slot sent", {
        description: `${proposal.studentName} has been notified to confirm ${date} at ${time}.`,
        variant: "success",
      });
    } catch (err) {
      const mapped = mapUserError(err);
      notifyToast(mapped.title, { description: mapped.action, variant: "danger" });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleAccept() {
    if (!proposal) return;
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

  async function handleDecline(reason?: string) {
    if (!proposal) return;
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
      <div>
        <Link
          href="/faculty/proposals"
          className="inline-flex min-h-[44px] md:min-h-[36px] items-center gap-1.5 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--accent-primary)]"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          Back to proposals
        </Link>
      </div>

      <header className="rb-card space-y-2 p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-heading text-[length:var(--text-page-title)] font-semibold leading-tight text-[var(--ink-primary)]">
            {proposal.title}
          </h1>
          <StatusBadge
            status={mapProposalStatusToBadge(proposal.status)}
            size="md"
          />
        </div>
        <p className="font-mono-id text-xs text-[var(--ink-secondary)]">
          Proposed by {proposal.studentName} · IUB ID {proposal.studentIubId}
          {proposal.teammateIubIds.length > 0
            ? ` · Teammates: ${proposal.teammateIubIds.join(", ")}`
            : ""}
        </p>
        <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
          {proposal.problem}
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          {/* Highlighted student free days */}
          <section
            aria-label="Student free days"
            className="rb-card space-y-3 p-5"
          >
            <h2 className="font-heading text-base font-semibold text-[var(--ink-primary)]">
              Student&apos;s free days
            </h2>
            <div className="grid grid-cols-5 gap-2" role="list" aria-label="IUB teaching days">
              {freeDays.map((day) => (
                <div
                  key={day.code}
                  role="listitem"
                  aria-label={`${day.full}: ${day.isFree ? "student is free" : "not listed"}`}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1 rounded-[var(--radius-sm)] border px-2 py-2.5 text-center text-xs",
                    day.isFree
                      ? "border-[var(--status-success-border)] bg-[var(--status-success-bg)] font-semibold text-[var(--status-success-fg)]"
                      : "border-[var(--border-default)] bg-[var(--surface-subtle)] text-[var(--ink-muted)]"
                  )}
                >
                  <span className="flex items-center gap-1">
                    {day.isFree ? (
                      <CheckCircle2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    ) : null}
                    {day.code}
                  </span>
                  <span className="text-[11px]">
                    {day.isFree ? "Free" : "Unlisted"}
                  </span>
                </div>
              ))}
            </div>
            <p className="text-xs text-[var(--ink-secondary)]">
              <span className="font-semibold text-[var(--ink-primary)]">
                Student note:
              </span>{" "}
              {proposal.availabilitySummary}
            </p>
          </section>

          {/* Scheduling Form */}
          <section
            aria-label="Schedule meeting slot"
            className="rb-card p-5"
          >
            <h2 className="font-heading text-lg font-semibold text-[var(--ink-primary)]">
              {proposal.appointment ? "Meeting slot details" : "Offer a meeting slot"}
            </h2>

            {!canSchedule ? (
              <div className="mt-3 space-y-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4 text-sm text-[var(--ink-secondary)]">
                {proposal.appointment ? (
                  <p>
                    <span className="font-semibold text-[var(--ink-primary)]">
                      Scheduled:
                    </span>{" "}
                    {proposal.appointment.proposedDate} at{" "}
                    {proposal.appointment.proposedTime} ({proposal.appointment.durationMinutes} min,{" "}
                    {proposal.appointment.meetingType === "online" ? "Online" : "In person"}:{" "}
                    {proposal.appointment.locationOrUrl})
                  </p>
                ) : (
                  <p>This proposal is in a decided state.</p>
                )}
              </div>
            ) : (
              <form onSubmit={handleScheduleSubmit} className="mt-4 space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="meeting-date" isRequired>
                      Date
                    </Label>
                    <Input
                      id="meeting-date"
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      required
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="meeting-time" isRequired>
                      Start time
                    </Label>
                    <Input
                      id="meeting-time"
                      type="time"
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      required
                    />
                  </div>
                  <AppSelect
                    label="Duration"
                    options={DURATION_OPTIONS}
                    value={duration}
                    onChange={setDuration}
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="block text-sm font-medium text-[var(--ink-primary)]">
                    Meeting format
                  </span>
                  <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Meeting format">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={meetingType === "in_person"}
                      onClick={() => {
                        setMeetingType("in_person");
                        setLocationError(null);
                        if (locationOrUrl.startsWith("http")) setLocationOrUrl("BC 5014");
                      }}
                      className={cn(
                        "flex min-h-[44px] items-center justify-center gap-2 rounded-[var(--radius-control)] border px-3 text-sm font-medium transition-colors",
                        meetingType === "in_person"
                          ? "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]"
                          : "border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
                      )}
                    >
                      <MapPin className="size-4" strokeWidth={1.75} aria-hidden="true" />
                      In person
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={meetingType === "online"}
                      onClick={() => {
                        setMeetingType("online");
                        setLocationError(null);
                        if (!locationOrUrl.startsWith("http")) {
                          setLocationOrUrl("https://meet.google.com/");
                        }
                      }}
                      className={cn(
                        "flex min-h-[44px] items-center justify-center gap-2 rounded-[var(--radius-control)] border px-3 text-sm font-medium transition-colors",
                        meetingType === "online"
                          ? "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]"
                          : "border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
                      )}
                    >
                      <Video className="size-4" strokeWidth={1.75} aria-hidden="true" />
                      Online
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label
                    htmlFor="meeting-location"
                    isRequired
                    isInvalid={Boolean(locationError)}
                  >
                    {meetingType === "online" ? "Meeting link (https://)" : "Room or office"}
                  </Label>
                  <Input
                    id="meeting-location"
                    value={locationOrUrl}
                    onChange={(e) => {
                      setLocationOrUrl(e.target.value);
                      if (locationError) setLocationError(null);
                    }}
                    onBlur={() =>
                      setLocationError(validateLocation(locationOrUrl, meetingType))
                    }
                    placeholder={
                      meetingType === "online"
                        ? "https://meet.google.com/abc-defg-hij"
                        : "BC 5014"
                    }
                    aria-describedby={locationError ? "meeting-location-error" : undefined}
                  />
                  {locationError ? (
                    <p
                      id="meeting-location-error"
                      role="alert"
                      className="text-xs font-medium text-[var(--status-danger-fg)]"
                    >
                      {locationError}
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="meeting-message">Message to student (optional)</Label>
                  <TextArea
                    id="meeting-message"
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Share anything the student should bring or prepare for the meeting."
                    className="w-full"
                  />
                </div>

                <AppButton
                  type="submit"
                  variant="primary"
                  isLoading={isSaving}
                  loadingLabel="Sending..."
                  leftIcon={<CalendarClock className="size-4" strokeWidth={1.75} />}
                >
                  Send meeting slot
                </AppButton>
              </form>
            )}
          </section>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-6 lg:self-start">
          <ReviewChecklistPanel
            items={PROPOSAL_REVIEW_ITEMS}
            checkedIds={checkedIds}
            onToggle={(id) =>
              setCheckedIds((prev) =>
                prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
              )
            }
          />

          <section
            aria-label="Post-meeting decision"
            className="rb-card space-y-4 p-5"
          >
            <h2 className="font-heading text-base font-semibold text-[var(--ink-primary)]">
              Post-meeting decision
            </h2>

            {proposal.status === "accepted" ? (
              <Link
                href="/faculty#faculty-students"
                className="inline-flex min-h-[44px] md:min-h-[38px] w-full items-center justify-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--accent-soft)] px-4 text-sm font-semibold text-[var(--accent-soft-fg)] hover:opacity-90"
              >
                <MessageSquare className="size-4" strokeWidth={1.75} aria-hidden="true" />
                View active research channel
              </Link>
            ) : isClosed ? (
              <p className="text-sm text-[var(--ink-secondary)]">
                This proposal has been declined.
              </p>
            ) : (
              <div className="space-y-4">
                {canAccept ? (
                  <AppButton
                    variant="primary"
                    onPress={acceptDialog.open}
                    leftIcon={<CheckCircle2 className="size-4" strokeWidth={1.75} />}
                    className="w-full justify-center"
                  >
                    Accept &amp; open channel
                  </AppButton>
                ) : (
                  <p className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-3 text-xs leading-relaxed text-[var(--ink-secondary)]">
                    Offer a meeting slot and wait for the student to confirm before accepting and opening a research channel.
                  </p>
                )}

                <div className="border-t border-[var(--border-default)] pt-4">
                  <AppButton
                    variant="danger-soft"
                    onPress={declineDialog.open}
                    leftIcon={<XCircle className="size-4" strokeWidth={1.75} />}
                    className="w-full justify-center"
                  >
                    Decline
                  </AppButton>
                </div>
              </div>
            )}
          </section>
        </aside>
      </div>

      <ConfirmActionDialog
        isOpen={acceptDialog.isOpen}
        onOpenChange={acceptDialog.setOpen}
        title={`Accept "${proposal.title}"?`}
        consequence={`This will accept ${proposal.studentName}'s proposal, open a research channel (Accepted Proposal), and notify the student.`}
        confirmLabel="Accept & open channel"
        intent="primary"
        onConfirm={handleAccept}
      />

      <ConfirmActionDialog
        isOpen={declineDialog.isOpen}
        onOpenChange={declineDialog.setOpen}
        title={`Decline "${proposal.title}"?`}
        consequence="The student will be notified politely and can send a revised proposal to another supervisor."
        confirmLabel="Decline proposal"
        intent="danger"
        reasonOptional
        reasonLabel="Optional note for the student"
        reasonPlaceholder="For example: Outside my current supervision capacity this semester."
        onConfirm={handleDecline}
      />
    </div>
  );
}
