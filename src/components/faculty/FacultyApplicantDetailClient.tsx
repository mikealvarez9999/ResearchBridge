"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  MessageSquare,
  Sparkles,
  UserCheck,
  XCircle,
} from "lucide-react";
import { Label, TextArea } from "@heroui/react";
import { EligibilityBreakdownCard } from "@/components/patterns/EligibilityBreakdownCard";
import { EmptyStateCard } from "@/components/patterns/EmptyStateCard";
import {
  ReviewChecklistPanel,
  type ReviewChecklistItem,
} from "@/components/patterns/ReviewChecklistPanel";
import { AppButton } from "@/components/ui/AppButton";
import { AppModal, useOverlayState } from "@/components/ui/AppModal";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { notifyToast } from "@/components/ui/ToastRegion";
import { buildApplicantRow } from "@/lib/applications/faculty-view";
import type { AcceptApplicationOptions } from "@/lib/data/repository";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { mapUserError } from "@/lib/errors/user-messages";
import { formatShortDate } from "@/lib/format";
import { validateSafeHttpsUrl } from "@/lib/validators/url";

const REVIEW_ITEMS: ReviewChecklistItem[] = [
  {
    id: "criteria",
    label: "Eligibility criteria checked",
    description: "Reviewed CGPA, completed courses, skills, and weekly hours.",
  },
  {
    id: "answers",
    label: "Motivation and experience read",
    description: "Checked fit with the project responsibilities.",
  },
  {
    id: "links",
    label: "Profile and external links verified",
    description: "Inspected CV, GitHub, or portfolio links where provided.",
  },
];

const OPEN_STATUSES = new Set(["submitted", "under_review", "shortlisted"]);

export interface FacultyApplicantDetailClientProps {
  appId: string;
}

/**
 * F5 Applicant Details: eligibility breakdown, profile + answers + https links,
 * advisory ReviewChecklistPanel, Shortlist / Decline, and standard Accept vs.
 * Exceptional Enrolment with rationale and capacity override guardrails.
 */
