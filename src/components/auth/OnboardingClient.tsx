"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Lock } from "lucide-react";
import { AppButton } from "@/components/ui/AppButton";
import { AppSelect } from "@/components/ui/AppSelect";
import { AppSkillMultiSelect } from "@/components/ui/AppSkillMultiSelect";
import { InlineHelpPopover } from "@/components/ui/InlineHelpPopover";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { notifyToast } from "@/components/ui/ToastRegion";
import { IUB_CSE_CORE_CREDITS_COURSES } from "@/lib/data/seed-fixtures";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { mapUserError } from "@/lib/errors/user-messages";
import type { SessionUser } from "@/lib/types/domain";
import { cn } from "@/lib/utils";
import { validateGitHubUrl, validateLinkedInUrl } from "@/lib/validators/url";

const SEMESTER_OPTIONS = Array.from({ length: 12 }, (_, idx) => {
  const num = idx + 1;
  return {
    id: String(num),
    label: `Semester ${num}`,
  };
});

const HOURS_OPTIONS = [
  { id: "6", label: "6 hours / week", description: "Light volunteer or exploration pace" },
  { id: "8", label: "8 hours / week", description: "Standard single-course research pace" },
  { id: "10", label: "10 hours / week", description: "Recommended for most RA and thesis tracks" },
  { id: "12", label: "12 hours / week", description: "Active Senior Project or paid RA pace" },
  { id: "15", label: "15+ hours / week", description: "Intensive lab or publication sprint" },
];

export interface OnboardingClientProps {
  isDemoMode?: boolean;
  sessionUser?: SessionUser | null;
}

