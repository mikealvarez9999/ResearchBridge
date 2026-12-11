"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  FilePlus2,
  FileText,
  Lightbulb,
  MessageSquare,
  Pencil,
  ShieldAlert,
  Users,
} from "lucide-react";
import { DashboardSpotlight } from "@/components/patterns/DashboardSpotlight";
import { RoleBannerHeader } from "@/components/patterns/RoleBannerHeader";
import { AppButton } from "@/components/ui/AppButton";
import { AppModal } from "@/components/ui/AppModal";
import { InlineHelpPopover } from "@/components/ui/InlineHelpPopover";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { notifyToast } from "@/components/ui/ToastRegion";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { mapUserError } from "@/lib/errors/user-messages";
import { formatShortDate } from "@/lib/format";
import type { Application, IdeaProposal } from "@/lib/types/domain";
import { cn } from "@/lib/utils";

function AvailabilityToggle({
  label,
  checked,
  isPending = false,
  onToggle,
}: {
  label: string;
  checked: boolean;
  isPending?: boolean;
  onToggle: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={isPending}
      onClick={() => onToggle(!checked)}
      className={cn(
        "inline-flex min-h-[44px] md:min-h-[36px] items-center gap-2.5 rounded-[var(--radius-control)] px-2 text-left text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]",
        isPending && "cursor-wait opacity-75"
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200",
          checked
            ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]"
            : "border-[var(--border-strong)] bg-[var(--surface-subtle)]"
        )}
      >
        <span
          className={cn(
            "inline-block size-4 rounded-full transition-transform duration-200",
            checked
              ? "translate-x-5.5 bg-[var(--accent-primary-fg)]"
              : "translate-x-1 bg-[var(--ink-muted)]"
          )}
        />
      </span>
      <span>{label}</span>
    </button>
  );
}

