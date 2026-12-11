"use client";

import { useMemo, useState } from "react";
import {
  Bell,
  Check,
  CheckCircle2,
  Circle,
  Lock,
  Plus,
  Save,
  X,
} from "lucide-react";
import { AppButton } from "@/components/ui/AppButton";
import { AppSelect } from "@/components/ui/AppSelect";
import { AppSkillMultiSelect } from "@/components/ui/AppSkillMultiSelect";
import { InlineHelpPopover } from "@/components/ui/InlineHelpPopover";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { notifyToast } from "@/components/ui/ToastRegion";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { mapUserError } from "@/lib/errors/user-messages";
import { cn } from "@/lib/utils";
import {
  type StudentProfileInput,
  validateStudentProfile,
} from "@/lib/validators/profile";
import { validateGitHubUrl, validateLinkedInUrl } from "@/lib/validators/url";

const SEMESTER_OPTIONS = Array.from({ length: 16 }, (_, idx) => {
  const num = idx + 1;
  return {
    id: String(num),
    label: `Semester ${num}`,
  };
});

type LinkFieldKey = "githubUrl" | "linkedinUrl" | "cvUrl";

export function StudentProfileClient() {
  const { snapshot, resolveRoleUserId } = useDemoStore();
  const studentId = resolveRoleUserId("student");
  const existingProfile = snapshot.studentProfiles[studentId];
  const profileSignature = JSON.stringify(existingProfile ?? null);

  return <StudentProfileForm key={profileSignature} />;
}