export function FacultyApplicantDetailClient({
  appId,
}: FacultyApplicantDetailClientProps) {
  const { snapshot, repository, resolveRoleUserId } = useDemoStore();
  const facultyId = resolveRoleUserId("faculty");

  const application = snapshot.applications.find(
    (a) => a.id === appId && a.facultyId === facultyId
  );
  const row = useMemo(
    () => (application ? buildApplicantRow(snapshot, application) : null),
    [snapshot, application]
  );

  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [isShortlisting, setIsShortlisting] = useState(false);
  const [exceptionalReason, setExceptionalReason] = useState("");
  const [exceptionalTouched, setExceptionalTouched] = useState(false);
  const [exceptionalError, setExceptionalError] = useState<string | null>(null);
  const [isExceptionalSubmitting, setIsExceptionalSubmitting] = useState(false);
  const [pendingOverride, setPendingOverride] =
    useState<AcceptApplicationOptions | null>(null);

  const acceptDialog = useOverlayState();
  const exceptionalModal = useOverlayState();
  const declineDialog = useOverlayState();
  const overCapacityDialog = useOverlayState();

  const firstViewedAt = row?.application.firstViewedByFacultyAt;
  useEffect(() => {
    if (!row || firstViewedAt) return;
    void repository.markApplicationViewed(row.application.id, facultyId);
  }, [row, firstViewedAt, repository, facultyId]);

  if (!row) {
    return (
      <EmptyStateCard
        icon={<AlertTriangle className="size-5" strokeWidth={1.75} />}
        title="Applicant not found"
        description="This application may have been withdrawn or belongs to another supervisor."
        actionLabel="Back to applicants"
        actionHref="/faculty/applicants"
      />
    );
  }

  const { application: app, posting, profile, eligibility } = row;
  const isOpen = OPEN_STATUSES.has(app.status);
  const isEligible = eligibility.tier === "eligible";
  const isAtCapacity = posting.filledCount >= posting.openings;

  const skillLabelMap = new Map(snapshot.skills.map((s) => [s.id, s.label]));
  const studentSkills = profile.skillIds.map(
    (id) => skillLabelMap.get(id) ?? id
  );

  const externalLinks = [
    { label: "Application portfolio link", raw: app.portfolioUrl, isCv: false },
    { label: "GitHub profile", raw: profile.githubUrl, isCv: false },
    { label: "LinkedIn profile", raw: profile.linkedinUrl, isCv: false },
    { label: "CV / Resume", raw: profile.cvUrl, isCv: true },
  ]
    .map(
      (
        entry
      ): { label: string; url: string | null; text: string | null } | null => {
        const trimmed = entry.raw?.trim();
        if (!trimmed) return null;
        const checked = validateSafeHttpsUrl(trimmed);
        if (checked.ok) {
          return { label: entry.label, url: checked.url, text: null };
        }
        if (entry.isCv) {
          return { label: entry.label, url: null, text: trimmed };
        }
        return null;
      }
    )
    .filter(
      (item): item is { label: string; url: string | null; text: string | null } =>
        item !== null
    );

  function toggleChecklist(id: string) {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleShortlist() {
    setIsShortlisting(true);
    try {
      await repository.shortlistApplication(app.id, facultyId);
      notifyToast("Applicant shortlisted", {
        description: `${app.studentName} has been moved to your shortlisted group.`,
        variant: "success",
      });
    } catch (err) {
      const mapped = mapUserError(err);
      notifyToast(mapped.title, { description: mapped.action, variant: "danger" });
    } finally {
      setIsShortlisting(false);
    }
  }

  async function runAccept(
    options: AcceptApplicationOptions
  ): Promise<"accepted" | "needs_override" | "error"> {
    try {
      await repository.acceptApplication(app.id, facultyId, options);
      notifyToast(
        options.enrolmentType === "exceptional"
          ? "Accepted via Exceptional Enrolment"
          : "Applicant accepted",
        {
          description: `A research channel is now open with ${app.studentName}.`,
          variant: "success",
        }
      );
      return "accepted";
    } catch (err) {
      const mapped = mapUserError(err);
      if (/openings/i.test(mapped.title) && !options.allowOverCapacity) {
        setPendingOverride({ ...options, allowOverCapacity: true });
        overCapacityDialog.open();
        return "needs_override";
      }
      notifyToast(mapped.title, { description: mapped.action, variant: "danger" });
      return "error";
    }
  }

  async function handleExceptionalSubmit() {
    setExceptionalTouched(true);
    const trimmed = exceptionalReason.trim();
    if (!trimmed) {
      setExceptionalError(
        "Please write a brief rationale explaining why you are accepting this applicant."
      );
      return;
    }
    setIsExceptionalSubmitting(true);
    setExceptionalError(null);
    const result = await runAccept({
      enrolmentType: "exceptional",
      exceptionalReason: trimmed,
    });
    setIsExceptionalSubmitting(false);
    if (result === "accepted") {
      setExceptionalReason("");
      setExceptionalTouched(false);
      exceptionalModal.close();
    } else if (result === "needs_override") {
      exceptionalModal.close();
    }
  }

  async function handleDecline(reason?: string) {
    try {
      await repository.declineApplication(app.id, facultyId, reason);
      notifyToast("Application declined", {
        description: `${app.studentName} has been notified.`,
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
          href="/faculty/applicants"
          className="inline-flex min-h-[44px] md:min-h-[36px] items-center gap-1.5 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--accent-primary)]"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          Back to applicants
        </Link>
      </div>

      <header className="rb-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-heading text-[length:var(--text-page-title)] font-semibold leading-tight text-[var(--ink-primary)]">
                {app.studentName}
              </h1>
              <StatusBadge status={app.status} size="md" />
              {app.enrolmentType === "exceptional" ? (
                <StatusBadge status="exceptional" size="sm" />
              ) : null}
            </div>
            <p className="font-mono-id text-xs text-[var(--ink-secondary)]">
              ID {app.studentIubId} · CGPA {app.studentCgpa.toFixed(2)} · Semester{" "}
              {app.studentSemester} · Applied {formatShortDate(app.createdAt)}
            </p>
            <p className="text-sm text-[var(--ink-secondary)]">
              Posting:{" "}
              <span className="font-medium text-[var(--ink-primary)]">
                {posting.title}
              </span>{" "}
              <span className="font-mono-id text-xs text-[var(--ink-muted)]">
                ({posting.filledCount} of {posting.openings} openings filled)
              </span>
            </p>
          </div>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <EligibilityBreakdownCard result={eligibility} viewer="faculty" />

          <section
            aria-label="Application answers"
            className="rb-card space-y-4 p-5"
          >
            <h2 className="font-heading text-lg font-semibold text-[var(--ink-primary)]">
              Application answers
            </h2>
            <div className="space-y-1">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                Motivation
              </h3>
              <p className="text-sm leading-relaxed text-[var(--ink-primary)]">
                {app.motivation}
              </p>
            </div>
            <div className="space-y-1">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                Relevant experience
              </h3>
              <p className="text-sm leading-relaxed text-[var(--ink-primary)]">
                {app.relevantExperience}
              </p>
            </div>
            <div className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-sm text-[var(--ink-secondary)]">
              Weekly commitment offered:{" "}
              <span className="font-mono-id font-semibold text-[var(--ink-primary)]">
                {app.hoursPerWeek} hrs/week
              </span>{" "}
              (posting asks for {posting.hoursPerWeek} hrs/week)
            </div>
          </section>

          <section
            aria-label="Student profile and links"
            className="rb-card space-y-4 p-5"
          >
            <h2 className="font-heading text-lg font-semibold text-[var(--ink-primary)]">
              Profile &amp; verified links
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                  Completed CSE courses
                </h3>
                {profile.completedCourses.length === 0 ? (
                  <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                    No courses listed yet.
                  </p>
                ) : (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {profile.completedCourses.map((course) => (
                      <span
                        key={course}
                        className="font-mono-id rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs text-[var(--ink-primary)]"
                      >
                        {course}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                  Skills
                </h3>
                {studentSkills.length === 0 ? (
                  <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                    No skills listed yet.
                  </p>
                ) : (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {studentSkills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs text-[var(--ink-primary)]"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                External links
              </h3>
              {externalLinks.length === 0 ? (
                <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                  No external links attached.
                </p>
              ) : (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {externalLinks.map((item) => (
                    <li key={item.label}>
                      {item.url ? (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] md:min-h-[36px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-3 text-sm font-medium text-[var(--accent-primary)] hover:border-[var(--border-strong)] hover:underline"
                        >
                          <span>{item.label}</span>
                          <ExternalLink className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="inline-flex min-h-[44px] md:min-h-[36px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-3 text-sm text-[var(--ink-primary)]">
                          <span className="font-medium">{item.label}:</span>
                          <span>{item.text}</span>
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-6 lg:self-start">
          <ReviewChecklistPanel
            items={REVIEW_ITEMS}
            checkedIds={checkedIds}
            onToggle={toggleChecklist}
          />

          <section
            aria-label="Decision actions"
            className="rb-card space-y-4 p-5"
          >
            <h2 className="font-heading text-base font-semibold text-[var(--ink-primary)]">
              Decision
            </h2>

            {app.status === "accepted" ? (
              <div className="space-y-3">
                <div className="rounded-[var(--radius-sm)] border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-3 text-sm text-[var(--status-success-fg)]">
                  <p className="font-semibold">
                    {app.enrolmentType === "exceptional"
                      ? "Accepted via Exceptional Enrolment"
                      : "Accepted"}
                  </p>
                  {app.exceptionalReason ? (
                    <p className="mt-1 text-xs">{app.exceptionalReason}</p>
                  ) : null}
                </div>
                <Link
                  href="/faculty#faculty-students"
                  className="inline-flex min-h-[44px] md:min-h-[38px] w-full items-center justify-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--accent-soft)] px-4 text-sm font-semibold text-[var(--accent-soft-fg)] hover:opacity-90"
                >
                  <MessageSquare className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  View active research channel
                </Link>
              </div>
            ) : !isOpen ? (
              <div className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-3 text-sm text-[var(--ink-secondary)]">
                <p className="font-medium text-[var(--ink-primary)]">
                  No further actions available
                </p>
                {app.facultyMessage ? (
                  <p className="mt-1 text-xs">{app.facultyMessage}</p>
                ) : null}
              </div>
            ) : (
              <div className="space-y-4">
                {isAtCapacity ? (
                  <div
                    role="status"
                    className="rounded-[var(--radius-sm)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3 text-xs leading-relaxed text-[var(--status-warning-fg)]"
                  >
                    All {posting.openings} posted openings are filled. Accepting another student will ask you to confirm an over-capacity override.
                  </div>
                ) : null}

                {!isEligible ? (
                  <div className="rounded-[var(--radius-sm)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3 text-xs leading-relaxed text-[var(--status-warning-fg)]">
                    This applicant does not meet every posted criterion, so standard Accept is disabled. You can still accept via Exceptional Enrolment with a short rationale.
                  </div>
                ) : null}

                <div className="flex flex-col gap-3">
                  {isEligible ? (
                    <AppButton
                      variant="primary"
                      onPress={acceptDialog.open}
                      leftIcon={<CheckCircle2 className="size-4" strokeWidth={1.75} />}
                      className="w-full justify-center"
                    >
                      Accept
                    </AppButton>
                  ) : (
                    <AppButton
                      variant="primary"
                      onPress={() => {
                        setExceptionalError(null);
                        setExceptionalTouched(false);
                        exceptionalModal.open();
                      }}
                      leftIcon={<Sparkles className="size-4" strokeWidth={1.75} />}
                      className="w-full justify-center"
                    >
                      Accept via Exceptional Enrolment
                    </AppButton>
                  )}

                  <AppButton
                    variant="outline"
                    isLoading={isShortlisting}
                    loadingLabel="Shortlisting..."
                    isDisabled={app.status === "shortlisted"}
                    onPress={handleShortlist}
                    leftIcon={
                      app.status === "shortlisted" ? (
                        <CheckCircle2
                          className="size-4 text-[var(--status-success-fg)] transition-transform duration-300 scale-110"
                          strokeWidth={2.25}
                        />
                      ) : (
                        <UserCheck className="size-4" strokeWidth={1.75} />
                      )
                    }
                    className={
                      app.status === "shortlisted"
                        ? "w-full justify-center border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-fg)] transition-all duration-300 opacity-100"
                        : "w-full justify-center transition-all duration-300"
                    }
                  >
                    {app.status === "shortlisted" ? "Done" : "Shortlist"}
                  </AppButton>
                </div>

                {/* 16px+ separation around destructive Decline action */}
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

      {/* Standard Accept Confirmation (only when tier === 'eligible') */}
      <ConfirmActionDialog
        isOpen={acceptDialog.isOpen}
        onOpenChange={acceptDialog.setOpen}
        title={`Accept ${app.studentName}?`}
        consequence={`This will accept ${app.studentName} into "${posting.title}", open a research channel, and notify the student.`}
        confirmLabel="Accept & open channel"
        intent="primary"
        onConfirm={async () => {
          await runAccept({ enrolmentType: "standard" });
        }}
      />

      {/* Exceptional Enrolment Modal (when tier !== 'eligible') */}
      <AppModal
        isOpen={exceptionalModal.isOpen}
        onOpenChange={(open) => {
          exceptionalModal.setOpen(open);
          if (!open) setExceptionalError(null);
        }}
        title="Accept via Exceptional Enrolment"
        subtitle={`Record why ${app.studentName} is a strong fit for "${posting.title}" despite missing posted criteria.`}
        size="md"
        footer={
          <div className="flex flex-wrap justify-end gap-3">
            <AppButton
              variant="outline"
              isDisabled={isExceptionalSubmitting}
              onPress={exceptionalModal.close}
            >
              Cancel
            </AppButton>
            <AppButton
              variant="primary"
              isLoading={isExceptionalSubmitting}
              loadingLabel="Accepting..."
              onPress={handleExceptionalSubmit}
            >
              Confirm Exceptional Enrolment
            </AppButton>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="rounded-[var(--radius-sm)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3 text-xs text-[var(--status-warning-fg)]">
            This rationale is saved to the audit record and visible on the project channel header.
          </div>
          <div className="flex flex-col gap-1.5">
            <Label
              htmlFor="exceptional-rationale"
              isRequired
              isInvalid={Boolean(exceptionalTouched && exceptionalError)}
            >
              Faculty rationale
            </Label>
            <TextArea
              id="exceptional-rationale"
              rows={4}
              value={exceptionalReason}
              onChange={(e) => {
                setExceptionalReason(e.target.value);
                if (exceptionalError) setExceptionalError(null);
              }}
              onBlur={() => setExceptionalTouched(true)}
              placeholder="Example: Strong prior embedded imaging lab work and relevant coursework compensate for the missing prerequisite."
              aria-describedby={
                exceptionalError ? "exceptional-rationale-error" : undefined
              }
              className="w-full"
            />
            {exceptionalError ? (
              <p
                id="exceptional-rationale-error"
                role="alert"
                className="text-xs font-medium text-[var(--status-danger-fg)]"
              >
                {exceptionalError}
              </p>
            ) : null}
          </div>
        </div>
      </AppModal>

      {/* Over-Capacity Override Confirmation */}
      <ConfirmActionDialog
        isOpen={overCapacityDialog.isOpen}
        onOpenChange={(open) => {
          overCapacityDialog.setOpen(open);
          if (!open) setPendingOverride(null);
        }}
        title="All openings are already filled"
        consequence={`${posting.title} currently has ${posting.filledCount} of ${posting.openings} openings filled. Confirm if you want to accept ${app.studentName} over capacity anyway.`}
        confirmLabel="Accept over capacity"
        intent="warning"
        onConfirm={async () => {
          if (!pendingOverride) return;
          await runAccept(pendingOverride);
          setPendingOverride(null);
        }}
      />

      {/* Decline Confirmation */}
      <ConfirmActionDialog
        isOpen={declineDialog.isOpen}
        onOpenChange={declineDialog.setOpen}
        title={`Decline ${app.studentName}?`}
        consequence="The student will be notified politely. You can optionally include a brief note."
        confirmLabel="Decline application"
        intent="danger"
        reasonOptional
        reasonLabel="Optional note for the student"
        reasonPlaceholder="For example: Capacity is full this semester, consider applying again next term."
        onConfirm={handleDecline}
      />
    </div>
  );
}
