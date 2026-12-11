"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  BellDot,
  CheckCheck,
  CheckCircle2,
  CircleDot,
} from "lucide-react";
import { EmptyStateCard } from "@/components/patterns/EmptyStateCard";
import { RoleBannerHeader } from "@/components/patterns/RoleBannerHeader";
import { StatusTabs, type StatusTabItem } from "@/components/patterns/StatusTabs";
import { AppButton } from "@/components/ui/AppButton";
import { notifyToast } from "@/components/ui/ToastRegion";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { mapUserError } from "@/lib/errors/user-messages";
import { formatTimestamp } from "@/lib/format";
import type { AppNotification, NotificationCategory } from "@/lib/types/domain";
import { cn } from "@/lib/utils";

type NotificationTab = "all" | "applications" | "proposals" | "channels";

function formatCategoryLabel(category: NotificationCategory): string {
  switch (category) {
    case "applications":
      return "Applications";
    case "proposals":
      return "Proposals";
    case "channels":
      return "Channels";
    case "postings":
      return "Postings";
  }
}

const CATEGORY_BADGE_CLASSES: Record<NotificationCategory, string> = {
  applications:
    "border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info-fg)]",
  proposals:
    "border-[var(--accent-track-border)] bg-[var(--accent-track-bg)] text-[var(--accent-track-fg)]",
  channels:
    "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-fg)]",
  postings:
    "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)]",
};

function resolveNotificationHref(notif: AppNotification): string {
  if (notif.actionUrl === "/student#active-channel") {
    return "/student/channels";
  }
  if (notif.actionUrl === "/student#meeting-offer") {
    return "/student/proposals";
  }
  if (notif.actionUrl === "/faculty#faculty-queue") {
    return notif.category === "proposals"
      ? "/faculty/proposals"
      : "/faculty/applicants";
  }
  if (notif.actionUrl === "/staff#staff-waiting") {
    return "/staff/applicants";
  }
  return notif.actionUrl;
}

