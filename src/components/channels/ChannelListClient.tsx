"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Calendar, Link2, MessageSquare, Search } from "lucide-react";
import { EmptyStateCard } from "@/components/patterns/EmptyStateCard";
import { RoleBannerHeader } from "@/components/patterns/RoleBannerHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  getChannelUnreadCount,
  getOriginBadgeProps,
} from "@/lib/channels/origin";
import { DEMO_ROLE_USER_IDS } from "@/lib/data/seed-fixtures";
import { useDemoStore } from "@/lib/data/use-demo-store";
import {
  formatPostingTypeLabel,
  formatProjectStageLabel,
  formatShortDate,
} from "@/lib/format";
import type { ProjectOrigin } from "@/lib/types/domain";

export interface ChannelListClientProps {
  role: "student" | "faculty";
}

type OriginFilter = "all" | ProjectOrigin;

const ORIGIN_FILTERS: Array<{ id: OriginFilter; label: string }> = [
  { id: "all", label: "All channels" },
  { id: "accepted_application", label: "Accepted Application" },
  { id: "exceptional_enrolment", label: "Exceptional Enrolment" },
  { id: "accepted_proposal", label: "Accepted Proposal" },
  { id: "ongoing_research", label: "Ongoing Research" },
];

export function ChannelListClient({ role }: ChannelListClientProps) {
  const { snapshot } = useDemoStore();
  const userId = DEMO_ROLE_USER_IDS[role];
  const [query, setQuery] = useState("");
  const [originFilter, setOriginFilter] = useState<OriginFilter>("all");

  const myChannels = useMemo(
    () =>
      snapshot.channels
        .filter((ch) =>
          role === "student" ? ch.studentId === userId : ch.facultyId === userId
        )
        .sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        ),
    [role, snapshot.channels, userId]
  );

  const filteredChannels = useMemo(() => {
    const q = query.trim().toLowerCase();
    return myChannels.filter((ch) => {
      if (originFilter !== "all" && ch.origin !== originFilter) return false;
      if (!q) return true;
      const counterpart = role === "student" ? ch.facultyName : ch.studentName;
      return (
        ch.title.toLowerCase().includes(q) ||
        counterpart.toLowerCase().includes(q) ||
        ch.semester.toLowerCase().includes(q) ||
        ch.studentIubId.toLowerCase().includes(q)
      );
    });
  }, [myChannels, originFilter, query, role]);

  const totalUnread = myChannels.reduce(
    (sum, ch) => sum + getChannelUnreadCount(ch, userId),
    0
  );

  return (
    <div className="space-y-6">
      <RoleBannerHeader
        role={role}
        heading="Communication channels"
        subtitle={
          role === "student"
            ? "Direct threads with your faculty supervisors for accepted applications, proposals, and ongoing research."
            : "Direct supervision threads with your accepted and ongoing CSE research students."
        }
        metaLine={`${myChannels.length} channels · ${totalUnread} unread`}
      />

      {/* Search & Origin Filter */}
      <section
        aria-label="Filter channels"
        className="rb-card flex flex-col gap-4 p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <label htmlFor="channel-search" className="sr-only">
              Search channels by title, participant, or semester
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ink-muted)]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              id="channel-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by project title, participant, or semester..."
              className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-card)] pl-9 pr-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <p
            aria-live="polite"
            className="font-mono-id text-xs font-medium text-[var(--ink-muted)]"
          >
            Showing {filteredChannels.length} of {myChannels.length}
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter by channel origin"
          className="flex flex-wrap items-center gap-2"
        >
          {ORIGIN_FILTERS.map((item) => {
            const active = originFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => setOriginFilter(item.id)}
                className={
                  active
                    ? "inline-flex min-h-[44px] md:min-h-[34px] items-center rounded-[var(--radius-pill)] border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--accent-soft-fg)]"
                    : "inline-flex min-h-[44px] md:min-h-[34px] items-center rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-card)] px-3 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
                }
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </section>

      {filteredChannels.length === 0 ? (
        <EmptyStateCard
          icon={<MessageSquare className="size-5" strokeWidth={1.75} />}
          title={
            myChannels.length === 0
              ? "No communication channels yet"
              : "No channels match your search"
          }
          description={
            myChannels.length === 0
              ? role === "student"
                ? "Channels open automatically when a faculty supervisor accepts your application or proposal, or adds you as an ongoing student."
                : "Channels open automatically when you accept an applicant, accept a proposal, or add an ongoing research student."
              : "Clear the search query or origin filter to see all of your active channels."
          }
          actionLabel={
            myChannels.length === 0
              ? role === "student"
                ? "Browse projects"
                : "Review applicants"
              : "Reset filters"
          }
          actionHref={
            myChannels.length === 0
              ? role === "student"
                ? "/student/browse"
                : "/faculty/applicants"
              : undefined
          }
          onAction={
            myChannels.length === 0
              ? undefined
              : () => {
                  setQuery("");
                  setOriginFilter("all");
                }
          }
        />
      ) : (
        <ul className="grid gap-4" aria-label="Communication channels">
          {filteredChannels.map((channel) => {
            const originBadge = getOriginBadgeProps(channel.origin);
            const unreadForUser = getChannelUnreadCount(channel, userId);
            const latestMessage = channel.messages[channel.messages.length - 1];
            const counterpartLabel =
              role === "student"
                ? `Supervisor: ${channel.facultyName}`
                : `Student: ${channel.studentName} (${channel.studentIubId})`;

            return (
              <li
                key={channel.id}
                className="rb-card flex flex-col justify-between gap-4 p-5 transition-colors hover:border-[var(--border-strong)]"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <h2 className="font-heading text-lg font-semibold leading-snug text-[var(--ink-primary)]">
                        {channel.title}
                      </h2>
                      <p className="text-xs font-medium text-[var(--ink-secondary)]">
                        {counterpartLabel}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        status={originBadge.status}
                        labelOverride={originBadge.label}
                      />
                      <StatusBadge status={channel.status} />
                      {unreadForUser > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-[var(--radius-pill)] border border-[var(--status-info-border)] bg-[var(--status-info-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--status-info-fg)]">
                          <MessageSquare className="size-3" strokeWidth={1.75} aria-hidden="true" />
                          <span>{unreadForUser} unread</span>
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--ink-muted)]">
                    <span>{formatPostingTypeLabel(channel.type)}</span>
                    <span>Stage: {formatProjectStageLabel(channel.stage)}</span>
                    <span>{channel.semester}</span>
                    <span>Updated {formatShortDate(channel.updatedAt)}</span>
                  </div>

                  {latestMessage ? (
                    <div className="rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-3.5 py-2.5">
                      <p className="line-clamp-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                        <span className="font-semibold text-[var(--ink-primary)]">
                          {latestMessage.senderName}:
                        </span>{" "}
                        {latestMessage.body}
                      </p>
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-default)] pt-3">
                  <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--ink-muted)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Link2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      {channel.links.length} pinned links
                    </span>
                    {channel.nextMeetingLabel ? (
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                        {channel.nextMeetingLabel}
                      </span>
                    ) : null}
                  </div>

                  <Link
                    href={`/channels/${channel.id}`}
                    className="inline-flex min-h-[44px] md:min-h-[36px] items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-xs font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
                  >
                    <MessageSquare className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>Open channel</span>
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
