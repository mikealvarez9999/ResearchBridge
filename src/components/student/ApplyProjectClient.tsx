"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  SearchX,
  Send,
  UserCheck,
} from "lucide-react";
import { Description, Input, Label, TextArea } from "@heroui/react";
import { EligibilityBreakdownCard } from "@/components/patterns/EligibilityBreakdownCard";
import { EmptyStateCard } from "@/components/patterns/EmptyStateCard";
import { StatusTimeline } from "@/components/patterns/StatusTimeline";
import { AppButton } from "@/components/ui/AppButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { notifyToast } from "@/components/ui/ToastRegion";
import { buildApplicationTimelineSteps } from "@/lib/applications/timeline";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { evaluateEligibility } from "@/lib/eligibility/evaluate";
import { mapUserError } from "@/lib/errors/user-messages";
import { formatFullDate, formatPostingTypeLabel } from "@/lib/format";
import type { Application } from "@/lib/types/domain";
import { validateSafeHttpsUrl } from "@/lib/validators/url";

export interface ApplyProjectClientProps {
  postingId: string;
}

const ACTIVE_APPLICATION_STATUSES = new Set<Application["status"]>([
  "submitted",
  "under_review",
  "shortlisted",
  "accepted",
]);

export function ApplyProjectClient({ postingId }: ApplyProjectClientProps) {
  const { snapshot, repository, resolveRoleUserId, sessionUser } = useDemoStore();
  const studentId = resolveRoleUserId("student");
  const user = snapshot.users.find((u) => u.id === studentId);
  const profile = snapshot.studentProfiles[studentId];
  const posting = snapshot.postings.find((p) => p.id === postingId) ?? null;

  const existingActiveApplication = useMemo(
    () =>
      snapshot.applications.find(
        (a) =>
          a.studentId === studentId &&
          a.postingId === postingId &&
          ACTIVE_APPLICATION_STATUSES.has(a.status)
      ) ?? null,
    [snapshot.applications, studentId, postingId]
  );

  const skillLabels = useMemo(
    () => Object.fromEntries(snapshot.skills.map((s) => [s.id, s.label])),
    [snapshot.skills]
  );

  const [motivation, setMotivation] = useState("");
  const [relevantExperience, setRelevantExperience] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState(profile?.cvUrl ?? "");
  const [hoursInput, setHoursInput] = useState(
    String(profile?.hoursPerWeek ?? 10)
  );
  const [committed, setCommitted] = useState(false);

  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedApplication, setSubmittedApplication] =
    useState<Application | null>(null);

  const parsedHours = Number(hoursInput);
  const effectiveHours =
    !Number.isNaN(parsedHours) &&
    Number.isInteger(parsedHours) &&
    parsedHours >= 1 &&
    parsedHours <= 40
      ? parsedHours
      : (profile?.hoursPerWeek ?? 0);

  const eligibility = useMemo(() => {
    if (!posting) return null;
    return evaluateEligibility(
      {
        cgpa: profile?.cgpa ?? 0,
        hoursPerWeek: effectiveHours,
        completedCourses: profile?.completedCourses ?? [],
        skillIds: profile?.skillIds ?? [],
      },
      posting,
      skillLabels
    );
  }, [posting, profile, effectiveHours, skillLabels]);

  const motivationError = useMemo(() => {
    if (!touched.motivation) return undefined;
    if (motivation.trim().length < 20) {
      return `Write at least 20 characters explaining your interest (${motivation.trim().length}/20).`;
    }
    return undefined;
  }, [touched.motivation, motivation]);

  const experienceError = useMemo(() => {
    if (!touched.relevantExperience) return undefined;
    if (relevantExperience.trim().length < 15) {
      return `Write at least 15 characters describing relevant coursework or projects (${relevantExperience.trim().length}/15).`;
    }
    return undefined;
  }, [touched.relevantExperience, relevantExperience]);

  const portfolioError = useMemo(() => {
    if (!touched.portfolioUrl) return undefined;
    const trimmed = portfolioUrl.trim();
    if (!trimmed) return undefined;
    const check = validateSafeHttpsUrl(trimmed);
    return check.ok ? undefined : check.message;
  }, [touched.portfolioUrl, portfolioUrl]);

  const hoursError = useMemo(() => {
    if (!touched.hoursPerWeek) return undefined;
    if (
      hoursInput.trim() === "" ||
      Number.isNaN(parsedHours) ||
      !Number.isInteger(parsedHours) ||
      parsedHours < 1 ||
      parsedHours > 40
    ) {
      return "Enter a whole number of weekly hours between 1 and 40.";
    }
    return undefined;
  }, [touched.hoursPerWeek, hoursInput, parsedHours]);

  const commitmentError = useMemo(() => {
    if (!touched.committed) return undefined;
    if (!committed) {
      return "Confirm that you can commit to the stated weekly hours before submitting.";
    }
    return undefined;
  }, [touched.committed, committed]);

  if (!posting || !eligibility) {
    return (
      <div className="space-y-6">
        <Link
          href="/student/browse"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:underline"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Back to browse postings</span>
        </Link>

        <EmptyStateCard
          icon={<SearchX className="size-5" strokeWidth={1.75} />}
          title="We could not find that project posting"
          description="This posting may have been closed or removed. Browse open CSE research opportunities to find another match."
          actionLabel="Browse open projects"
          actionHref="/student/browse"
        />
      </div>
    );
  }

  if (!submittedApplication && posting.status !== "open") {
    return (
      <div className="space-y-6">
        <Link
          href={`/student/projects/${posting.id}`}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:underline"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Back to project details</span>
        </Link>

        <h1 className="font-heading text-[length:var(--text-page-title)] font-semibold text-[var(--ink-primary)]">
          Apply to {posting.title}
        </h1>

        <EmptyStateCard
          icon={<AlertTriangle className="size-5" strokeWidth={1.75} />}
          title="This project is no longer accepting applications"
          description={`"${posting.title}" is currently marked as ${posting.status}. Browse other open IUB CSE research postings to apply.`}
          actionLabel="Browse open projects"
          actionHref="/student/browse"
          secondaryLabel="View project details"
          secondaryHref={`/student/projects/${posting.id}`}
        />
      </div>
    );
  }

  if (submittedApplication) {
    const timelineSteps = buildApplicationTimelineSteps(submittedApplication);

    return (
      <div className="space-y-6">
        <section className="rb-card space-y-5 p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-fg)]">
                <CheckCircle2 className="size-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <h1 className="font-heading text-[length:var(--text-page-title)] font-semibold text-[var(--ink-primary)]">
                  Application submitted
                </h1>
                <p className="text-sm text-[var(--ink-secondary)]">
                  Your application for{" "}
                  <span className="font-semibold text-[var(--ink-primary)]">
                    {posting.title}
                  </span>{" "}
                  has been sent to {posting.facultyName}.
                </p>
              </div>
            </div>
            <StatusBadge status={submittedApplication.status} size="md" />
          </div>

          <div className="rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4 sm:p-5">
            <h2 className="mb-4 text-sm font-semibold text-[var(--ink-primary)]">
              What happens next
            </h2>
            <StatusTimeline steps={timelineSteps} />
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <Link
              href="/student/applications"
              className="inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-medium text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
            >
              <span>View my applications</span>
              <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
            <Link
              href="/student/browse"
              className="inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
            >
              Browse more projects
            </Link>
          </div>
        </section>
      </div>
    );
  }

  if (existingActiveApplication) {
    return (
      <div className="space-y-6">
        <Link
          href={`/student/projects/${posting.id}`}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:underline"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Back to project details</span>
        </Link>

        <h1 className="font-heading text-[length:var(--text-page-title)] font-semibold text-[var(--ink-primary)]">
          Apply to {posting.title}
        </h1>

        <EmptyStateCard
          icon={<ClipboardCheck className="size-5" strokeWidth={1.75} />}
          title="You already have an active application for this posting"
          description={`Your application to "${posting.title}" is currently ${existingActiveApplication.status.replace(/_/g, " ")}. You can track its progress or withdraw it from your Applications page.`}
          actionLabel="Track my applications"
          actionHref="/student/applications"
          secondaryLabel="Browse other projects"
          secondaryHref="/student/browse"
        />
      </div>
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!posting) return;

    setSubmitError(null);
    setTouched({
      motivation: true,
      relevantExperience: true,
      portfolioUrl: true,
      hoursPerWeek: true,
      committed: true,
    });

    const trimmedMotivation = motivation.trim();
    const trimmedExperience = relevantExperience.trim();
    const trimmedPortfolio = portfolioUrl.trim();
    const portfolioValidation = trimmedPortfolio
      ? validateSafeHttpsUrl(trimmedPortfolio)
      : { ok: true as const, url: "", host: "" };

    const hoursValid =
      hoursInput.trim() !== "" &&
      !Number.isNaN(parsedHours) &&
      Number.isInteger(parsedHours) &&
      parsedHours >= 1 &&
      parsedHours <= 40;

    if (
      trimmedMotivation.length < 20 ||
      trimmedExperience.length < 15 ||
      !portfolioValidation.ok ||
      !hoursValid ||
      !committed
    ) {
      setSubmitError(
        "Review the highlighted fields above before submitting your application."
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await repository.submitApplication({
        postingId: posting.id,
        studentId,
        motivation: trimmedMotivation,
        relevantExperience: trimmedExperience,
        portfolioUrl: trimmedPortfolio ? portfolioValidation.url : undefined,
        hoursPerWeek: parsedHours,
      });

      setSubmittedApplication(created);
      notifyToast("Application submitted", {
        description: `${posting.facultyName} has been notified about your application.`,
        variant: "success",
      });
    } catch (error) {
      const mapped = mapUserError(error);
      setSubmitError(`${mapped.title} ${mapped.action}`);
      notifyToast(mapped.title, {
        description: mapped.action,
        variant: "danger",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  const studentSkills = (profile?.skillIds ?? []).map(
    (id) => skillLabels[id] ?? id
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/student/projects/${posting.id}`}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:underline"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Back to project details</span>
        </Link>
        <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
          <span>{formatPostingTypeLabel(posting.type)}</span>
          <span aria-hidden="true">/</span>
          <span>Apply by {formatFullDate(posting.applyBy)}</span>
        </div>
      </div>

      <header className="space-y-1.5">
        <h1 className="font-heading text-[length:var(--text-page-title)] font-semibold leading-tight text-[var(--ink-primary)]">
          Apply to {posting.title}
        </h1>
        <p className="text-sm text-[var(--ink-secondary)]">
          Supervised by{" "}
          <span className="font-semibold text-[var(--ink-primary)]">
            {posting.facultyName}
          </span>{" "}
          ({posting.facultyDesignation})
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.55fr)_360px]">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rb-card space-y-6 p-5 sm:p-7"
        >
          {/* Auto-attached student profile preview */}
          <section
            aria-label="Attached student profile"
            className="rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <UserCheck
                  className="size-4 text-[var(--accent-primary)]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                  Auto-attached academic profile
                </h2>
              </div>
              <Link
                href="/student/profile"
                className="inline-flex min-h-[44px] md:min-h-[36px] items-center text-xs font-semibold text-[var(--accent-primary)] hover:underline"
              >
                Update profile
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              <div>
                <span className="text-[var(--ink-muted)]">Student</span>
                <p className="mt-0.5 font-medium text-[var(--ink-primary)]">
                  {user?.name ?? sessionUser?.name ?? "Student"}
                </p>
              </div>
              <div>
                <span className="text-[var(--ink-muted)]">IUB ID</span>
                <p className="font-mono-id mt-0.5 font-medium text-[var(--ink-primary)]">
                  {profile?.iubId ?? user?.iubId ?? sessionUser?.iubId ?? "Pending"}
                </p>
              </div>
              <div>
                <span className="text-[var(--ink-muted)]">CGPA</span>
                <p className="mt-0.5 font-medium text-[var(--ink-primary)]">
                  {profile ? profile.cgpa.toFixed(2) : "Not set"}
                </p>
              </div>
              <div>
                <span className="text-[var(--ink-muted)]">Semester</span>
                <p className="mt-0.5 font-medium text-[var(--ink-primary)]">
                  {profile ? `Semester ${profile.semesterNumber}` : "Not set"}
                </p>
              </div>
            </div>

            <div className="space-y-2 border-t border-[var(--border-default)] pt-3 text-xs">
              <div>
                <span className="font-medium text-[var(--ink-secondary)]">
                  Skills:{" "}
                </span>
                <span className="text-[var(--ink-primary)]">
                  {studentSkills.length > 0
                    ? studentSkills.join(", ")
                    : "None listed yet"}
                </span>
              </div>
              <div>
                <span className="font-medium text-[var(--ink-secondary)]">
                  Completed courses:{" "}
                </span>
                <span className="text-[var(--ink-primary)]">
                  {profile && profile.completedCourses.length > 0
                    ? profile.completedCourses.join(", ")
                    : "None listed yet"}
                </span>
              </div>
            </div>
          </section>

          {submitError ? (
            <div
              role="alert"
              className="rounded-[var(--radius-control)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-fg)]"
            >
              {submitError}
            </div>
          ) : null}

          {/* Motivation */}
          <div className="flex flex-col gap-1.5">
            <Label
              htmlFor="apply-motivation"
              isRequired
              isInvalid={Boolean(motivationError)}
            >
              Why are you interested in this project?
            </Label>
            <TextArea
              id="apply-motivation"
              value={motivation}
              onChange={(e) => setMotivation(e.target.value)}
              onBlur={() =>
                setTouched((prev) => ({ ...prev, motivation: true }))
              }
              rows={4}
              placeholder="Explain what draws you to this research problem and what you hope to contribute..."
              aria-invalid={Boolean(motivationError)}
              aria-describedby={
                motivationError
                  ? "apply-motivation-error"
                  : "apply-motivation-help"
              }
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] p-3 text-sm text-[var(--ink-primary)]"
            />
            {motivationError ? (
              <p
                id="apply-motivation-error"
                role="alert"
                className="text-xs text-[var(--status-danger-fg)]"
              >
                {motivationError}
              </p>
            ) : (
              <Description
                id="apply-motivation-help"
                className="text-xs text-[var(--ink-muted)]"
              >
                Minimum 20 characters. Mention specific methods, papers, or goals that interest you.
              </Description>
            )}
          </div>

          {/* Relevant experience */}
          <div className="flex flex-col gap-1.5">
            <Label
              htmlFor="apply-experience"
              isRequired
              isInvalid={Boolean(experienceError)}
            >
              Relevant coursework, labs, or technical experience
            </Label>
            <TextArea
              id="apply-experience"
              value={relevantExperience}
              onChange={(e) => setRelevantExperience(e.target.value)}
              onBlur={() =>
                setTouched((prev) => ({ ...prev, relevantExperience: true }))
              }
              rows={3}
              placeholder="Describe relevant CSE lab projects, datasets, tools, or prior research..."
              aria-invalid={Boolean(experienceError)}
              aria-describedby={
                experienceError
                  ? "apply-experience-error"
                  : "apply-experience-help"
              }
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] p-3 text-sm text-[var(--ink-primary)]"
            />
            {experienceError ? (
              <p
                id="apply-experience-error"
                role="alert"
                className="text-xs text-[var(--status-danger-fg)]"
              >
                {experienceError}
              </p>
            ) : (
              <Description
                id="apply-experience-help"
                className="text-xs text-[var(--ink-muted)]"
              >
                Minimum 15 characters. Highlight concrete deliverables or tools you have used.
              </Description>
            )}
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {/* Portfolio / CV URL */}
            <div className="flex flex-col gap-1.5">
              <Label
                htmlFor="apply-portfolio-url"
                isInvalid={Boolean(portfolioError)}
              >
                Portfolio, GitHub, or CV link (optional)
              </Label>
              <Input
                id="apply-portfolio-url"
                type="url"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                onBlur={() =>
                  setTouched((prev) => ({ ...prev, portfolioUrl: true }))
                }
                placeholder="https://github.com/username/project"
                aria-invalid={Boolean(portfolioError)}
                aria-describedby={
                  portfolioError
                    ? "apply-portfolio-error"
                    : "apply-portfolio-help"
                }
                className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm text-[var(--ink-primary)]"
              />
              {portfolioError ? (
                <p
                  id="apply-portfolio-error"
                  role="alert"
                  className="text-xs text-[var(--status-danger-fg)]"
                >
                  {portfolioError}
                </p>
              ) : (
                <Description
                  id="apply-portfolio-help"
                  className="text-xs text-[var(--ink-muted)]"
                >
                  Pre-filled from your profile CV link when available. Must start with https://.
                </Description>
              )}
            </div>

            {/* Hours per week */}
            <div className="flex flex-col gap-1.5">
              <Label
                htmlFor="apply-hours"
                isRequired
                isInvalid={Boolean(hoursError)}
              >
                Weekly hours you can commit
              </Label>
              <Input
                id="apply-hours"
                type="number"
                min={1}
                max={40}
                step={1}
                value={hoursInput}
                onChange={(e) => setHoursInput(e.target.value)}
                onBlur={() =>
                  setTouched((prev) => ({ ...prev, hoursPerWeek: true }))
                }
                aria-invalid={Boolean(hoursError)}
                aria-describedby={
                  hoursError ? "apply-hours-error" : "apply-hours-help"
                }
                className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm text-[var(--ink-primary)]"
              />
              {hoursError ? (
                <p
                  id="apply-hours-error"
                  role="alert"
                  className="text-xs text-[var(--status-danger-fg)]"
                >
                  {hoursError}
                </p>
              ) : (
                <Description
                  id="apply-hours-help"
                  className="text-xs text-[var(--ink-muted)]"
                >
                  This posting expects {posting.hoursPerWeek} hrs/week ({posting.duration}).
                </Description>
              )}
            </div>
          </div>

          {/* Commitment checkbox */}
          <div className="space-y-1.5 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-3.5">
            <label
              htmlFor="apply-commitment"
              className="flex min-h-[44px] cursor-pointer items-start gap-3 text-sm text-[var(--ink-primary)]"
            >
              <input
                id="apply-commitment"
                type="checkbox"
                checked={committed}
                onChange={(e) => {
                  setCommitted(e.target.checked);
                  setTouched((prev) => ({ ...prev, committed: true }));
                }}
                aria-invalid={Boolean(commitmentError)}
                className="mt-1 size-5 shrink-0 rounded border-[var(--border-strong)] accent-[var(--accent-primary)]"
              />
              <span className="leading-relaxed">
                I confirm that my attached IUB academic record is accurate and that I can commit to{" "}
                <span className="font-semibold">
                  {effectiveHours} hrs/week
                </span>{" "}
                for {posting.duration} if selected.
              </span>
            </label>
            {commitmentError ? (
              <p className="pl-8 text-xs text-[var(--status-danger-fg)]">
                {commitmentError}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-4 border-t border-[var(--border-default)] pt-4">
            <AppButton
              type="submit"
              isLoading={isSubmitting}
              loadingLabel="Submitting..."
              leftIcon={<Send className="size-4" strokeWidth={1.75} />}
            >
              Submit application
            </AppButton>
            <Link
              href={`/student/projects/${posting.id}`}
              className="inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
            >
              Cancel
            </Link>
          </div>
        </form>

        {/* Live Eligibility Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-20 lg:h-fit">
          <EligibilityBreakdownCard result={eligibility} viewer="student" />

          {eligibility.tier !== "eligible" ? (
            <div
              role="note"
              className="rounded-[var(--radius-card)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-4 text-xs leading-relaxed text-[var(--status-warning-fg)] space-y-2"
            >
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Exceptional Enrolment notice</span>
              </div>
              <p>
                Your profile currently misses{" "}
                {eligibility.missingRequired.length === 1
                  ? "one posted criterion"
                  : `${eligibility.missingRequired.length} posted criteria`}
                :
              </p>
              <ul className="list-disc space-y-1 pl-4">
                {eligibility.missingRequired.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <p>
                You can still submit this application for faculty{" "}
                <strong>Exceptional Enrolment</strong> consideration. Use your
                motivation and relevant experience above to explain your readiness.
              </p>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