export function NotificationsCenterClient() {
  const { snapshot, repository, activeUserId } = useDemoStore();
  const activeRole = snapshot.activeRole;
  const userId = activeUserId;
  const activeUser = snapshot.users.find((u) => u.id === userId);
  const [activeTab, setActiveTab] = useState<NotificationTab>("all");

  const userNotifications = useMemo(
    () =>
      snapshot.notifications
        .filter((n) => n.userId === userId)
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        ),
    [snapshot.notifications, userId]
  );

  const unreadCount = userNotifications.filter((n) => !n.isRead).length;

  const tabs: StatusTabItem<NotificationTab>[] = useMemo(
    () => [
      { id: "all", label: "All", count: userNotifications.length },
      {
        id: "applications",
        label: "Applications",
        count: userNotifications.filter((n) => n.category === "applications")
          .length,
      },
      {
        id: "proposals",
        label: "Proposals",
        count: userNotifications.filter((n) => n.category === "proposals")
          .length,
      },
      {
        id: "channels",
        label: "Channels",
        count: userNotifications.filter((n) => n.category === "channels")
          .length,
      },
    ],
    [userNotifications]
  );

  const visibleNotifications = useMemo(() => {
    if (activeTab === "all") return userNotifications;
    return userNotifications.filter((n) => n.category === activeTab);
  }, [activeTab, userNotifications]);

  async function handleMarkRead(notificationId: string) {
    try {
      await repository.markNotificationRead(notificationId);
      notifyToast("Marked as read");
    } catch (error) {
      const mapped = mapUserError(error);
      notifyToast(mapped.title, {
        description: mapped.action,
        variant: "danger",
      });
    }
  }

  async function handleMarkAllRead() {
    try {
      await repository.markAllNotificationsRead(userId);
      notifyToast("All notifications marked as read", {
        description: `Cleared ${unreadCount} unread items for ${activeUser?.name ?? "your account"}.`,
        variant: "success",
      });
    } catch (error) {
      const mapped = mapUserError(error);
      notifyToast(mapped.title, {
        description: mapped.action,
        variant: "danger",
      });
    }
  }

  return (
    <div className="space-y-6">
      <RoleBannerHeader
        role={activeRole}
        heading="Notifications center"
        subtitle="Track updates across your applications, idea proposals, and faculty-student communication channels."
        metaLine={`${activeUser?.name ?? "Account"} · ${unreadCount} unread`}
        actions={
          unreadCount > 0 ? (
            <AppButton
              variant="outline"
              onPress={handleMarkAllRead}
              leftIcon={<CheckCheck className="size-4" strokeWidth={1.75} />}
            >
              Mark all read
            </AppButton>
          ) : undefined
        }
      />

      <section className="rb-card space-y-5 p-5 sm:p-6">
        <StatusTabs
          idPrefix="notifications"
          ariaLabel="Notification categories"
          tabs={tabs}
          active={activeTab}
          onChange={setActiveTab}
        />

        <div
          role="tabpanel"
          id="notifications-tabpanel"
          aria-labelledby={`notifications-tab-${activeTab}`}
        >
          {visibleNotifications.length === 0 ? (
            <EmptyStateCard
              icon={<Bell className="size-5" strokeWidth={1.75} />}
              title={
                activeTab === "all"
                  ? "No notifications yet"
                  : `No ${activeTab} notifications`
              }
              description={
                activeTab === "all"
                  ? "Updates on applications, proposals, and channel messages will appear here."
                  : "Switch back to All to review notifications from other categories."
              }
              actionLabel={activeTab === "all" ? undefined : "Show all notifications"}
              onAction={
                activeTab === "all" ? undefined : () => setActiveTab("all")
              }
            />
          ) : (
            <ul className="space-y-3" aria-live="polite">
              {visibleNotifications.map((notif) => {
                const targetHref = resolveNotificationHref(notif);
                return (
                  <li
                    key={notif.id}
                    className={cn(
                      "rounded-[var(--radius-control)] border p-4 transition-colors",
                      !notif.isRead
                        ? "border-[var(--border-strong)] bg-[var(--accent-soft)]"
                        : "border-[var(--border-default)] bg-[var(--surface-card)]"
                    )}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {!notif.isRead ? (
                            <span className="inline-flex items-center gap-1 rounded-[var(--radius-pill)] border border-[var(--status-info-border)] bg-[var(--status-info-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--status-info-fg)]">
                              <CircleDot
                                className="size-3 shrink-0"
                                strokeWidth={2}
                                aria-hidden="true"
                              />
                              <span>Unread</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-muted)]">
                              <CheckCircle2
                                className="size-3 shrink-0"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                              <span>Read</span>
                            </span>
                          )}

                          <span
                            className={cn(
                              "rounded-[var(--radius-pill)] border px-2.5 py-0.5 text-xs font-semibold",
                              CATEGORY_BADGE_CLASSES[notif.category]
                            )}
                          >
                            {formatCategoryLabel(notif.category)}
                          </span>

                          <span className="font-mono-id text-xs text-[var(--ink-muted)]">
                            {formatTimestamp(notif.createdAt)}
                          </span>
                        </div>

                        <h2
                          className={cn(
                            "text-sm text-[var(--ink-primary)]",
                            !notif.isRead ? "font-bold" : "font-medium"
                          )}
                        >
                          {notif.title}
                        </h2>

                        <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                          {notif.body}
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {!notif.isRead ? (
                          <AppButton
                            variant="outline"
                            size="sm"
                            onPress={() => void handleMarkRead(notif.id)}
                            leftIcon={
                              <BellDot className="size-3.5" strokeWidth={1.75} />
                            }
                          >
                            Mark read
                          </AppButton>
                        ) : null}

                        <Link
                          href={targetHref}
                          onClick={() => {
                            if (!notif.isRead) {
                              void repository.markNotificationRead(notif.id);
                            }
                          }}
                          className="inline-flex min-h-[44px] md:min-h-[34px] items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-3.5 text-xs font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
                        >
                          <span>Open</span>
                          <ArrowRight
                            className="size-3.5"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </Link>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