function StudentProfileForm() {
  const { snapshot, repository, resolveRoleUserId, sessionUser } = useDemoStore();
  const studentId = resolveRoleUserId("student");
  const user = snapshot.users.find((u) => u.id === studentId);
  const existingProfile = snapshot.studentProfiles[studentId];

  const [semester, setSemester] = useState(
    String(existingProfile?.semesterNumber ?? 1)
  );
  const [cgpaInput, setCgpaInput] = useState(
    existingProfile ? existingProfile.cgpa.toFixed(2) : ""
  );
  const [hoursInput, setHoursInput] = useState(
    String(existingProfile?.hoursPerWeek ?? 8)
  );
  const [bio, setBio] = useState(existingProfile?.bio ?? "");
  const [researchInterests, setResearchInterests] = useState<string[]>(
    existingProfile?.researchInterests ?? []
  );
  const [interestDraft, setInterestDraft] = useState("");
  const [selectedSkillIds, setSelectedSkillIds] = useState<string[]>(
    existingProfile?.skillIds ?? []
  );
  const [selectedCourses, setSelectedCourses] = useState<string[]>(
    existingProfile?.completedCourses ?? []
  );
  const [githubUrl, setGithubUrl] = useState(existingProfile?.githubUrl ?? "");
  const [linkedinUrl, setLinkedinUrl] = useState(
    existingProfile?.linkedinUrl ?? ""
  );
  const [cvUrl, setCvUrl] = useState(existingProfile?.cvUrl ?? "");
  const [emailNotificationsEnabled, setEmailNotificationsEnabled] = useState(
    existingProfile?.emailNotificationsEnabled ?? true
  );

  const [touchedFields, setTouchedFields] = useState<Record<string, boolean>>({});
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof StudentProfileInput, string>>
  >({});
  const [isSaving, setIsSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const parsedCgpa = Number(cgpaInput);
  const parsedHours = Number(hoursInput);

  const cgpaError = useMemo(() => {
    if (fieldErrors.cgpa) return fieldErrors.cgpa;
    if (!touchedFields.cgpa) return undefined;
    if (
      cgpaInput.trim() === "" ||
      Number.isNaN(parsedCgpa) ||
      parsedCgpa < 0 ||
      parsedCgpa > 4
    ) {
      return "Enter a valid CGPA between 0.00 and 4.00 (for example, 3.65).";
    }
    return undefined;
  }, [cgpaInput, fieldErrors.cgpa, parsedCgpa, touchedFields.cgpa]);

  const hoursError = useMemo(() => {
    if (fieldErrors.hoursPerWeek) return fieldErrors.hoursPerWeek;
    if (!touchedFields.hoursPerWeek) return undefined;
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
  }, [fieldErrors.hoursPerWeek, hoursInput, parsedHours, touchedFields.hoursPerWeek]);

  const bioError = useMemo(() => {
    if (fieldErrors.bio) return fieldErrors.bio;
    if (bio.trim().length > 500) {
      return "Keep your research bio under 500 characters so supervisors can scan it quickly.";
    }
    return undefined;
  }, [bio, fieldErrors.bio]);

  function getLinkError(key: LinkFieldKey, value: string): string | undefined {
    if (fieldErrors[key]) return fieldErrors[key];
    if (!touchedFields[key]) return undefined;
    const trimmed = value.trim();
    if (!trimmed) return undefined;
    if (key === "githubUrl") {
      const check = validateGitHubUrl(trimmed);
      return check.ok ? undefined : check.message;
    }
    if (key === "linkedinUrl") {
      const check = validateLinkedInUrl(trimmed);
      return check.ok ? undefined : check.message;
    }
    return undefined;
  }

  const githubError = getLinkError("githubUrl", githubUrl);
  const linkedinError = getLinkError("linkedinUrl", linkedinUrl);
  const cvError = undefined;

  const skillsError =
    fieldErrors.skillIds ??
    (touchedFields.skillIds && selectedSkillIds.length === 0
      ? "Choose at least one skill so postings can calculate your eligibility match."
      : undefined);

  const readinessChecklist = useMemo(() => {
    const cgpaValid =
      cgpaInput.trim() !== "" &&
      !Number.isNaN(parsedCgpa) &&
      parsedCgpa >= 0 &&
      parsedCgpa <= 4;
    const hasCourses = selectedCourses.length >= 2;
    const hasSkills = selectedSkillIds.length >= 3;
    const hasBioAndInterests =
      bio.trim().length > 0 && researchInterests.length >= 1;
    const hasCvAndLinks =
      Boolean(cvUrl.trim()) &&
      (Boolean(githubUrl.trim()) || Boolean(linkedinUrl.trim()));

    return [
      {
        id: "academics",
        label: "CGPA & completed CSE courses",
        detail: cgpaValid
          ? `CGPA ${parsedCgpa.toFixed(2)} · ${selectedCourses.length} courses`
          : "Add valid CGPA & courses",
        done: cgpaValid && hasCourses,
      },
      {
        id: "skills",
        label: "Curated technical & research skills",
        detail: `${selectedSkillIds.length} skills selected (3+ recommended)`,
        done: hasSkills,
      },
      {
        id: "bio",
        label: "Research bio & interest areas",
        detail:
          researchInterests.length > 0
            ? `${researchInterests.length} interest${researchInterests.length === 1 ? "" : "s"}`
            : "Add bio & interests",
        done: hasBioAndInterests,
      },
      {
        id: "links",
        label: "CV & portfolio links",
        detail: hasCvAndLinks ? "Links attached" : "Add CV & GitHub/LinkedIn",
        done: hasCvAndLinks,
      },
    ];
  }, [
    bio,
    cgpaInput,
    cvUrl,
    githubUrl,
    linkedinUrl,
    parsedCgpa,
    researchInterests.length,
    selectedCourses.length,
    selectedSkillIds.length,
  ]);

  const completedReadinessCount = readinessChecklist.filter((item) => item.done).length;
  const readinessPercent = Math.round(
    (completedReadinessCount / readinessChecklist.length) * 100
  );

  const coreCourses = snapshot.courses.filter((c) => !c.code.startsWith("CSE 4"));
  const upperCourses = snapshot.courses.filter((c) => c.code.startsWith("CSE 4"));

  function toggleCourse(code: string) {
    setSelectedCourses((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }

  function addResearchInterest() {
    const trimmed = interestDraft.trim();
    if (!trimmed) return;
    if (
      !researchInterests.some(
        (item) => item.toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      setResearchInterests((prev) => [...prev, trimmed]);
    }
    setInterestDraft("");
  }

  function removeResearchInterest(interest: string) {
    setResearchInterests((prev) => prev.filter((item) => item !== interest));
  }

  function markTouched(field: string) {
    setTouchedFields((prev) => ({ ...prev, [field]: true }));
    setFieldErrors((prev) => {
      if (!(field in prev)) return prev;
      const copy = { ...prev };
      delete copy[field as keyof StudentProfileInput];
      return copy;
    });
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitError(null);
    setTouchedFields({
      cgpa: true,
      hoursPerWeek: true,
      bio: true,
      skillIds: true,
      githubUrl: true,
      linkedinUrl: true,
      cvUrl: true,
    });

    const validation = validateStudentProfile({
      cgpa: Number.isNaN(parsedCgpa) ? -1 : Number(parsedCgpa.toFixed(2)),
      semesterNumber: Number(semester),
      hoursPerWeek: Number.isNaN(parsedHours) ? 0 : parsedHours,
      bio,
      researchInterests,
      skillIds: selectedSkillIds,
      completedCourses: selectedCourses,
      githubUrl,
      linkedinUrl,
      cvUrl,
      emailNotificationsEnabled,
    });

    if (!validation.ok) {
      setFieldErrors(validation.fieldErrors);
      setSubmitError(validation.message);
      return;
    }

    setFieldErrors({});
    setIsSaving(true);
    try {
      await repository.updateStudentOnboarding(studentId, {
        semesterNumber: validation.data.semesterNumber,
        cgpa: validation.data.cgpa,
        hoursPerWeek: validation.data.hoursPerWeek,
        bio: validation.data.bio,
        researchInterests: validation.data.researchInterests,
        skillIds: validation.data.skillIds,
        completedCourses: validation.data.completedCourses,
        githubUrl: validation.data.githubUrl,
        linkedinUrl: validation.data.linkedinUrl,
        cvUrl: validation.data.cvUrl,
        emailNotificationsEnabled: validation.data.emailNotificationsEnabled,
      });

      notifyToast("Profile updated", {
        description:
          "Your academic details, skills, and links are now live for eligibility matching.",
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
      setIsSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="font-heading text-[length:var(--text-page-title)] font-semibold leading-tight text-[var(--ink-primary)]">
          Student profile &amp; academic setup
        </h1>
        <p className="max-w-[66ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
          Keep your IUB CSE coursework, skills, availability, and portfolio links current so eligibility scores on every posting stay accurate.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.65fr)_340px]">
        <form onSubmit={handleSubmit} noValidate className="rb-card space-y-6 p-5 sm:p-7">
          {/* Locked 7-digit Student ID */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Lock className="size-4 text-[var(--accent-primary)]" strokeWidth={1.75} aria-hidden="true" />
                <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                  Verified Student ID
                </span>
                <InlineHelpPopover
                  title="Why your ID is locked"
                  body="Your 7-digit student ID is extracted directly from your @iub.edu.bd institutional sign-in so faculty can trust application records."
                />
              </div>
              <p className="font-mono-id text-lg font-semibold text-[var(--ink-primary)]">
                {existingProfile?.iubId ?? user?.iubId ?? sessionUser?.iubId ?? "Verified"}{" "}
                <span className="text-xs font-normal text-[var(--ink-muted)]">
                  ({user?.email ?? sessionUser?.email ?? ""})
                </span>
              </p>
            </div>
            <StatusBadge status="confirmed" labelOverride="Verified from Google" />
          </div>

          {/* Academic & Availability */}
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
                htmlFor="profile-cgpa"
                className="text-sm font-medium text-[var(--ink-primary)]"
              >
                Current CGPA <span className="text-[var(--status-danger-fg)]">*</span>
              </label>
              <input
                id="profile-cgpa"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={cgpaInput}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/[^0-9.]/g, "");
                  setCgpaInput(cleaned);
                }}
                onBlur={() => markTouched("cgpa")}
                aria-invalid={Boolean(cgpaError)}
                aria-describedby={cgpaError ? "profile-cgpa-error" : "profile-cgpa-hint"}
                className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 font-mono-id text-sm text-[var(--ink-primary)]"
              />
              {cgpaError ? (
                <p id="profile-cgpa-error" role="alert" className="text-xs text-[var(--status-danger-fg)]">
                  {cgpaError}
                </p>
              ) : (
                <p id="profile-cgpa-hint" className="text-xs text-[var(--ink-muted)]">
                  Scale 0.00 to 4.00
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="profile-hours"
                className="text-sm font-medium text-[var(--ink-primary)]"
              >
                Weekly availability (hours) <span className="text-[var(--status-danger-fg)]">*</span>
              </label>
              <input
                id="profile-hours"
                type="number"
                min={1}
                max={40}
                value={hoursInput}
                onChange={(e) => setHoursInput(e.target.value)}
                onBlur={() => markTouched("hoursPerWeek")}
                aria-invalid={Boolean(hoursError)}
                aria-describedby={hoursError ? "profile-hours-error" : "profile-hours-hint"}
                className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 font-mono-id text-sm text-[var(--ink-primary)]"
              />
              {hoursError ? (
                <p id="profile-hours-error" role="alert" className="text-xs text-[var(--status-danger-fg)]">
                  {hoursError}
                </p>
              ) : (
                <p id="profile-hours-hint" className="text-xs text-[var(--ink-muted)]">
                  1 to 40 hrs/week
                </p>
              )}
            </div>
          </div>

          {/* Research Bio */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="profile-bio"
                className="text-sm font-medium text-[var(--ink-primary)]"
              >
                Research bio
              </label>
              <span className="font-mono-id text-xs text-[var(--ink-muted)]">
                {bio.length}/500
              </span>
            </div>
            <textarea
              id="profile-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              onBlur={() => markTouched("bio")}
              placeholder="Summarize your technical strengths, lab interests, and thesis or RA goals..."
              aria-invalid={Boolean(bioError)}
              aria-describedby={bioError ? "profile-bio-error" : undefined}
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 py-2.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
            />
            {bioError ? (
              <p id="profile-bio-error" role="alert" className="text-xs text-[var(--status-danger-fg)]">
                {bioError}
              </p>
            ) : null}
          </div>

          {/* Research Interests */}
          <div className="space-y-2.5">
            <label
              htmlFor="profile-interest-input"
              className="block text-sm font-medium text-[var(--ink-primary)]"
            >
              Research interests
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                id="profile-interest-input"
                type="text"
                value={interestDraft}
                onChange={(e) => setInterestDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addResearchInterest();
                  }
                }}
                placeholder="Add a topic (e.g. Medical Imaging, Bangla NLP)"
                className="min-h-[44px] min-w-[220px] flex-1 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
              />
              <AppButton
                type="button"
                variant="outline"
                onPress={addResearchInterest}
                leftIcon={<Plus className="size-4" strokeWidth={1.75} />}
              >
                Add interest
              </AppButton>
            </div>
            {researchInterests.length > 0 ? (
              <div className="flex flex-wrap gap-2 pt-1" role="list" aria-label="Research interests">
                {researchInterests.map((interest) => (
                  <div key={interest} role="listitem">
                    <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--border-strong)] bg-[var(--accent-soft)] py-1 pl-3 pr-1.5 text-xs font-medium leading-none text-[var(--accent-soft-fg)]">
                      <span>{interest}</span>
                      <button
                        type="button"
                        onClick={() => removeResearchInterest(interest)}
                        aria-label={`Remove ${interest}`}
                        className="inline-flex min-h-[44px] min-w-[44px] md:min-h-[24px] md:min-w-[24px] items-center justify-center rounded-full transition-colors hover:bg-[var(--surface-card)]"
                      >
                        <X className="size-3.5 md:size-3" strokeWidth={2} aria-hidden="true" />
                      </button>
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          {/* Curated Skills */}
          <AppSkillMultiSelect
            label="Technical & research skills"
            options={snapshot.skills}
            selectedIds={selectedSkillIds}
            onChange={(next) => {
              setSelectedSkillIds(next);
              markTouched("skillIds");
            }}
            errorMessage={skillsError}
            description="Search by skill name or alias (e.g. ML, CV, NLP, HCI, SQL). Adding 3+ skills improves eligibility matching."
          />

          {/* Level-Grouped CSE Courses */}
          <fieldset className="space-y-4">
            <legend className="text-sm font-medium text-[var(--ink-primary)]">
              Completed IUB CSE courses
            </legend>

            {[
              { heading: "Core CSE courses (200 to 300 level)", items: coreCourses },
              { heading: "Upper-level CSE electives & capstone (400 level)", items: upperCourses },
            ].map((group) => (
              <div key={group.heading} className="space-y-2">
                <p className="text-xs font-semibold text-[var(--ink-muted)]">
                  {group.heading}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {group.items.map((course) => {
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
                            {course.code}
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
              </div>
            ))}
          </fieldset>

          {/* Portfolio & CV HTTPS Links */}
          <div className="space-y-4 border-t border-[var(--border-default)] pt-5">
            <h2 className="font-heading text-lg font-semibold text-[var(--ink-primary)]">
              CV &amp; portfolio links
            </h2>
            <div className="grid gap-4 sm:grid-cols-1">
              {(
                [
                  {
                    id: "profile-cv-url",
                    key: "cvUrl" as const,
                    label: "CV / Resume link",
                    type: "text" as const,
                    placeholder: "https://drive.google.com/file/d/.../view",
                    value: cvUrl,
                    setter: setCvUrl,
                    error: cvError,
                  },
                  {
                    id: "profile-github-url",
                    key: "githubUrl" as const,
                    label: "GitHub profile",
                    type: "url" as const,
                    placeholder: "https://github.com/username",
                    value: githubUrl,
                    setter: setGithubUrl,
                    error: githubError,
                  },
                  {
                    id: "profile-linkedin-url",
                    key: "linkedinUrl" as const,
                    label: "LinkedIn profile",
                    type: "url" as const,
                    placeholder: "https://linkedin.com/in/username",
                    value: linkedinUrl,
                    setter: setLinkedinUrl,
                    error: linkedinError,
                  },
                ]
              ).map((field) => (
                <div key={field.key} className="flex flex-col gap-1.5">
                  <label
                    htmlFor={field.id}
                    className="text-sm font-medium text-[var(--ink-primary)]"
                  >
                    {field.label}
                  </label>
                  <input
                    id={field.id}
                    type={field.type}
                    value={field.value}
                    onChange={(e) => field.setter(e.target.value)}
                    onBlur={() => markTouched(field.key)}
                    placeholder={field.placeholder}
                    aria-invalid={Boolean(field.error)}
                    aria-describedby={field.error ? `${field.id}-error` : undefined}
                    className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
                  />
                  {field.error ? (
                    <p
                      id={`${field.id}-error`}
                      role="alert"
                      className="text-xs text-[var(--status-danger-fg)]"
                    >
                      {field.error}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          </div>

          {/* Email Notifications Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4">
            <div className="flex items-start gap-3">
              <Bell className="mt-0.5 size-4 shrink-0 text-[var(--accent-primary)]" strokeWidth={1.75} aria-hidden="true" />
              <div className="space-y-0.5">
                <p id="email-notif-label" className="text-sm font-medium text-[var(--ink-primary)]">
                  Email notifications
                </p>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Receive updates when faculty review your applications or offer meeting slots.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={emailNotificationsEnabled}
              aria-labelledby="email-notif-label"
              onClick={() => setEmailNotificationsEnabled((prev) => !prev)}
              className={cn(
                "inline-flex min-h-[44px] min-w-[96px] items-center justify-center rounded-[var(--radius-pill)] border px-4 text-xs font-semibold transition-colors",
                emailNotificationsEnabled
                  ? "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-fg)]"
                  : "border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--ink-secondary)]"
              )}
            >
              {emailNotificationsEnabled ? "Enabled" : "Muted"}
            </button>
          </div>

          {submitError ? (
            <div
              role="alert"
              className="rounded-[var(--radius-control)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-fg)]"
            >
              {submitError}
            </div>
          ) : null}

          <div className="flex justify-end border-t border-[var(--border-default)] pt-5">
            <AppButton
              type="submit"
              variant="primary"
              isLoading={isSaving}
              loadingLabel="Saving profile..."
              leftIcon={<Save className="size-4" strokeWidth={1.75} />}
            >
              Save profile changes
            </AppButton>
          </div>
        </form>

        {/* Profile Readiness Meter Rail */}
        <aside aria-label="Profile readiness" className="space-y-6 xl:sticky xl:top-24 xl:self-start">
          <section className="rb-card space-y-4 p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-lg font-semibold text-[var(--ink-primary)]">
                Profile readiness
              </h2>
              <span className="font-mono-id text-base font-semibold text-[var(--accent-primary)]">
                {readinessPercent}%
              </span>
            </div>

            <div
              role="progressbar"
              aria-valuenow={readinessPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Profile readiness percentage"
              className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]"
            >
              <div
                className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-300"
                style={{ width: `${Math.max(readinessPercent, 4)}%` }}
              />
            </div>

            <ul className="divide-y divide-[var(--border-default)] text-xs">
              {readinessChecklist.map((item) => (
                <li key={item.id} className="flex items-start gap-2.5 py-3 first:pt-1 last:pb-0">
                  {item.done ? (
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-[var(--status-success-fg)]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle
                      className="mt-0.5 size-4 shrink-0 text-[var(--ink-muted)]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="font-medium text-[var(--ink-primary)]">{item.label}</p>
                    <p className="text-[var(--ink-muted)]">{item.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
