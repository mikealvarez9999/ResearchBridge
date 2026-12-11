"use client";

import { useMemo, useState, type FormEvent } from "react";
import { UserPlus } from "lucide-react";
import { AppButton } from "@/components/ui/AppButton";
import { AppModal } from "@/components/ui/AppModal";
import { AppSelect, type SelectOption } from "@/components/ui/AppSelect";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { notifyToast } from "@/components/ui/ToastRegion";
import { parseStudentIdentifier } from "@/lib/data/ongoing-students";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { mapUserError } from "@/lib/errors/user-messages";
import type { PostingType, ProjectStage } from "@/lib/types/domain";

export interface AddOngoingStudentDrawerProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  facultyId: string;
}

const TYPE_OPTIONS: SelectOption[] = [
  { id: "thesis", label: "Thesis" },
  { id: "senior_project", label: "Senior Project" },
  { id: "research_assistant", label: "Research Assistant" },
  { id: "volunteer", label: "Volunteer Research" },
];

const STAGE_OPTIONS: SelectOption[] = [
  { id: "just_starting", label: "Just starting" },
  { id: "literature_review", label: "Literature review" },
  { id: "data_collection", label: "Data collection" },
  { id: "implementation", label: "Implementation" },
  { id: "writing", label: "Writing & defense" },
];

const SEMESTER_OPTIONS: SelectOption[] = [
  { id: "Spring 2027", label: "Spring 2027" },
  { id: "Fall 2026", label: "Fall 2026" },
  { id: "Summer 2026", label: "Summer 2026" },
  { id: "Spring 2026", label: "Spring 2026" },
];

