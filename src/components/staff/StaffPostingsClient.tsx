"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Briefcase, FilePlus2, Mail, UserCheck } from "lucide-react";
import { EmptyStateCard } from "@/components/patterns/EmptyStateCard";
import { RoleBannerHeader } from "@/components/patterns/RoleBannerHeader";
import { StatusTabs, type StatusTabItem } from "@/components/patterns/StatusTabs";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DEMO_ROLE_USER_IDS } from "@/lib/data/seed-fixtures";
import { useDemoStore } from "@/lib/data/use-demo-store";
import {
  formatFundingTypeLabel,
  formatPostingTypeLabel,
  formatShortDate,
} from "@/lib/format";
import type { Posting } from "@/lib/types/domain";

type StaffPostingScope = "staff_proxy" | "all_cse";

function StaffPostingRow({ posting }: { posting: Posting }) {
  const isProxy = Boolean(posting.postedByStaffId);
  return (
    <article className="rb-card flex flex-col justify-between gap-4 p-5">
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <h2 className="font-heading text-lg font-semibold text-[var(--ink-primary)]">
              {posting.title}
            </h2>
            <p className="text-sm text-[var(--ink-secondary)]">
              {posting.facultyName} · {posting.facultyDesignation}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={posting.status} />
            {isProxy ? (
              <StatusBadge
                status="confirmed"
                labelOverride={
                  posting.proxyChannel === "in_person"
                    ? "Proxy · In person"
                    : "Proxy · Email"
                }
              />
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--ink-secondary)]">
          <span>{formatPostingTypeLabel(posting.type)}</span>
          <span>{formatFundingTypeLabel(posting.fundingType)}</span>
          <span>
            {posting.filledCount} / {posting.openings} filled
          </span>
          <span>Apply by {formatShortDate(posting.applyBy)}</span>
        </div>

        {isProxy ? (
          <div className="flex flex-wrap items-center gap-3 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-3 py-2 text-xs text-[var(--ink-secondary)]">
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-primary)]">
              {posting.proxyChannel === "in_person" ? (
                <UserCheck className="size-3.5" strokeWidth={1.75} />
              ) : (
                <Mail className="size-3.5" strokeWidth={1.75} />
              )}
              Posted by {posting.postedByStaffName ?? "CSE Office"}
            </span>
            {posting.proxyReference ? (
              <span>Reference: {posting.proxyReference}</span>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-default)] pt-3 text-xs text-[var(--ink-muted)]">
        <span>Updated {formatShortDate(posting.updatedAt)}</span>
        <span>
          Admissions decisions remain with {posting.facultyName}.
        </span>
      </div>
    </article>
  );
}

export function StaffPostingsClient() {
  const { snapshot } = useDemoStore();
  const staffId = DEMO_ROLE_USER_IDS.staff;
  const staffProfile = snapshot.staffProfiles[staffId];

  const [scope, setScope] = useState<StaffPostingScope>("staff_proxy");

  const proxyPostings = useMemo(
    () => snapshot.postings.filter((p) => Boolean(p.postedByStaffId)),
    [snapshot.postings]
  );

  const visiblePostings =
    scope === "staff_proxy" ? proxyPostings : snapshot.postings;

  const tabs: StatusTabItem<StaffPostingScope>[] = [
    {
      id: "staff_proxy",
      label: "Staff proxy postings",
      count: proxyPostings.length,
    },
    {
      id: "all_cse",
      label: "All CSE postings",
      count: snapshot.postings.length,
    },
  ];

  return (
    <div className="space-y-6">
      <RoleBannerHeader
        role="staff"
        heading="Department postings & proxy log"
        subtitle="Track postings published by the CSE Office on behalf of faculty alongside all active department research circulars."
        metaLine={`${staffProfile?.name ?? "Nabila Islam"} · ${proxyPostings.length} proxy postings`}
        actions={
          <Link
            href="/staff/post-for-faculty"
            className="inline-flex min-h-[44px] md:min-h-[38px] items-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
          >
            <FilePlus2 className="size-4" strokeWidth={1.75} />
            Post for a faculty member
          </Link>
        }
      />

      <StatusTabs
        idPrefix="staff-postings"
        ariaLabel="Filter department postings"
        tabs={tabs}
        active={scope}
        onChange={setScope}
      />

      <div
        id="staff-postings-tabpanel"
        role="tabpanel"
        aria-labelledby={`staff-postings-tab-${scope}`}
        className="space-y-4"
      >
        <p aria-live="polite" className="text-xs text-[var(--ink-muted)]">
          Showing {visiblePostings.length} postings.
        </p>

        {visiblePostings.length === 0 ? (
          <EmptyStateCard
            icon={<Briefcase className="size-6" strokeWidth={1.75} />}
            title="No staff proxy postings yet"
            description="When a faculty member sends an email or in-person request, publish it on their behalf from the Post for Faculty desk."
            actionLabel="Post for a faculty member"
            actionHref="/staff/post-for-faculty"
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {visiblePostings.map((posting) => (
              <StaffPostingRow key={posting.id} posting={posting} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