export function FacultyDashboardClient() {
  const { snapshot, repository, resolveRoleUserId, sessionUser } = useDemoStore();
  const facultyId = resolveRoleUserId("faculty");

  const [selectedApplication, setSelectedApplication] =
    useState<Application | null>(null);
  const [selectedProposal, setSelectedProposal] =
    useState<IdeaProposal | null>(null);
  const [optimisticStudents, setOptimisticStudents] = useState<boolean | null>(
    null
  );
  const [optimisticProposals, setOptimisticProposals] = useState<boolean | null>(
    null
  );
  const [isUpdatingStudents, setIsUpdatingStudents] = useState(false);
  const [isUpdatingProposals, setIsUpdatingProposals] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDesignation, setEditDesignation] = useState("");
  const [editOfficeRoom, setEditOfficeRoom] = useState("");
  const [editEducation, setEditEducation] = useState("");
  const [editResearchAreas, setEditResearchAreas] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const facultyProfile = snapshot.facultyProfiles[facultyId];
  const acceptingStudents =
    optimisticStudents ?? facultyProfile?.acceptingStudents ?? true;
  const acceptingProposals =
    optimisticProposals ?? facultyProfile?.acceptingProposals ?? true;
  const myPostings = snapshot.postings.filter((p) => p.facultyId === facultyId);
  const unreadApplicants = snapshot.applications.filter(
    (a) => a.facultyId === facultyId && a.status === "submitted"
  );
  const incomingProposals = snapshot.proposals.filter(
    (p) => p.facultyId === facultyId && p.status === "sent"
  );
  const myChannels = snapshot.channels.filter((c) => c.facultyId === facultyId);

  const totalActionItems = unreadApplicants.length + incomingProposals.length;

  async function handleToggleAcceptingStudents(nextValue: boolean) {
    setOptimisticStudents(nextValue);
    setIsUpdatingStudents(true);
    try {
      await repository.updateFacultyAvailability(facultyId, {
        acceptingStudents: nextValue,
      });
      notifyToast(
        nextValue
          ? "Now accepting new applicants"
          : "Paused incoming applicant status",
        {
          description:
            "Students and CSE Office staff see your updated availability immediately.",
          variant: "accent",
          undoLabel: "Undo",
          onUndo: () => {
            void handleToggleAcceptingStudents(!nextValue);
          },
        }
      );
    } catch (error) {
      const mapped = mapUserError(error);
      notifyToast(mapped.title, { description: mapped.action, variant: "danger" });
    } finally {
      setOptimisticStudents(null);
      setIsUpdatingStudents(false);
    }
  }

  async function handleToggleAcceptingProposals(nextValue: boolean) {
    setOptimisticProposals(nextValue);
    setIsUpdatingProposals(true);
    try {
      await repository.updateFacultyAvailability(facultyId, {
        acceptingProposals: nextValue,
      });
      notifyToast(
        nextValue
          ? "Open to student idea proposals"
          : "Closed to new student idea proposals",
        {
          description:
            "The Propose an Idea faculty directory reflects this switch immediately.",
          variant: "accent",
          undoLabel: "Undo",
          onUndo: () => {
            void handleToggleAcceptingProposals(!nextValue);
          },
        }
      );
    } catch (error) {
      const mapped = mapUserError(error);
      notifyToast(mapped.title, { description: mapped.action, variant: "danger" });
    } finally {
      setOptimisticProposals(null);
      setIsUpdatingProposals(false);
    }
  }

  function openProfileModal() {
    setEditName(facultyProfile?.name ?? sessionUser?.name ?? "");
    setEditDesignation(facultyProfile?.designation ?? "");
    setEditOfficeRoom(facultyProfile?.officeRoom ?? "");
    setEditEducation(facultyProfile?.education ?? "");
    setEditResearchAreas((facultyProfile?.researchAreas ?? []).join(", "));
    setProfileOpen(true);
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setIsSavingProfile(true);
    try {
      await repository.updateFacultyProfile(facultyId, {
        name: editName.trim(),
        designation: editDesignation.trim(),
        officeRoom: editOfficeRoom.trim(),
        education: editEducation.trim(),
        researchAreas: editResearchAreas
          .split(",")
          .map((a) => a.trim())
          .filter(Boolean),
      });
      setProfileOpen(false);
      notifyToast("Profile updated", {
        description: "Your title, education, and research areas are saved.",
        variant: "success",
      });
    } catch (error) {
      const mapped = mapUserError(error);
      notifyToast(mapped.title, { description: mapped.action, variant: "danger" });
    } finally {
      setIsSavingProfile(false);
    }
  }

  return (
    <div className="space-y-6">
      <RoleBannerHeader
        role="faculty"
        heading={`Welcome back, ${facultyProfile?.name ?? sessionUser?.name ?? "Faculty"}`}
        subtitle="Manage your live availability, triage unread applicants with criteria breakdowns, and coordinate active and ongoing research students."
        metaLine={`${facultyProfile?.designation ?? "CSE Faculty"} · Room ${facultyProfile?.officeRoom ?? "CSE Wing"}${facultyProfile?.education ? ` · ${facultyProfile.education}` : ""}`}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <AppButton
              variant="outline"
              size="sm"
              onPress={openProfileModal}
              leftIcon={<Pencil className="size-3.5" strokeWidth={1.75} />}
            >
              Edit profile
            </AppButton>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-card)] px-2.5 py-1.5">
              <AvailabilityToggle
                label="Accepting applicants"
                checked={acceptingStudents}
                isPending={isUpdatingStudents}
                onToggle={handleToggleAcceptingStudents}
              />
              <AvailabilityToggle
                label="Open to idea proposals"
                checked={acceptingProposals}
                isPending={isUpdatingProposals}
                onToggle={handleToggleAcceptingProposals}
              />
            </div>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.65fr)_340px]">
        {/* Primary editorial column */}
        <div className="min-w-0 space-y-6">
          {/* High-Signal Attention Spotlight */}
          <DashboardSpotlight
            tone={totalActionItems > 0 ? "warm" : "default"}
            badge={
              <StatusBadge
                status={totalActionItems > 0 ? "pending" : "confirmed"}
                labelOverride={
                  totalActionItems > 0 ? "Needs your review" : "All caught up"
                }
              />
            }
            title={
              totalActionItems > 0
                ? `${unreadApplicants.length} unread applicants and ${incomingProposals.length} pitched idea waiting`
                : "Your supervision queue is clear"
            }
            description="Every applicant shows deterministic eligibility checks upfront. Students who miss a prerequisite can still be admitted through Exceptional Enrolment with a recorded rationale."
            highlightFigure={{
              value: String(totalActionItems),
              caption: "Items awaiting decision",
            }}
            details={[
              {
                label: "Open postings",
                value: `${myPostings.filter((p) => p.status === "open").length} active`,
              },
              {
                label: "Active channels",
                value: `${myChannels.length} students`,
              },
              {
                label: "Proposal inbox",
                value: acceptingProposals ? "Open" : "Paused",
              },
            ]}
          />

          {/* Priority Action Queue (Applicants + Pitched Ideas) */}
          <section
            id="faculty-queue"
            aria-labelledby="faculty-queue-heading"
            className="rb-card scroll-mt-20 p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] pb-4">
              <div className="flex items-center gap-2">
                <h2
                  id="faculty-queue-heading"
                  className="font-heading text-xl font-semibold text-[var(--ink-primary)]"
                >
                  Needs your attention
                </h2>
                <InlineHelpPopover
                  title="Exceptional Enrolment"
                  body="When an applicant falls short of a stated prerequisite, standard acceptance is locked. Faculty supervisors can still admit the student via Exceptional Enrolment by recording a brief academic rationale."
                />
              </div>
              <span className="font-mono-id text-xs text-[var(--ink-muted)]">
                Sorted by urgency
              </span>
            </div>

            <div className="divide-y divide-[var(--border-default)]">
              {unreadApplicants.map((app) => {
                const initials = app.studentName
                  .split(" ")
                  .map((p) => p[0])
                  .slice(0, 2)
                  .join("");
                return (
                  <article
                    key={app.id}
                    className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-start gap-3.5">
                      <span
                        aria-hidden="true"
                        className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent-soft-fg)]"
                      >
                        {initials}
                      </span>
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={app.eligibilityTier} />
                          <span className="font-mono-id text-xs font-semibold text-[var(--ink-primary)]">
                            {app.eligibilityScore}% match ({app.matchedSkillsCount}/
                            {app.requiredSkillsCount} skills)
                          </span>
                          {app.eligibilityTier !== "eligible" ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-track-fg)]">
                              <ShieldAlert className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                              Requires Exceptional Enrolment rationale
                            </span>
                          ) : null}
                        </div>

                        <h3 className="text-[length:var(--text-card-title)] font-semibold leading-snug text-[var(--ink-primary)]">
                          {app.studentName}{" "}
                          <span className="font-mono-id text-xs font-normal text-[var(--ink-muted)]">
                            {app.studentIubId} · CGPA {app.studentCgpa.toFixed(2)} · Sem{" "}
                            {app.studentSemester}
                          </span>
                        </h3>

                        <p className="text-[length:var(--text-caption)] text-[var(--ink-secondary)]">
                          Applied {app.waitingDays} days ago to{" "}
                          <strong className="font-medium text-[var(--ink-primary)]">
                            {app.postingTitle}
                          </strong>
                        </p>
                      </div>
                    </div>

                    <AppButton
                      variant="outline"
                      onPress={() => setSelectedApplication(app)}
                      className="shrink-0"
                    >
                      Inspect applicant
                    </AppButton>
                  </article>
                );
              })}

              {incomingProposals.map((proposal) => (
                <article
                  key={proposal.id}
                  className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status="sent" labelOverride="New idea proposal" />
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink-muted)]">
                        <Lightbulb className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        Addressed exclusively to you
                      </span>
                    </div>

                    <h3 className="text-[length:var(--text-card-title)] font-semibold leading-snug text-[var(--ink-primary)]">
                      {proposal.title}
                    </h3>

                    <p className="text-xs text-[var(--ink-secondary)]">
                      Proposed by {proposal.studentName}{" "}
                      <span className="font-mono-id text-[var(--ink-muted)]">
                        ({proposal.studentIubId})
                      </span>{" "}
                      · Free: {proposal.availabilitySummary}
                    </p>
                  </div>

                  <AppButton
                    variant="outline"
                    onPress={() => setSelectedProposal(proposal)}
                    className="shrink-0"
                  >
                    Review pitch
                  </AppButton>
                </article>
              ))}
            </div>
          </section>

          {/* Faculty Active Postings Strip */}
          <section
            id="faculty-postings"
            aria-labelledby="faculty-postings-heading"
            className="rb-card scroll-mt-20 p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] pb-4">
              <div>
                <h2
                  id="faculty-postings-heading"
                  className="font-heading text-xl font-semibold text-[var(--ink-primary)]"
                >
                  Your research postings
                </h2>
                <span className="font-mono-id text-xs text-[var(--ink-muted)]">
                  {myPostings.length} postings
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/faculty/postings"
                  className="inline-flex min-h-[44px] md:min-h-[34px] items-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
                >
                  Manage postings
                </Link>
                <Link
                  href="/faculty/postings/new"
                  className="inline-flex min-h-[44px] md:min-h-[34px] items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-3 text-xs font-medium text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
                >
                  <FilePlus2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>New posting</span>
                </Link>
              </div>
            </div>

            <div className="divide-y divide-[var(--border-default)]">
              {myPostings.map((posting) => (
                <div
                  key={posting.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-4 last:pb-1"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={posting.status} />
                      {posting.circularPdf ? (
                        <span
                          title={posting.circularPdf.name}
                          className="inline-flex max-w-[220px] sm:max-w-[340px] items-center gap-1 font-mono-id text-xs text-[var(--status-info-fg)]"
                        >
                          <FileText className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          <span className="truncate">{posting.circularPdf.name}</span>
                        </span>
                      ) : null}
                    </div>
                    <h3 className="text-[length:var(--text-card-title)] font-semibold leading-snug text-[var(--ink-primary)]">
                      <Link
                        href={`/faculty/postings/${posting.id}/edit`}
                        className="hover:text-[var(--accent-primary)] hover:underline"
                      >
                        {posting.title}
                      </Link>
                    </h3>
                    <p className="font-mono-id text-xs text-[var(--ink-muted)]">
                      Apply by {formatShortDate(posting.applyBy)} · {posting.hoursPerWeek} hrs/week
                    </p>
                  </div>

                  <div className="shrink-0 text-left sm:text-right">
                    <p className="font-mono-id text-sm font-semibold text-[var(--ink-primary)]">
                      {posting.filledCount} / {posting.openings} filled
                    </p>
                    <p className="text-xs text-[var(--ink-muted)]">Openings status</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Purposeful Sticky Right Rail */}
        <aside
          aria-label="Supervision roster and schedule"
          className="min-w-0 space-y-6 xl:sticky xl:top-24 xl:self-start"
        >
          <section
            id="faculty-students"
            className="rb-card scroll-mt-20 space-y-4 p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-lg font-semibold text-[var(--ink-primary)]">
                Active &amp; ongoing students
              </h2>
              <span className="inline-flex items-center gap-1 font-mono-id text-xs text-[var(--ink-muted)]">
                <Users className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                {myChannels.length}
              </span>
            </div>

            <div className="divide-y divide-[var(--border-default)]">
              {myChannels.map((channel) => (
                <div
                  key={channel.id}
                  className="space-y-1.5 py-3.5 first:pt-0 last:pb-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[var(--ink-primary)]">
                      {channel.studentName}{" "}
                      <span className="font-mono-id text-xs font-normal text-[var(--ink-muted)]">
                        {channel.studentIubId}
                      </span>
                    </p>
                    <StatusBadge
                      status={
                        channel.studentAccountStatus === "invited"
                          ? "invited"
                          : channel.origin === "ongoing_research"
                            ? "ongoing"
                            : "active"
                      }
                    />
                  </div>
                  <p className="line-clamp-2 text-xs text-[var(--ink-secondary)]">
                    {channel.title}
                  </p>
                  <p className="flex items-start gap-1.5 text-xs text-[var(--ink-muted)]">
                    <MessageSquare className="mt-0.5 size-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>
                      {channel.studentAccountStatus === "invited"
                        ? "Pre-login channel ready; auto-binds on first Google sign-in"
                        : `${channel.messages.length} messages · ${channel.links.length} pinned links`}
                    </span>
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--surface-subtle)] space-y-3.5 p-5">
            <h2 className="font-heading text-lg font-semibold text-[var(--ink-primary)]">
              This week&apos;s supervision schedule
            </h2>
            <ul className="divide-y divide-[var(--border-default)] text-xs">
              {myChannels
                .filter((ch) => Boolean(ch.nextMeetingLabel))
                .map((ch) => (
                  <li key={ch.id} className="space-y-1 py-2.5 first:pt-0 last:pb-0">
                    <p className="flex items-center gap-1.5 font-mono-id font-semibold text-[var(--ink-primary)]">
                      <Calendar className="size-3.5 shrink-0 text-[var(--accent-primary)]" strokeWidth={1.75} aria-hidden="true" />
                      <span>{ch.nextMeetingLabel}</span>
                    </p>
                    <p className="text-[var(--ink-secondary)]">
                      {ch.studentName} · {ch.title}
                    </p>
                  </li>
                ))}
            </ul>
          </section>
        </aside>
      </div>

      {/* Applicant Quick Inspection Modal */}
      <AppModal
        isOpen={Boolean(selectedApplication)}
        onOpenChange={(open) => {
          if (!open) setSelectedApplication(null);
        }}
        title={
          selectedApplication
            ? `${selectedApplication.studentName} (${selectedApplication.studentIubId})`
            : "Applicant preview"
        }
        subtitle={selectedApplication?.postingTitle}
        size="md"
      >
        {selectedApplication ? (
          <div className="space-y-4 text-sm text-[var(--ink-secondary)]">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={selectedApplication.eligibilityTier} />
              <span className="font-mono-id text-xs text-[var(--ink-primary)]">
                CGPA {selectedApplication.studentCgpa.toFixed(2)} ·{" "}
                {selectedApplication.hoursPerWeek} hrs/week
              </span>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-semibold text-[var(--ink-primary)]">
                Statement of motivation
              </p>
              <p>{selectedApplication.motivation}</p>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-semibold text-[var(--ink-primary)]">
                Relevant experience
              </p>
              <p>{selectedApplication.relevantExperience}</p>
            </div>

            {selectedApplication.eligibilityTier !== "eligible" ? (
              <div className="rounded-[var(--radius-control)] border border-[var(--accent-track-border)] bg-[var(--accent-track-bg)] p-3 text-xs text-[var(--accent-track-fg)]">
                This applicant does not meet every listed prerequisite. Admitting them requires recording an Exceptional Enrolment rationale from the full applicant decision screen.
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
              <AppButton
                variant="outline"
                onPress={() => setSelectedApplication(null)}
              >
                Close preview
              </AppButton>
              <Link
                href={`/faculty/applicants/${selectedApplication.id}`}
                onClick={() => setSelectedApplication(null)}
                className="inline-flex min-h-[44px] md:min-h-[38px] items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
              >
                <span>Open full review</span>
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : null}
      </AppModal>

      {/* Proposal Quick Inspection Modal */}
      <AppModal
        isOpen={Boolean(selectedProposal)}
        onOpenChange={(open) => {
          if (!open) setSelectedProposal(null);
        }}
        title={selectedProposal?.title ?? "Idea proposal"}
        subtitle={
          selectedProposal
            ? `Proposed by ${selectedProposal.studentName} (${selectedProposal.studentIubId})`
            : undefined
        }
        size="md"
      >
        {selectedProposal ? (
          <div className="space-y-4 text-sm text-[var(--ink-secondary)]">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[var(--ink-primary)]">Problem</p>
              <p>{selectedProposal.problem}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[var(--ink-primary)]">Approach</p>
              <p>{selectedProposal.approach}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[var(--ink-primary)]">
                Student availability
              </p>
              <p className="font-mono-id text-xs text-[var(--ink-primary)]">
                {selectedProposal.availabilitySummary}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
              <AppButton
                variant="outline"
                onPress={() => setSelectedProposal(null)}
              >
                Close preview
              </AppButton>
              <Link
                href="/faculty/proposals"
                onClick={() => setSelectedProposal(null)}
                className="inline-flex min-h-[44px] md:min-h-[38px] items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
              >
                <span>Open in proposals</span>
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : null}
      </AppModal>

      {/* Faculty Self-Service Profile Editor */}
      <AppModal
        isOpen={profileOpen}
        onOpenChange={setProfileOpen}
        title="Edit faculty profile"
        subtitle="Update your name, academic title, education, office room, and research areas."
        size="md"
      >
        <form onSubmit={handleSaveProfile} className="space-y-3">
          <label className="block space-y-1 text-xs font-medium text-[var(--ink-primary)]">
            <span>Full name</span>
            <input
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
          </label>
          <label className="block space-y-1 text-xs font-medium text-[var(--ink-primary)]">
            <span>Title / Designation</span>
            <input
              required
              value={editDesignation}
              onChange={(e) => setEditDesignation(e.target.value)}
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
          </label>
          <label className="block space-y-1 text-xs font-medium text-[var(--ink-primary)]">
            <span>Office room</span>
            <input
              value={editOfficeRoom}
              onChange={(e) => setEditOfficeRoom(e.target.value)}
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
          </label>
          <label className="block space-y-1 text-xs font-medium text-[var(--ink-primary)]">
            <span>Education</span>
            <input
              value={editEducation}
              onChange={(e) => setEditEducation(e.target.value)}
              placeholder="PhD in Computer Science, ..."
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
          </label>
          <label className="block space-y-1 text-xs font-medium text-[var(--ink-primary)]">
            <span>Research areas (comma-separated)</span>
            <input
              value={editResearchAreas}
              onChange={(e) => setEditResearchAreas(e.target.value)}
              placeholder="Machine Learning, Computer Vision, HCI"
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <AppButton
              type="button"
              variant="outline"
              onPress={() => setProfileOpen(false)}
            >
              Cancel
            </AppButton>
            <AppButton
              type="submit"
              variant="primary"
              isLoading={isSavingProfile}
              loadingLabel="Saving..."
            >
              Save profile
            </AppButton>
          </div>
        </form>
      </AppModal>
    </div>
  );
}