export function OnboardingClient({
  isDemoMode = true,
  sessionUser = null,
}: OnboardingClientProps) {
  const router = useRouter();
  const { snapshot, repository } = useDemoStore();
  const existingProfile = isDemoMode
    ? snapshot.studentProfiles["user-student-tahsin"]
    : undefined;
  const cgpaInputRef = useRef<HTMLInputElement | null>(null);

  const [semester, setSemester] = useState(
    String(existingProfile?.semesterNumber ?? (isDemoMode ? 9 : 1))
  );
  const [cgpaInput, setCgpaInput] = useState(
    existingProfile ? existingProfile.cgpa.toFixed(2) : isDemoMode ? "3.74" : ""
  );
  const [hoursPerWeek, setHoursPerWeek] = useState(
    String(existingProfile?.hoursPerWeek ?? (isDemoMode ? 12 : 8))
  );
  const [selectedSkillIds, setSelectedSkillIds] = useState<string[]>(
    existingProfile?.skillIds ??
      (isDemoMode ? ["skill-python", "skill-pytorch", "skill-cv"] : [])
  );
  const [selectedCourses, setSelectedCourses] = useState<string[]>(
    existingProfile?.completedCourses ??
      (isDemoMode ? ["CSE 203", "CSE 317", "CSE 425"] : [])
  );
  const [cvUrl, setCvUrl] = useState(existingProfile?.cvUrl ?? "");
  const [githubUrl, setGithubUrl] = useState(existingProfile?.githubUrl ?? "");
  const [linkedinUrl, setLinkedinUrl] = useState(
    existingProfile?.linkedinUrl ?? ""
  );
  const [touchedCgpa, setTouchedCgpa] = useState(false);
  const [touchedSkills, setTouchedSkills] = useState(false);
  const [touchedGithub, setTouchedGithub] = useState(false);
  const [touchedLinkedin, setTouchedLinkedin] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const parsedCgpa = Number(cgpaInput);
  const cgpaInvalid =
    cgpaInput.trim() === "" ||
    Number.isNaN(parsedCgpa) ||
    parsedCgpa < 0 ||
    parsedCgpa > 4;

  const cgpaError =
    touchedCgpa && cgpaInvalid
      ? "Enter a valid CGPA between 0.00 and 4.00 (for example, 3.65)."
      : undefined;

  const skillsError =
    touchedSkills && selectedSkillIds.length === 0
      ? "Choose at least one skill so postings can calculate your eligibility match."
      : undefined;

  const githubError =
    touchedGithub && githubUrl.trim()
      ? (() => {
          const check = validateGitHubUrl(githubUrl);
          return check.ok ? undefined : check.message;
        })()
      : undefined;

  const linkedinError =
    touchedLinkedin && linkedinUrl.trim()
      ? (() => {
          const check = validateLinkedInUrl(linkedinUrl);
          return check.ok ? undefined : check.message;
        })()
      : undefined;

  function toggleCourse(code: string) {
    setSelectedCourses((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setTouchedCgpa(true);
    setTouchedSkills(true);
    setTouchedGithub(true);
    setTouchedLinkedin(true);
    setSubmitError(null);

    if (cgpaInvalid) {
      cgpaInputRef.current?.focus();
      return;
    }

    if (selectedSkillIds.length === 0) {
      return;
    }

    const githubCheck = githubUrl.trim()
      ? validateGitHubUrl(githubUrl)
      : { ok: true as const, url: undefined };
    const linkedinCheck = linkedinUrl.trim()
      ? validateLinkedInUrl(linkedinUrl)
      : { ok: true as const, url: undefined };
    if (!githubCheck.ok || !linkedinCheck.ok) {
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        semesterNumber: Number(semester),
        cgpa: Number(parsedCgpa.toFixed(2)),
        hoursPerWeek: Number(hoursPerWeek),
        skillIds: selectedSkillIds,
        completedCourses: selectedCourses,
        researchInterests: existingProfile?.researchInterests ?? [],
        cvUrl: cvUrl.trim() || undefined,
        githubUrl: githubCheck.url,
        linkedinUrl: linkedinCheck.url,
      };

      if (!isDemoMode) {
        const res = await fetch("/api/onboarding", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => null)) as {
            message?: string;
            code?: string;
          } | null;
          throw Object.assign(
            new Error(data?.message ?? "Could not save onboarding profile."),
            { status: res.status, code: data?.code }
          );
        }
      } else {
        await repository.updateStudentOnboarding("user-student-tahsin", {
          ...payload,
          researchInterests: existingProfile?.researchInterests ?? [
            "Medical Imaging",
            "Bangla NLP",
          ],
        });
        await repository.switchDemoRole("student");
      }

      notifyToast("Profile setup complete", {
        description:
          "Your skills, CGPA, and courses are now used to verify posting criteria.",
        variant: "success",
      });
      router.push("/student");
    } catch (error) {
      const mapped = mapUserError(error);
      setSubmitError(`${mapped.title} ${mapped.action}`);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-5 py-10 sm:px-8 lg:py-14">
      <div className="space-y-2 pb-6">
        <h1 className="font-heading text-[length:var(--text-page-title)] font-semibold leading-tight text-[var(--ink-primary)]">
          Complete your CSE student research profile
        </h1>
        <p className="max-w-[62ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
          We use these academic details to calculate transparent criteria matches on every posting and attach your snapshot automatically when you apply.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="rb-card space-y-6 p-6 sm:p-8">
        {/* Verified locked Student ID block */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Lock className="size-4 text-[var(--accent-primary)]" strokeWidth={1.75} aria-hidden="true" />
              <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                Auto-extracted Student ID
              </span>
              <InlineHelpPopover
                title="Why your ID is locked"
                body="Numeric @iub.edu.bd Google accounts verify your 7-digit student ID directly from institutional sign-in so faculty can trust application records."
              />
            </div>
            <p className="font-mono-id text-lg font-semibold text-[var(--ink-primary)]">
              {!isDemoMode && sessionUser
                ? sessionUser.iubId ?? "Verified"
                : "2111471"}{" "}
              <span className="text-xs font-normal text-[var(--ink-muted)]">
                (
                {!isDemoMode && sessionUser
                  ? sessionUser.email
                  : "2111471@iub.edu.bd"}
                )
              </span>
            </p>
          </div>
          <StatusBadge status="confirmed" labelOverride="Verified from Google" />
        </div>

        {/* Semester, CGPA, Weekly Hours */}
        <div className="grid gap-4 sm:grid-cols-3">
          <AppSelect
            label="Current semester"
            options={SEMESTER_OPTIONS}
            value={semester}
            onChange={setSemester}
            isRequired
          />

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="onboarding-cgpa"
              className="text-sm font-medium text-[var(--ink-primary)]"
            >
              Current CGPA <span className="text-[var(--status-danger-fg)]">*</span>
            </label>
            <input
              ref={cgpaInputRef}
              id="onboarding-cgpa"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={cgpaInput}
              onChange={(e) => {
                const cleaned = e.target.value.replace(/[^0-9.]/g, "");
                setCgpaInput(cleaned);
              }}
              onBlur={() => setTouchedCgpa(true)}
              aria-invalid={Boolean(cgpaError)}
              aria-describedby={cgpaError ? "onboarding-cgpa-error" : "onboarding-cgpa-hint"}
              className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 font-mono-id text-sm text-[var(--ink-primary)]"
            />
            {cgpaError ? (
              <p
                id="onboarding-cgpa-error"
                role="alert"
                className="text-xs text-[var(--status-danger-fg)]"
              >
                {cgpaError}
              </p>
            ) : (
              <p id="onboarding-cgpa-hint" className="text-xs text-[var(--ink-muted)]">
                Scale 0.00 to 4.00
              </p>
            )}
          </div>

          <AppSelect
            label="Weekly availability"
            options={HOURS_OPTIONS}
            value={hoursPerWeek}
            onChange={setHoursPerWeek}
            isRequired
          />
        </div>

        {/* Curated Skills Multi-Select with bound FieldError */}
        <AppSkillMultiSelect
          label="Technical & research skills"
          options={snapshot.skills}
          selectedIds={selectedSkillIds}
          onChange={(next) => {
            setSelectedSkillIds(next);
            setTouchedSkills(true);
          }}
          errorMessage={skillsError}
          description="Search by name or shorthand alias (such as ML, CV, NLP, HCI, or SQL). Adding at least 3 skills unlocks accurate posting matches."
        />

        {/* Completed IUB CSE Courses grouped cleanly with titles always visible on mobile */}
        <fieldset className="space-y-4">
          <legend className="text-sm font-medium text-[var(--ink-primary)]">
            Completed IUB CSE courses (optional, improves prerequisite verification)
          </legend>

          <div className="grid gap-2 sm:grid-cols-2">
            {IUB_CSE_CORE_CREDITS_COURSES.map((course) => {
              const checked = selectedCourses.includes(course.code);
              return (
                <button
                  key={course.code}
                  type="button"
                  aria-pressed={checked}
                  onClick={() => toggleCourse(course.code)}
                  className={cn(
                    "flex min-h-[44px] items-center justify-between gap-2 rounded-[var(--radius-control)] border px-3 py-2 text-left text-xs font-medium transition-colors duration-150",
                    checked
                      ? "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]"
                      : "border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
                  )}
                >
                  <span className="min-w-0">
                    <span className="font-mono-id font-semibold text-[var(--ink-primary)]">
                      {course.displayCode ?? course.code}
                    </span>{" "}
                    <span>{course.title}</span>
                  </span>
                  {checked ? (
                    <Check className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Optional CV, GitHub, and LinkedIn */}
        <div className="space-y-4 border-t border-[var(--border-default)] pt-5">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
              CV &amp; portfolio links (optional)
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Share your resume/CV, GitHub, or LinkedIn now, or add them later from your Profile page.
            </p>
          </div>

          <div className="grid gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="onboarding-cv-url"
                className="text-sm font-medium text-[var(--ink-primary)]"
              >
                CV / Resume link (optional)
              </label>
              <input
                id="onboarding-cv-url"
                type="text"
                value={cvUrl}
                onChange={(e) => setCvUrl(e.target.value)}
                placeholder="https://drive.google.com/file/d/.../view"
                className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="onboarding-github-url"
                  className="text-sm font-medium text-[var(--ink-primary)]"
                >
                  GitHub profile (optional)
                </label>
                <input
                  id="onboarding-github-url"
                  type="url"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  onBlur={() => setTouchedGithub(true)}
                  placeholder="https://github.com/username"
                  aria-invalid={Boolean(githubError)}
                  aria-describedby={githubError ? "onboarding-github-error" : undefined}
                  className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
                />
                {githubError ? (
                  <p
                    id="onboarding-github-error"
                    role="alert"
                    className="text-xs text-[var(--status-danger-fg)]"
                  >
                    {githubError}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="onboarding-linkedin-url"
                  className="text-sm font-medium text-[var(--ink-primary)]"
                >
                  LinkedIn profile (optional)
                </label>
                <input
                  id="onboarding-linkedin-url"
                  type="url"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  onBlur={() => setTouchedLinkedin(true)}
                  placeholder="https://linkedin.com/in/username"
                  aria-invalid={Boolean(linkedinError)}
                  aria-describedby={linkedinError ? "onboarding-linkedin-error" : undefined}
                  className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
                />
                {linkedinError ? (
                  <p
                    id="onboarding-linkedin-error"
                    role="alert"
                    className="text-xs text-[var(--status-danger-fg)]"
                  >
                    {linkedinError}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {submitError ? (
          <div
            role="alert"
            className="rounded-[var(--radius-control)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-fg)]"
          >
            {submitError}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-default)] pt-5">
          <Link
            href="/signin"
            className="inline-flex min-h-[44px] items-center text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:underline"
          >
            Back to sign in
          </Link>

          <AppButton
            type="submit"
            variant="primary"
            isLoading={isSaving}
            loadingLabel="Saving profile..."
            rightIcon={<ArrowRight className="size-4" strokeWidth={1.75} />}
          >
            Save and open Student dashboard
          </AppButton>
        </div>
      </form>
    </div>
  );
}
