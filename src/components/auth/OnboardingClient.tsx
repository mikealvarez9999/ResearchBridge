"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Lock } from "lucide-react";
import { AppButton } from "@/components/ui/AppButton";
import { AppSelect } from "@/components/ui/AppSelect";
import { AppSkillMultiSelect } from "@/components/ui/AppSkillMultiSelect";
import { InlineHelpPopover } from "@/components/ui/InlineHelpPopover";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { notifyToast } from "@/components/ui/ToastRegion";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { mapUserError } from "@/lib/errors/user-messages";
import { cn } from "@/lib/utils";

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

export function OnboardingClient() {
  const router = useRouter();
  const { snapshot, repository } = useDemoStore();
  const existingProfile = snapshot.studentProfiles["user-student-tahsin"];

  const [semester, setSemester] = useState(
    String(existingProfile?.semesterNumber ?? 9)
  );
  const [cgpaInput, setCgpaInput] = useState(
    existingProfile ? existingProfile.cgpa.toFixed(2) : "3.74"
  );
  const [hoursPerWeek, setHoursPerWeek] = useState(
    String(existingProfile?.hoursPerWeek ?? 12)
  );
  const [selectedSkillIds, setSelectedSkillIds] = useState<string[]>(
    existingProfile?.skillIds ?? ["skill-python", "skill-pytorch", "skill-cv"]
  );
  const [selectedCourses, setSelectedCourses] = useState<string[]>(
    existingProfile?.completedCourses ?? ["CSE 203", "CSE 317", "CSE 425"]
  );
  const [touchedCgpa, setTouchedCgpa] = useState(false);
  const [touchedSkills, setTouchedSkills] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const parsedCgpa = Number(cgpaInput);
  const cgpaError =
    touchedCgpa &&
    (cgpaInput.trim() === "" ||
      Number.isNaN(parsedCgpa) ||
      parsedCgpa < 0 ||
      parsedCgpa > 4)
      ? "Enter a valid CGPA between 0.00 and 4.00 (for example, 3.65)."
      : undefined;

  const skillsError =
    touchedSkills && selectedSkillIds.length === 0
      ? "Choose at least one skill so postings can calculate your eligibility match."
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
    setSubmitError(null);

    if (
      cgpaInput.trim() === "" ||
      Number.isNaN(parsedCgpa) ||
      parsedCgpa < 0 ||
      parsedCgpa > 4 ||
      selectedSkillIds.length === 0
    ) {
      return;
    }

    setIsSaving(true);
    try {
      await repository.updateStudentOnboarding("user-student-tahsin", {
        semesterNumber: Number(semester),
        cgpa: Number(parsedCgpa.toFixed(2)),
        hoursPerWeek: Number(hoursPerWeek),
        skillIds: selectedSkillIds,
        completedCourses: selectedCourses,
        researchInterests: existingProfile?.researchInterests ?? [
          "Medical Imaging",
          "Bangla NLP",
        ],
      });
      await repository.switchDemoRole("student");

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
        {/* Verified locked IUB ID block */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Lock className="size-4 text-[var(--accent-primary)]" strokeWidth={1.75} aria-hidden="true" />
              <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                Auto-extracted IUB Student ID
              </span>
              <InlineHelpPopover
                title="Why your IUB ID is locked"
                body="Numeric @iub.edu.bd Google accounts verify your 7-digit student ID directly from institutional sign-in so faculty can trust application records."
              />
            </div>
            <p className="font-mono-id text-lg font-semibold text-[var(--ink-primary)]">
              2111471{" "}
              <span className="text-xs font-normal text-[var(--ink-muted)]">
                (2111471@iub.edu.bd)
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
              id="onboarding-cgpa"
              type="number"
              step="0.01"
              min="0"
              max="4"
              inputMode="decimal"
              value={cgpaInput}
              onChange={(e) => setCgpaInput(e.target.value)}
              onBlur={() => setTouchedCgpa(true)}
              aria-invalid={Boolean(cgpaError)}
              aria-describedby={cgpaError ? "onboarding-cgpa-error" : "onboarding-cgpa-hint"}
              className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 font-mono-id text-sm tabular-nums text-[var(--ink-primary)]"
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

        {/* Curated Skills Multi-Select */}
        <div className="space-y-1.5">
          <AppSkillMultiSelect
            label="Technical & research skills"
            options={snapshot.skills}
            selectedIds={selectedSkillIds}
            onChange={(next) => {
              setSelectedSkillIds(next);
              setTouchedSkills(true);
            }}
            description="Search by name or shorthand alias (such as ML, CV, NLP, HCI, or SQL). Adding at least 3 skills unlocks accurate posting matches."
          />
          {skillsError ? (
            <p role="alert" className="text-xs text-[var(--status-danger-fg)]">
              {skillsError}
            </p>
          ) : null}
        </div>

        {/* Completed IUB CSE Courses */}
        <fieldset className="space-y-2.5">
          <legend className="text-sm font-medium text-[var(--ink-primary)]">
            Completed IUB CSE courses (optional, improves prerequisite verification)
          </legend>
          <div className="flex flex-wrap gap-2">
            {snapshot.courses.map((course) => {
              const checked = selectedCourses.includes(course.code);
              return (
                <button
                  key={course.code}
                  type="button"
                  aria-pressed={checked}
                  onClick={() => toggleCourse(course.code)}
                  className={cn(
                    "inline-flex min-h-[40px] sm:min-h-[34px] items-center gap-1.5 rounded-[var(--radius-pill)] border px-3 text-xs font-medium transition-colors duration-150",
                    checked
                      ? "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]"
                      : "border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
                  )}
                >
                  {checked ? (
                    <Check className="size-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                  ) : null}
                  <span className="font-mono-id font-semibold">{course.code}</span>
                  <span className="hidden sm:inline">{course.title}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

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
