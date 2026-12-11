"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { RoleBannerHeader } from "@/components/patterns/RoleBannerHeader";
import {
  PostingEditorForm,
  type PostingFormSubmitPayload,
} from "@/components/postings/PostingEditorForm";
import type { SelectOption } from "@/components/ui/AppSelect";
import { notifyToast } from "@/components/ui/ToastRegion";
import { DEMO_ROLE_USER_IDS } from "@/lib/data/seed-fixtures";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { mapUserError } from "@/lib/errors/user-messages";

export function StaffPostForFacultyClient() {
  const router = useRouter();
  const { snapshot, repository } = useDemoStore();
  const staffId = DEMO_ROLE_USER_IDS.staff;

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const staffProfile = snapshot.staffProfiles[staffId];

  const facultyOptions = useMemo<SelectOption[]>(() => {
    const userStatusById = new Map(
      snapshot.users.map((u) => [u.id, u.status])
    );
    return Object.values(snapshot.facultyProfiles).map((fac) => {
      const status = userStatusById.get(fac.userId);
      const isInvited = status === "invited";
      return {
        id: fac.userId,
        label: isInvited ? `${fac.name} (Pre-invited)` : fac.name,
        description: `${fac.designation} · ${fac.officeRoom}`,
      };
    });
  }, [snapshot.facultyProfiles, snapshot.users]);

  async function handleSubmit(payload: PostingFormSubmitPayload) {
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const created = await repository.createPosting({
        actorId: staffId,
        facultyId: payload.facultyId,
        postedByStaffId: staffId,
        proxyChannel: payload.proxyChannel,
        proxyReference: payload.proxyReference,
        emailFacultyCopy: payload.emailFacultyCopy,
        title: payload.title,
        type: payload.type,
        stage: payload.stage,
        description: payload.description,
        responsibilities: payload.responsibilities,
        openings: payload.openings,
        hoursPerWeek: payload.hoursPerWeek,
        duration: payload.duration,
        fundingType: payload.fundingType,
        authorshipPlan: payload.authorshipPlan,
        requiredCourses: payload.requiredCourses,
        minCgpa: payload.minCgpa ?? undefined,
        requiredSkillIds: payload.requiredSkillIds,
        preferredSkillIds: payload.preferredSkillIds,
        applyBy: payload.applyBy,
        referenceUrl: payload.referenceUrl ?? undefined,
        status: payload.status,
      });

      notifyToast(
        created.status === "open"
          ? `Published proxy posting for ${created.facultyName}`
          : `Saved draft proxy posting for ${created.facultyName}`,
        {
          description: payload.emailFacultyCopy
            ? "A confirmation copy was recorded in the Demo Mail Inspector and CSE Office audit log."
            : "Recorded in the CSE Office audit log.",
          variant: "success",
        }
      );
      router.push("/staff/postings");
    } catch (error) {
      const mapped = mapUserError(error);
      setSubmitError(`${mapped.title}. ${mapped.action}`);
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
      <RoleBannerHeader
        role="staff"
        heading="Post research opportunity for a faculty member"
        subtitle="Publish or draft a verified CSE research posting on behalf of a faculty supervisor (including pre-invited faculty), with full intake audit logging."
        metaLine={`${staffProfile?.name ?? "Nabila Islam"} · CSE Office Proxy Desk`}
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)]">
            <ShieldCheck className="size-3.5 shrink-0" strokeWidth={1.75} />
            Manual entry · PDF AI import disabled for staff
          </span>
        }
      />

      <PostingEditorForm
        mode="staff"
        showPdfImport={false}
        facultyOptions={facultyOptions}
        skills={snapshot.skills}
        courses={snapshot.courses}
        submitError={submitError}
        isSubmitting={isSubmitting}
        onCancelHref="/staff/postings"
        onSubmit={handleSubmit}
      />
    </div>
  );
}