export function AddOngoingStudentDrawer({
  isOpen,
  onOpenChange,
  facultyId,
}: AddOngoingStudentDrawerProps) {
  const { snapshot, repository } = useDemoStore();

  const [studentIdentifier, setStudentIdentifier] = useState("");
  const [studentName, setStudentName] = useState("");
  const [projectTitle, setProjectTitle] = useState("");
  const [type, setType] = useState<PostingType>("thesis");
  const [stage, setStage] = useState<ProjectStage>("implementation");
  const [startSemester, setStartSemester] = useState("Spring 2027");
  const [notes, setNotes] = useState("");

  const [touchedId, setTouchedId] = useState(false);
  const [touchedTitle, setTouchedTitle] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const identifierCheck = useMemo(() => {
    if (!studentIdentifier.trim()) return null;
    try {
      const parsed = parseStudentIdentifier(studentIdentifier);
      const matched = snapshot.users.find(
        (u) =>
          u.email.toLowerCase() === parsed.email ||
          (Boolean(u.iubId) && u.iubId === parsed.iubId)
      );
      return {
        ok: true as const,
        parsed,
        matched,
      };
    } catch (error) {
      const mapped = mapUserError(error);
      return {
        ok: false as const,
        message: `${mapped.title}. ${mapped.action}`,
      };
    }
  }, [snapshot.users, studentIdentifier]);

  const idError =
    touchedId && !studentIdentifier.trim()
      ? "Enter a 7-digit IUB ID or @iub.edu.bd email."
      : touchedId && identifierCheck && !identifierCheck.ok
        ? identifierCheck.message
        : null;

  const titleError =
    touchedTitle && projectTitle.trim().length < 3
      ? "Enter a project title (at least 3 characters)."
      : null;

  const isNotYetSignedIn =
    identifierCheck?.ok &&
    (!identifierCheck.matched || identifierCheck.matched.status === "invited");

  function resetForm() {
    setStudentIdentifier("");
    setStudentName("");
    setProjectTitle("");
    setType("thesis");
    setStage("implementation");
    setStartSemester("Spring 2027");
    setNotes("");
    setTouchedId(false);
    setTouchedTitle(false);
    setSubmitError(null);
  }

  function handleClose(open: boolean) {
    if (!open && !isSubmitting) {
      resetForm();
    }
    onOpenChange(open);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setTouchedId(true);
    setTouchedTitle(true);
    setSubmitError(null);

    if (!studentIdentifier.trim() || (identifierCheck && !identifierCheck.ok)) {
      return;
    }
    if (projectTitle.trim().length < 3) {
      return;
    }

    setIsSubmitting(true);
    try {
      const channel = await repository.addOngoingStudent({
        actorId: facultyId,
        studentIdentifier,
        studentName: studentName.trim() || undefined,
        projectTitle,
        type,
        stage,
        startSemester,
        notes: notes.trim() || undefined,
      });

      notifyToast(
        channel.studentAccountStatus === "invited"
          ? `Added ${channel.studentName} (invited)`
          : `Added ${channel.studentName} to active roster`,
        {
          description:
            channel.studentAccountStatus === "invited"
              ? `An active channel is ready and will auto-bind when ${channel.studentIubId}@iub.edu.bd signs in.`
              : "Their ongoing research channel is now active.",
          variant: "success",
        }
      );

      resetForm();
      onOpenChange(false);
    } catch (error) {
      const mapped = mapUserError(error);
      setSubmitError(`${mapped.title}. ${mapped.action}`);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AppModal
      isOpen={isOpen}
      onOpenChange={handleClose}
      title="Add ongoing research student"
      subtitle="Open an active channel immediately for a student already working with you. If they have not signed in yet, an invited record will auto-bind on first Google sign-in."
      size="md"
      isDismissable={!isSubmitting}
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {submitError ? (
          <div
            role="alert"
            className="rounded-[var(--radius-control)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-sm text-[var(--status-danger-fg)]"
          >
            {submitError}
          </div>
        ) : null}

        <div className="space-y-1.5">
          <label
            htmlFor="ongoing-student-identifier"
            className="block text-sm font-medium text-[var(--ink-primary)]"
          >
            Student 7-digit IUB ID or @iub.edu.bd email{" "}
            <span className="text-[var(--status-danger-fg)]">*</span>
          </label>
          <input
            id="ongoing-student-identifier"
            type="text"
            value={studentIdentifier}
            onChange={(e) => setStudentIdentifier(e.target.value)}
            onBlur={() => setTouchedId(true)}
            placeholder="e.g. 2210345 or 2210345@iub.edu.bd"
            aria-invalid={Boolean(idError)}
            aria-describedby={idError ? "ongoing-id-error" : "ongoing-id-hint"}
            className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-2 focus:outline-[var(--border-focus)]"
          />
          {idError ? (
            <p
              id="ongoing-id-error"
              role="alert"
              className="text-xs text-[var(--status-danger-fg)]"
            >
              {idError}
            </p>
          ) : (
            <p id="ongoing-id-hint" className="text-xs text-[var(--ink-muted)]">
              7-digit IDs automatically resolve to &lt;id&gt;@iub.edu.bd.
            </p>
          )}

          {identifierCheck?.ok ? (
            <div className="flex flex-wrap items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-3 py-2 text-xs">
              {identifierCheck.matched &&
              identifierCheck.matched.status === "active" ? (
                <>
                  <StatusBadge status="active" labelOverride="Existing account" />
                  <span className="text-[var(--ink-primary)]">
                    {identifierCheck.matched.name} (
                    {identifierCheck.matched.email})
                  </span>
                </>
              ) : (
                <>
                  <StatusBadge status="invited" labelOverride="Pre-login invite" />
                  <span className="text-[var(--ink-secondary)]">
                    Auto-binds when{" "}
                    <span className="font-mono-id font-medium text-[var(--ink-primary)]">
                      {identifierCheck.parsed.email}
                    </span>{" "}
                    signs in.
                  </span>
                </>
              )}
            </div>
          ) : null}
        </div>

        {isNotYetSignedIn || !identifierCheck ? (
          <div className="space-y-1.5">
            <label
              htmlFor="ongoing-student-name"
              className="block text-sm font-medium text-[var(--ink-primary)]"
            >
              Student name (optional)
            </label>
            <input
              id="ongoing-student-name"
              type="text"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="Shown until student signs in with Google"
              className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-2 focus:outline-[var(--border-focus)]"
            />
          </div>
        ) : null}

        <div className="space-y-1.5">
          <label
            htmlFor="ongoing-project-title"
            className="block text-sm font-medium text-[var(--ink-primary)]"
          >
            Project title{" "}
            <span className="text-[var(--status-danger-fg)]">*</span>
          </label>
          <input
            id="ongoing-project-title"
            type="text"
            value={projectTitle}
            onChange={(e) => setProjectTitle(e.target.value)}
            onBlur={() => setTouchedTitle(true)}
            placeholder="e.g. Transformer-Based Bangla ASR Post-Processing"
            aria-invalid={Boolean(titleError)}
            aria-describedby={titleError ? "ongoing-title-error" : undefined}
            className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-2 focus:outline-[var(--border-focus)]"
          />
          {titleError ? (
            <p
              id="ongoing-title-error"
              role="alert"
              className="text-xs text-[var(--status-danger-fg)]"
            >
              {titleError}
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <AppSelect
            label="Project type"
            options={TYPE_OPTIONS}
            value={type}
            onChange={(v) => setType((v as PostingType) || "thesis")}
            isRequired
          />
          <AppSelect
            label="Current stage"
            options={STAGE_OPTIONS}
            value={stage}
            onChange={(v) => setStage((v as ProjectStage) || "implementation")}
            isRequired
          />
        </div>

        <AppSelect
          label="Start semester"
          options={SEMESTER_OPTIONS}
          value={startSemester}
          onChange={(v) => setStartSemester(v || "Spring 2027")}
          isRequired
        />

        <div className="space-y-1.5">
          <label
            htmlFor="ongoing-notes"
            className="block text-sm font-medium text-[var(--ink-primary)]"
          >
            Initial channel note (optional)
          </label>
          <textarea
            id="ongoing-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Current milestone, Overleaf draft status, or next meeting goal..."
            className="w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] p-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-2 focus:outline-[var(--border-focus)]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-4 border-t border-[var(--border-default)] pt-4">
          <AppButton
            type="button"
            variant="outline"
            onPress={() => handleClose(false)}
            isDisabled={isSubmitting}
          >
            Cancel
          </AppButton>
          <AppButton
            type="submit"
            variant="primary"
            isLoading={isSubmitting}
            loadingLabel="Creating channel..."
            leftIcon={<UserPlus className="size-4" strokeWidth={1.75} />}
          >
            Add student & open channel
          </AppButton>
        </div>
      </form>
    </AppModal>
  );
}
