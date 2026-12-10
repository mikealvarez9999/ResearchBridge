"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, SearchX } from "lucide-react";
import { updatePostingAction } from "@/app/(portal)/faculty/postings/actions";
import { EmptyStateCard } from "@/components/patterns/EmptyStateCard";
import {
  PostingEditorForm,
  type PostingFormSubmitPayload,
} from "@/components/postings/PostingEditorForm";
import { notifyToast } from "@/components/ui/ToastRegion";
import { DEMO_ROLE_USER_IDS } from "@/lib/data/seed-fixtures";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { mapUserError } from "@/lib/errors/user-messages";

export interface FacultyEditPostingClientProps {
  postingId: string;
}

export function FacultyEditPostingClient({
  postingId,
}: FacultyEditPostingClientProps) {
  const router = useRouter();
  const { snapshot, repository } = useDemoStore();
  const facultyId = DEMO_ROLE_USER_IDS.faculty;
  const facultyProfile = snapshot.facultyProfiles[facultyId];

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const posting = snapshot.postings.find((p) => p.id === postingId) ?? null;

  // Ownership check: strictly scope editing to the owning faculty supervisor.
  if (!posting || posting.facultyId !== facultyId) {
    return (
      <div className="space-y-6">
        <Link
          href="/faculty/postings"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:underline"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Back to my postings</span>
        </Link>

        <EmptyStateCard
          icon={<SearchX className="size-5" strokeWidth={1.75} />}
          title="We could not find that posting"
          description="This posting does not exist or belongs to another faculty supervisor's account. Return to your postings list to choose one of yours."
          actionLabel="View my postings"
          actionHref="/faculty/postings"
          secondaryLabel="Faculty home"
          secondaryHref="/faculty"
        />
      </div>
    );
  }

  async function handleSubmit(payload: PostingFormSubmitPayload) {
    if (!posting) return;
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const updated = await updatePostingAction(
        posting.id,
        {
          ...payload,
          actorId: facultyId,
          facultyId,
          mode: "faculty",
        },
        repository
      );

      notifyToast(
        updated.status === "open" ? "Posting updated & live" : "Draft updated",
        {
          description: `"${updated.title}" has been saved.`,
          variant: "success",
        }
      );

      router.push("/faculty/postings");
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

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/faculty/postings"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:underline"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Back to my postings</span>
        </Link>

        <h1 className="font-heading text-[length:var(--text-page-title)] font-semibold leading-tight text-[var(--ink-primary)]">
          Edit research posting
        </h1>
        <p className="max-w-[68ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
          Refine criteria, update deadlines, or attach a revised circular PDF with live student card preview.
        </p>
      </div>

      <PostingEditorForm
        key={`${posting.id}-${posting.updatedAt}`}
        mode="faculty"
        initialData={posting}
        facultyId={facultyId}
        facultyName={facultyProfile?.name ?? posting.facultyName}
        facultyDesignation={
          facultyProfile?.designation ?? posting.facultyDesignation
        }
        skills={snapshot.skills}
        courses={snapshot.courses}
        isSubmitting={isSubmitting}
        submitError={submitError}
        onCancelHref="/faculty/postings"
        onSubmit={handleSubmit}
      />
    </div>
  );
}
