"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { MessageSquare, UserPlus, Users } from "lucide-react";
import { EmptyStateCard } from "@/components/patterns/EmptyStateCard";
import { RoleBannerHeader } from "@/components/patterns/RoleBannerHeader";
import { StatusTabs, type StatusTabItem } from "@/components/patterns/StatusTabs";
import { AppButton } from "@/components/ui/AppButton";
import { StatusBadge, type CanonicalStatus } from "@/components/ui/StatusBadge";
import { DEMO_ROLE_USER_IDS } from "@/lib/data/seed-fixtures";
import { useDemoStore } from "@/lib/data/use-demo-store";
import {
  formatPostingTypeLabel,
  formatProjectStageLabel,
  formatShortDate,
} from "@/lib/format";
import type { ProjectOrigin, ResearchChannel } from "@/lib/types/domain";

const AddOngoingStudentDrawer = dynamic(
  () =>
    import("@/components/faculty/AddOngoingStudentDrawer").then(
      (m) => m.AddOngoingStudentDrawer
    ),
  { ssr: false }
);

type OriginFilter = "all" | ProjectOrigin;

const ORIGIN_BADGE_MAP: Record<
  ProjectOrigin,
  { status: CanonicalStatus; label: string }
> = {
  accepted_application: { status: "accepted", label: "Accepted Application" },
  exceptional_enrolment: {
    status: "exceptional",
    label: "Exceptional Enrolment",
  },
  accepted_proposal: { status: "confirmed", label: "Accepted Proposal" },
  ongoing_research: { status: "ongoing", label: "Ongoing Research" },
};

function ChannelStudentCard({ channel }: { channel: ResearchChannel }) {
  const originMeta = ORIGIN_BADGE_MAP[channel.origin];
  const latestMessage = channel.messages[channel.messages.length - 1];

  return (
    <article className="rb-card flex flex-col justify-between gap-4 p-5">
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-heading text-lg font-semibold text-[var(--ink-primary)]">
                {channel.studentName}
              </h2>
              <span className="font-mono-id rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--ink-secondary)]">
                ID {channel.studentIubId}
              </span>
            </div>
            <p className="text-sm font-medium text-[var(--ink-primary)]">
              {channel.title}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              status={originMeta.status}
              labelOverride={originMeta.label}
            />
            {channel.studentAccountStatus === "invited" ? (
              <StatusBadge
                status="invited"
                labelOverride="Invited · auto-binds on sign-in"
              />
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--ink-secondary)]">
          <span>{formatPostingTypeLabel(channel.type)}</span>
          <span>Stage: {formatProjectStageLabel(channel.stage)}</span>
          <span>Semester: {channel.semester}</span>
          <span>Updated {formatShortDate(channel.updatedAt)}</span>
        </div>

        {channel.exceptionalReason ? (
          <p className="rounded-[var(--radius-control)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3 py-2 text-xs text-[var(--status-warning-fg)]">
            Exceptional Enrolment rationale: {channel.exceptionalReason}
          </p>
        ) : null}

        {latestMessage ? (
          <p className="line-clamp-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <span className="font-semibold text-[var(--ink-primary)]">
              {latestMessage.senderName}:
            </span>{" "}
            {latestMessage.body}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-default)] pt-3">
        <span className="text-xs text-[var(--ink-muted)]">
          {channel.nextMeetingLabel
            ? `Next meeting: ${channel.nextMeetingLabel}`
            : `${channel.links.length} pinned links · ${channel.pinnedDecisions.length} decisions`}
        </span>
        <Link
          href={`/channels/${channel.id}`}
          className="inline-flex min-h-[44px] md:min-h-[36px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
        >
          <MessageSquare className="size-3.5" strokeWidth={1.75} />
          Open channel
        </Link>
      </div>
    </article>
  );
}

export function FacultyStudentsClient() {
  const { snapshot } = useDemoStore();
  const facultyId = DEMO_ROLE_USER_IDS.faculty;
  const facultyProfile = snapshot.facultyProfiles[facultyId];

  const [originFilter, setOriginFilter] = useState<OriginFilter>("all");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const myChannels = useMemo(
    () =>
      snapshot.channels.filter(
        (ch) => ch.facultyId === facultyId && ch.status === "active"
      ),
    [facultyId, snapshot.channels]
  );

  const filteredChannels = useMemo(() => {
    if (originFilter === "all") return myChannels;
    return myChannels.filter((ch) => ch.origin === originFilter);
  }, [myChannels, originFilter]);

  const tabs: StatusTabItem<OriginFilter>[] = useMemo(
    () => [
      { id: "all", label: "All active", count: myChannels.length },
      {
        id: "accepted_application",
        label: "Accepted Application",
        count: myChannels.filter((c) => c.origin === "accepted_application")
          .length,
      },
      {
        id: "exceptional_enrolment",
        label: "Exceptional Enrolment",
        count: myChannels.filter((c) => c.origin === "exceptional_enrolment")
          .length,
      },
      {
        id: "accepted_proposal",
        label: "Accepted Proposal",
        count: myChannels.filter((c) => c.origin === "accepted_proposal")
          .length,
      },
      {
        id: "ongoing_research",
        label: "Ongoing Research",
        count: myChannels.filter((c) => c.origin === "ongoing_research").length,
      },
    ],
    [myChannels]
  );

  return (
    <div className="space-y-6">
      <RoleBannerHeader
        role="faculty"
        heading="Active research students"
        subtitle="Unified roster of every student currently supervised under your active channels, including pre-login ongoing research students."
        metaLine={`${facultyProfile?.name ?? "Dr. Farhana Hossain"} · ${myChannels.length} active channels`}
        actions={
          <AppButton
            variant="primary"
            onPress={() => setDrawerOpen(true)}
            leftIcon={<UserPlus className="size-4" strokeWidth={1.75} />}
          >
            Add ongoing student
          </AppButton>
        }
      />

      <StatusTabs
        idPrefix="faculty-students"
        ariaLabel="Filter active students by origin"
        tabs={tabs}
        active={originFilter}
        onChange={setOriginFilter}
      />

      <div
        id="faculty-students-tabpanel"
        role="tabpanel"
        aria-labelledby={`faculty-students-tab-${originFilter}`}
        className="space-y-4"
      >
        <p aria-live="polite" className="text-xs text-[var(--ink-muted)]">
          Showing {filteredChannels.length} of {myChannels.length} active
          research students.
        </p>

        {filteredChannels.length === 0 ? (
          <EmptyStateCard
            icon={<Users className="size-6" strokeWidth={1.75} />}
            title="No active students in this category"
            description={
              originFilter === "all"
                ? "Accept an applicant, accept a student proposal, or add an ongoing student already working with you."
                : "Try switching to All active or add an ongoing student directly."
            }
            actionLabel={
              originFilter === "all"
                ? "Add ongoing student"
                : "Show all active students"
            }
            onAction={() => {
              if (originFilter === "all") {
                setDrawerOpen(true);
              } else {
                setOriginFilter("all");
              }
            }}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filteredChannels.map((channel) => (
              <ChannelStudentCard key={channel.id} channel={channel} />
            ))}
          </div>
        )}
      </div>

      <AddOngoingStudentDrawer
        isOpen={drawerOpen}
        onOpenChange={setDrawerOpen}
        facultyId={facultyId}
      />
    </div>
  );
}
