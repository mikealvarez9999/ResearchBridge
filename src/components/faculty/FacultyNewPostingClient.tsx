"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createPostingAction } from "@/app/(portal)/faculty/postings/actions";
import {
  PostingEditorForm,
  type PostingFormSubmitPayload,
} from "@/components/postings/PostingEditorForm";
import { notifyToast } from "@/components/ui/ToastRegion";
import { DEMO_ROLE_USER_IDS } from "@/lib/data/seed-fixtures";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { mapUserError } from "@/lib/errors/user-messages";

export function FacultyNewPostingClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const duplicateFromId = searchParams.get("duplicateFrom");

  const { snapshot, repository } = useDemoStore();
  const facultyId = DEMO_ROLE_USER_IDS.faculty;
  const facultyProfile = snapshot.facultyProfiles[facultyId];

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const duplicatedInitialData = useMemo(() => {
    if (!duplicateFromId) return undefined;
    const source = snapshot.postings.find(
      (p) => p.id === duplicateFromId && p.facultyId === facultyId
    );
    if (!source) return undefined;
    return {
      ...source,
      id: undefined,
      title: `${source.title} (Copy)`,
      filledCount: 0,
      status: "draft" as const,
    };
  }, [duplicateFromId, facultyId, snapshot.postings]);

  async function handleSubmit(payload: PostingFormSubmitPayload) {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const created = await createPostingAction(
        {
          ...payload,
          actorId: facultyId,
          facultyId,
          mode: "faculty",
        },
        repository
      );

      notifyToast(
        created.status === "open" ? "Posting published" : "Draft saved",
        {
          description:
            created.status === "open"
              ? `"${created.title}" is now live in student Browse.`
              : `"${created.title}" was saved to your drafts.`,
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
          {duplicatedInitialData ? "Duplicate research posting" : "Create research posting"}
        </h1>
        <p className="max-w-[68ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
          Import an existing circular PDF to draft fields faster, or build criteria directly with a live student card preview.
        </p>
      </div>

      <PostingEditorForm
        key={duplicatedInitialData ? `dup-${duplicateFromId}` : "new-posting"}
        mode="faculty"
        initialData={duplicatedInitialData}
        facultyId={facultyId}
        facultyName={facultyProfile?.name ?? "Dr. Farhana Hossain"}
        facultyDesignation={facultyProfile?.designation ?? "Associate Professor"}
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
