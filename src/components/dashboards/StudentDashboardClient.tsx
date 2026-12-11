"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Lightbulb,
  MessageSquare,
  UserCheck,
} from "lucide-react";
import { DashboardSpotlight } from "@/components/patterns/DashboardSpotlight";
import { EmptyStateCard } from "@/components/patterns/EmptyStateCard";
import { RoleBannerHeader } from "@/components/patterns/RoleBannerHeader";
import { AppButton } from "@/components/ui/AppButton";
import { AppModal } from "@/components/ui/AppModal";
import { InlineHelpPopover } from "@/components/ui/InlineHelpPopover";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { notifyToast } from "@/components/ui/ToastRegion";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { evaluateEligibility } from "@/lib/eligibility/evaluate";
import { mapUserError } from "@/lib/errors/user-messages";
import { formatShortDate, formatTime24To12 } from "@/lib/format";
import type { Posting } from "@/lib/types/domain";
import { cn } from "@/lib/utils";

const TYPE_LABELS: Record<Posting["type"], string> = {
  thesis: "Thesis",
  senior_project: "Senior Project",
  research_assistant: "Research Assistant",
  volunteer: "Volunteer Research",
};

interface RankedPosting {
  posting: Posting;
  matchedLabels: string[];
  missingLabels: string[];
  tier: "eligible" | "partial" | "unmet";
  score: number;
}

type PostingFilter = "all" | "eligible" | "saved";

export function StudentDashboardClient() {
  const { snapshot, repository, resolveRoleUserId, sessionUser } = useDemoStore();
  const studentId = resolveRoleUserId("student");

  const [meetingModalOpen, setMeetingModalOpen] = useState(false);
  const [channelModalOpen, setChannelModalOpen] = useState(false);
  const [postingFilter, setPostingFilter] = useState<PostingFilter>("all");
  const [isConfirmingMeeting, setIsConfirmingMeeting] = useState(false);

  const user = snapshot.users.find((u) => u.id === studentId);
  const profile = snapshot.studentProfiles[studentId];
  const savedIds = useMemo(
    () => new Set(snapshot.savedPostingIdsByStudent[studentId] ?? []),
    [snapshot.savedPostingIdsByStudent, studentId]
  );

  const skillLabels = useMemo(
    () => Object.fromEntries(snapshot.skills.map((s) => [s.id, s.label])),
    [snapshot.skills]
  );

  const myProposals = snapshot.proposals.filter((p) => p.studentId === studentId);
  const spotlightProposal = myProposals.find(
    (p) =>
      (p.status === "appointment_offered" ||
        p.status === "appointment_confirmed") &&
      p.appointment
  );

  const myChannels = snapshot.channels.filter((c) => c.studentId === studentId);
  const activeChannel = myChannels[0] ?? null;

  const rankedPostings = useMemo<RankedPosting[]>(() => {
    const studentInput = {
      cgpa: profile?.cgpa ?? 0,
      hoursPerWeek: profile?.hoursPerWeek ?? 0,
      completedCourses: profile?.completedCourses ?? [],
      skillIds: profile?.skillIds ?? [],
    };

    return snapshot.postings
      .filter((p) => p.status === "open")
      .map((posting) => {
        const result = evaluateEligibility(studentInput, posting, skillLabels);
        return {
          posting,
          matchedLabels: result.matchedSkillLabels,
          missingLabels: result.missingSkillLabels,
          tier: result.tier,
          score: result.score,
        };
      })
      .sort((a, b) => b.score - a.score);
  }, [profile, skillLabels, snapshot.postings]);

  const visiblePostings = useMemo(() => {
    if (postingFilter === "eligible") {
      return rankedPostings.filter((item) => item.tier === "eligible");
    }
    if (postingFilter === "saved") {
      return rankedPostings.filter((item) => savedIds.has(item.posting.id));
    }
    return rankedPostings;
  }, [postingFilter, rankedPostings, savedIds]);

  const upcomingDeadlines = useMemo(
    () =>
      [...snapshot.postings]
        .filter((p) => p.status === "open")
        .sort((a, b) => a.applyBy.localeCompare(b.applyBy))
        .slice(0, 4),
    [snapshot.postings]
  );

  const readinessItems = [
    {
      label: "Verified IUB Student ID",
      done: Boolean(profile?.iubId),
      detail: profile?.iubId ?? "Pending",
    },
    {
      label: "CGPA & completed CSE courses",
      done: Boolean(profile && profile.completedCourses.length >= 2),
      detail: profile
        ? `CGPA ${profile.cgpa.toFixed(2)} · ${profile.completedCourses.length} courses`
        : "Not added",
    },
    {
      label: "At least 3 curated research skills",
      done: Boolean(profile && profile.skillIds.length >= 3),
      detail: `${profile?.skillIds.length ?? 0} skills listed`,
    },
    {
      label: "CV & GitHub links attached",
      done: Boolean(profile?.cvUrl && profile?.githubUrl),
      detail: profile?.cvUrl ? "Ready to attach" : "Add links",
    },
  ];
  const readyCount = readinessItems.filter((item) => item.done).length;

  async function handleToggleSave(posting: Posting) {
    try {
      const nextSaved = await repository.toggleSavedPosting(studentId, posting.id);
      notifyToast(nextSaved ? "Saved posting" : "Removed from saved", {
        description: posting.title,
        variant: nextSaved ? "accent" : "default",
        undoLabel: "Undo",
        onUndo: () => {
          void repository.toggleSavedPosting(studentId, posting.id);
        },
      });
    } catch (error) {
      const mapped = mapUserError(error);
      notifyToast(mapped.title, { description: mapped.action, variant: "danger" });
    }
  }

  async function handleConfirmMeeting() {
    if (!spotlightProposal) return;
    setIsConfirmingMeeting(true);
    try {
      await repository.confirmProposalAppointment(spotlightProposal.id);
      setMeetingModalOpen(false);
      notifyToast("Meeting slot confirmed", {
        description: `${spotlightProposal.facultyName} will see your confirmed slot for ${formatShortDate(spotlightProposal.appointment?.proposedDate ?? "")}.`,
        variant: "success",
      });
    } catch (error) {
      const mapped = mapUserError(error);
      notifyToast(mapped.title, { description: mapped.action, variant: "danger" });
    } finally {
      setIsConfirmingMeeting(false);
    }
  }

  const isMeetingConfirmed =
    spotlightProposal?.status === "appointment_confirmed";

  return (
    <div className="space-y-6">
      <RoleBannerHeader
        role="student"
        heading={`Welcome back, ${(user?.name ?? sessionUser?.name ?? "Student").split(" ")[0]}`}
        subtitle="Review your offered supervision meeting, check transparent criteria matches across open postings, and keep your research channel current."
        metaLine={
          profile
            ? `IUB ID ${profile.iubId} · Semester ${profile.semesterNumber} · CGPA ${profile.cgpa.toFixed(2)} · ${profile.hoursPerWeek} hrs/week available`
            : `IUB ID ${user?.iubId ?? sessionUser?.iubId ?? "Verified"} · Complete your academic profile`
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/student/browse"
              className="inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-medium text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
            >
              Browse all projects
            </Link>
            <Link
              href="/student/proposals/new"
              className="inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
            >
              Propose an idea
            </Link>
            <Link
              href="/student/profile"
              className="inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
            >
              Edit academic profile
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.65fr)_340px]">
        {/* Primary editorial column */}
        <div className="min-w-0 space-y-6">
          {/* 1 High-Signal Focus Spotlight (never a 4-KPI-card grid) */}
          <div id="meeting-offer" className="scroll-mt-20">
            {spotlightProposal && spotlightProposal.appointment ? (
              <DashboardSpotlight
                tone={isMeetingConfirmed ? "default" : "warm"}
                badge={
                  <>
                    <StatusBadge
                      status={
                        isMeetingConfirmed ? "confirmed" : "appointment_offered"
                      }
                      labelOverride={
                        isMeetingConfirmed
                          ? "Meeting confirmed"
                          : "Appointment offered"
                      }
                    />
                    <span className="font-mono-id text-xs text-[var(--ink-muted)]">
                      Sent to {spotlightProposal.facultyName}
                    </span>
                  </>
                }
                title={spotlightProposal.title}
                description={
                  spotlightProposal.facultyMessage ??
                  "Your target supervisor offered a meeting slot to discuss your proposal scope."
                }
                highlightFigure={{
                  value: formatShortDate(
                    spotlightProposal.appointment.proposedDate
                  ),
                  caption: `${formatTime24To12(spotlightProposal.appointment.proposedTime)} (${spotlightProposal.appointment.durationMinutes} min)`,
                }}
                details={[
                  {
                    label: "Location",
                    value: spotlightProposal.appointment.locationOrUrl,
                  },
                  { label: "Supervisor", value: spotlightProposal.facultyName },
                  {
                    label: "Prep note",
                    value:
                      spotlightProposal.appointment.note ??
                      "Bring draft outline",
                  },
                ]}
                actions={
                  <div className="flex flex-wrap items-center gap-3">
                    <AppButton
                      variant={isMeetingConfirmed ? "outline" : "primary"}
                      onPress={() => setMeetingModalOpen(true)}
                      rightIcon={<ArrowRight className="size-4" strokeWidth={1.75} />}
                    >
                      {isMeetingConfirmed
                        ? "View confirmed meeting"
                        : "Review & confirm slot"}
                    </AppButton>
                    <Link
                      href="/student/proposals"
                      className="inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3.5 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
                    >
                      All proposals
                    </Link>
                  </div>
                }
              />
            ) : (
              <EmptyStateCard
                icon={<Lightbulb className="size-5" strokeWidth={1.75} />}
                title="Ready to pitch your own research topic?"
                description="Send a private proposal to one open CSE faculty supervisor, or compare your coursework against open postings below."
                actionLabel="Propose an idea"
                actionHref="/student/proposals/new"
              />
            )}
          </div>

          {/* Skill-Matched Opportunities Band */}
          <section
            id="matched-postings"
            aria-labelledby="matched-postings-heading"
            className="rb-card scroll-mt-20 p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-default)] pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h2
                    id="matched-postings-heading"
                    className="font-heading text-xl font-semibold text-[var(--ink-primary)]"
                  >
                    Matched postings
                  </h2>
                  <InlineHelpPopover
                    title="How posting matches are calculated"
                    body="Matches are computed deterministically from your profile skills (80% required, 20% preferred), completed CSE courses, CGPA, and weekly hours. No hidden AI scoring is applied."
                  />
                </div>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Ranked transparently against your {profile?.skillIds.length ?? 0} curated skills and {profile?.completedCourses.length ?? 0} completed courses.
                </p>
              </div>

              <div
                role="group"
                aria-label="Filter matched postings"
                className="flex flex-wrap items-center gap-1.5"
              >
                {(
                  [
                    { id: "all", label: `All (${rankedPostings.length})` },
                    {
                      id: "eligible",
                      label: `Meets criteria (${rankedPostings.filter((i) => i.tier === "eligible").length})`,
                    },
                    {
                      id: "saved",
                      label: `Saved (${rankedPostings.filter((i) => savedIds.has(i.posting.id)).length})`,
                    },
                  ] as const
                ).map((chip) => {
                  const active = postingFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setPostingFilter(chip.id)}
                      className={cn(
                        "inline-flex min-h-[44px] md:min-h-[34px] items-center rounded-[var(--radius-pill)] border px-3 text-xs font-medium transition-colors duration-150",
                        active
                          ? "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]"
                          : "border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
                      )}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {profile && profile.skillIds.length < 3 ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3.5 text-xs text-[var(--status-warning-fg)]">
                <span>
                  Add at least 3 skills to your profile so required skill matching reflects your real background.
                </span>
                <Link href="/student/profile" className="font-semibold underline">
                  Add skills now
                </Link>
              </div>
            ) : null}

            {visiblePostings.length === 0 ? (
              <div className="py-8 text-center text-sm text-[var(--ink-secondary)]">
                No postings match this filter right now. Switch back to All to inspect every open research opportunity.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-default)]">
                {visiblePostings.map((item) => {
                  const { posting } = item;
                  const isSaved = savedIds.has(posting.id);
                  return (
                    <article
                      key={posting.id}
                      className="flex flex-col gap-3 py-5 first:pt-4 last:pb-1"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <StatusBadge status={item.tier} />
                            <span className="font-mono-id text-xs font-semibold text-[var(--ink-primary)]">
                              {item.score}% skill match
                            </span>
                            <span className="text-xs font-medium text-[var(--ink-muted)]">
                              {TYPE_LABELS[posting.type]}
                            </span>
                          </div>
                          <div
                            aria-hidden="true"
                            className="h-1.5 w-36 overflow-hidden rounded-full bg-[var(--surface-subtle)]"
                          >
                            <div
                              className={cn(
                                "h-full rounded-full transition-all duration-300",
                                item.tier === "eligible"
                                  ? "bg-[var(--status-success-fg)]"
                                  : item.tier === "partial"
                                    ? "bg-[var(--status-warning-fg)]"
                                    : "bg-[var(--ink-muted)]"
                              )}
                              style={{ width: `${Math.max(item.score, 6)}%` }}
                            />
                          </div>
                          <h3 className="text-[length:var(--text-card-title)] font-semibold leading-snug text-[var(--ink-primary)]">
                            <Link
                              href={`/student/projects/${posting.id}`}
                              className="hover:text-[var(--accent-primary)] hover:underline"
                            >
                              {posting.title}
                            </Link>
                          </h3>
                          <p className="text-[length:var(--text-caption)] text-[var(--ink-secondary)]">
                            {posting.facultyName} · {posting.hoursPerWeek} hrs/week · Apply by{" "}
                            <span className="font-mono-id font-medium text-[var(--ink-primary)]">
                              {formatShortDate(posting.applyBy)}
                            </span>
                          </p>
                        </div>

                        <button
                          type="button"
                          aria-pressed={isSaved}
                          onClick={() => handleToggleSave(posting)}
                          className={cn(
                            "inline-flex min-h-[44px] md:min-h-[36px] shrink-0 items-center gap-1.5 rounded-[var(--radius-control)] border px-3 text-xs font-medium transition-colors duration-150",
                            isSaved
                              ? "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]"
                              : "border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
                          )}
                        >
                          {isSaved ? (
                            <BookmarkCheck className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                          ) : (
                            <Bookmark className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                          )}
                          <span>{isSaved ? "Saved" : "Save"}</span>
                        </button>
                      </div>

                      <p className="max-w-[66ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
                        {posting.description}
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {item.matchedLabels.map((label) => (
                            <span
                              key={label}
                              className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2.5 py-1 text-xs font-medium leading-none text-[var(--status-success-fg)]"
                            >
                              <CheckCircle2 className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                              <span>{label}</span>
                            </span>
                          ))}
                          {item.missingLabels.map((label) => (
                            <span
                              key={label}
                              className="inline-flex items-center rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-medium leading-none text-[var(--ink-muted)]"
                            >
                              Missing: {label}
                            </span>
                          ))}
                          {posting.circularPdf ? (
                            <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--status-info-border)] bg-[var(--status-info-bg)] px-2.5 py-1 text-xs font-medium leading-none text-[var(--status-info-fg)]">
                              <FileText className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                              <span>Circular PDF</span>
                            </span>
                          ) : null}
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="font-mono-id text-xs text-[var(--ink-muted)]">
                            {posting.openings - posting.filledCount} of {posting.openings} seats open
                          </span>
                          <Link
                            href={`/student/projects/${posting.id}`}
                            className="inline-flex min-h-[44px] md:min-h-[36px] items-center text-xs font-semibold text-[var(--accent-primary)] hover:underline"
                          >
                            View details
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Purposeful Sticky Right Rail (min-w-0 prevents narrow-screen grid expansion) */}
        <aside
          aria-label="Student context and schedule"
          className="min-w-0 space-y-6 xl:sticky xl:top-24 xl:self-start"
        >
          {/* Active Communication Channel */}
          {activeChannel ? (
            <section
              id="active-channel"
              className="rb-card scroll-mt-20 space-y-3.5 p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-lg font-semibold text-[var(--ink-primary)]">
                  Active research channel
                </h2>
                <StatusBadge status="active" />
              </div>

              <div className="space-y-1">
                <p className="text-sm font-semibold leading-snug text-[var(--ink-primary)]">
                  {activeChannel.title}
                </p>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Supervisor: {activeChannel.facultyName}
                </p>
              </div>

              {activeChannel.nextMeetingLabel ? (
                <div className="flex items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-3 py-2 text-xs text-[var(--ink-primary)]">
                  <Calendar className="size-3.5 shrink-0 text-[var(--accent-primary)]" strokeWidth={1.75} aria-hidden="true" />
                  <span className="min-w-0">{activeChannel.nextMeetingLabel}</span>
                </div>
              ) : null}

              <p className="line-clamp-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                Latest pinned decision: {activeChannel.pinnedDecisions[0]}
              </p>

              <AppButton
                variant="outline"
                onPress={() => setChannelModalOpen(true)}
                leftIcon={<MessageSquare className="size-4" strokeWidth={1.75} />}
                className="w-full justify-center"
              >
                Open research channel
              </AppButton>
            </section>
          ) : null}

          {/* Profile Readiness Checklist */}
          <section className="rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-5 space-y-3.5">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-lg font-bold text-[var(--ink-primary)]">
                  Profile readiness
                </h2>
                <span className="font-mono-id text-sm font-semibold text-[var(--accent-primary)]">
                  {readyCount} / {readinessItems.length}
                </span>
              </div>
              <div
                aria-hidden="true"
                className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-card)]"
              >
                <div
                  className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-300"
                  style={{ width: `${(readyCount / readinessItems.length) * 100}%` }}
                />
              </div>
            </div>

            <ul className="divide-y divide-[var(--border-default)] text-xs">
              {readinessItems.map((item) => (
                <li
                  key={item.label}
                  className="flex flex-wrap items-start justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                >
                  <span className="flex min-w-0 items-start gap-2 text-[var(--ink-primary)]">
                    <UserCheck
                      className={cn(
                        "mt-0.5 size-3.5 shrink-0",
                        item.done
                          ? "text-[var(--status-success-fg)]"
                          : "text-[var(--ink-muted)]"
                      )}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </span>
                  <span className="font-mono-id shrink-0 text-[var(--ink-muted)]">
                    {item.detail}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {/* Upcoming Deadlines Strip */}
          <section
            id="upcoming-deadlines"
            className="rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--surface-subtle)] scroll-mt-20 p-5 space-y-3.5"
          >
            <h2 className="font-heading text-lg font-semibold text-[var(--ink-primary)]">
              Upcoming deadlines
            </h2>
            <ul className="divide-y divide-[var(--border-default)] text-xs">
              {upcomingDeadlines.map((posting) => (
                <li
                  key={posting.id}
                  className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <Link
                      href={`/student/projects/${posting.id}`}
                      className="block truncate font-medium text-[var(--ink-primary)] hover:text-[var(--accent-primary)] hover:underline"
                    >
                      {posting.title}
                    </Link>
                    <p className="text-[var(--ink-muted)]">{posting.facultyName}</p>
                  </div>
                  <span className="font-mono-id inline-flex shrink-0 items-center gap-1 font-semibold text-[var(--ink-secondary)]">
                    <Clock className="size-3" strokeWidth={1.75} aria-hidden="true" />
                    {formatShortDate(posting.applyBy)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>

      {/* Meeting offer modal (persists confirmation into DemoStore) */}
      <AppModal
        isOpen={meetingModalOpen}
        onOpenChange={setMeetingModalOpen}
        title={
          isMeetingConfirmed
            ? "Confirmed supervision meeting"
            : "Offered supervision meeting"
        }
        subtitle={spotlightProposal ? spotlightProposal.title : undefined}
        size="md"
      >
        {spotlightProposal && spotlightProposal.appointment ? (
          <div className="space-y-4 text-sm text-[var(--ink-secondary)]">
            <p>{spotlightProposal.facultyMessage}</p>
            <dl className="grid gap-3 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Date &amp; time</dt>
                <dd className="font-mono-id font-semibold text-[var(--ink-primary)]">
                  {formatShortDate(spotlightProposal.appointment.proposedDate)} at{" "}
                  {formatTime24To12(spotlightProposal.appointment.proposedTime)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Location</dt>
                <dd className="font-semibold text-[var(--ink-primary)]">
                  {spotlightProposal.appointment.locationOrUrl}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-[var(--ink-muted)]">Preparation note</dt>
                <dd className="text-[var(--ink-primary)]">
                  {spotlightProposal.appointment.note}
                </dd>
              </div>
            </dl>
            <div className="flex flex-wrap justify-end gap-3">
              <AppButton variant="outline" onPress={() => setMeetingModalOpen(false)}>
                Close
              </AppButton>
              {!isMeetingConfirmed ? (
                <AppButton
                  variant="primary"
                  isLoading={isConfirmingMeeting}
                  loadingLabel="Confirming..."
                  onPress={handleConfirmMeeting}
                >
                  Confirm attendance
                </AppButton>
              ) : null}
            </div>
          </div>
        ) : null}
      </AppModal>

      {/* Channel quick preview modal */}
      <AppModal
        isOpen={channelModalOpen}
        onOpenChange={setChannelModalOpen}
        title={activeChannel?.title ?? "Research channel"}
        subtitle={
          activeChannel ? `Supervisor: ${activeChannel.facultyName}` : undefined
        }
        size="md"
      >
        {activeChannel ? (
          <div className="space-y-4">
            <div className="space-y-2.5">
              {activeChannel.messages.map((msg) => (
                <div
                  key={msg.id}
                  className="rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-3"
                >
                  <p className="text-xs font-semibold text-[var(--ink-primary)]">
                    {msg.senderName}
                  </p>
                  <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                    {msg.body}
                  </p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Link
                href={`/channels/${activeChannel.id}`}
                onClick={() => setChannelModalOpen(false)}
                className="inline-flex min-h-[44px] md:min-h-[38px] items-center rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-medium text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
              >
                Open full channel
              </Link>
              <AppButton variant="outline" onPress={() => setChannelModalOpen(false)}>
                Close channel
              </AppButton>
            </div>
          </div>
        ) : null}
      </AppModal>
    </div>
  );
}
