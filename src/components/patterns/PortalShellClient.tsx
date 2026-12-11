"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Briefcase,
  CheckCheck,
  ClipboardList,
  Clock,
  Compass,
  FilePlus2,
  Home,
  Inbox,
  Lightbulb,
  MessageSquare,
  UserCircle,
  Users,
} from "lucide-react";
import { DemoToolbar } from "@/components/demo/DemoToolbar";
import { AppShell, type AppShellNavItem } from "@/components/patterns/AppShell";
import { PortalDataProvider } from "@/components/patterns/PortalDataProvider";
import { AppButton } from "@/components/ui/AppButton";
import { AppModal } from "@/components/ui/AppModal";
import { signOutUser } from "@/lib/auth/client";
import { getChannelUnreadCount } from "@/lib/channels/origin";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { formatTimestamp } from "@/lib/format";
import type { DemoSessionSnapshot, SessionUser, UserRole } from "@/lib/types/domain";
import { cn } from "@/lib/utils";

export interface PortalShellClientProps {
  role: UserRole;
  pageTitle: string;
  isDemoMode?: boolean;
  isAdminSandbox?: boolean;
  sessionUser?: SessionUser | null;
  initialSnapshot?: DemoSessionSnapshot | null;
  children: ReactNode;
}

function resolvePortalPageTitle(pathname: string, fallback: string): string {
  if (pathname === "/student/browse") return "Browse projects";
  if (pathname === "/student/deadlines") return "Deadlines";
  if (pathname === "/student/profile") return "Profile & setup";
  if (pathname === "/student/applications") return "My applications";
  if (pathname === "/student/channels") return "Communication channels";
  if (pathname === "/student/proposals/new") return "Propose an idea";
  if (pathname === "/student/proposals") return "My proposals";
  if (/^\/student\/projects\/[^/]+\/apply$/.test(pathname)) return "Apply to project";
  if (/^\/student\/projects\/[^/]+$/.test(pathname)) return "Project details";
  if (pathname === "/faculty/postings") return "My postings";
  if (pathname === "/faculty/postings/new") return "Create posting";
  if (/^\/faculty\/postings\/[^/]+\/edit$/.test(pathname)) return "Edit posting";
  if (pathname === "/faculty/applicants") return "Applicants";
  if (/^\/faculty\/applicants\/[^/]+$/.test(pathname)) return "Applicant details";
  if (pathname === "/faculty/proposals") return "Student proposals";
  if (/^\/faculty\/proposals\/[^/]+\/schedule$/.test(pathname)) return "Schedule meeting";
  if (pathname === "/faculty/students") return "Active students";
  if (pathname === "/faculty/channels") return "Communication channels";
  if (/^\/channels\/[^/]+$/.test(pathname)) return "Communication channel";
  if (pathname === "/notifications") return "Notifications";
  if (pathname === "/staff/post-for-faculty") return "Post for faculty";
  if (pathname === "/staff/postings") return "Department postings";
  if (pathname === "/staff/applicants") return "Waiting applicants";
  return fallback;
}

/**
 * Shared client portal wrapper binding AppShell, inline/modal DemoToolbar,
 * and a live Notifications drawer to the reactive DemoStore.
 * All Phase 1-2 navigation destinations route to real, live in-portal anchors/pages (zero 404s).
 */
export function PortalShellClient({
  role,
  pageTitle,
  isDemoMode = true,
  isAdminSandbox = false,
  sessionUser = null,
  initialSnapshot = null,
  children,
}: PortalShellClientProps) {
  return (
    <PortalDataProvider
      isDemoMode={isDemoMode}
      isAdminSandbox={isAdminSandbox}
      sessionUser={sessionUser}
      initialSnapshot={initialSnapshot}
    >
      <PortalShellInner
        role={role}
        pageTitle={pageTitle}
        isDemoMode={isDemoMode}
        isAdminSandbox={isAdminSandbox}
        sessionUser={sessionUser}
      >
        {children}
      </PortalShellInner>
    </PortalDataProvider>
  );
}

function PortalShellInner({
  role,
  pageTitle,
  isDemoMode,
  isAdminSandbox,
  sessionUser,
  children,
}: Omit<PortalShellClientProps, "initialSnapshot">) {
  const pathname = usePathname();
  const router = useRouter();
  const { snapshot, repository, resolveRoleUserId } = useDemoStore();
  const [demoDrawerOpen, setDemoDrawerOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const userId = resolveRoleUserId(role);
  const demoUser = snapshot.users.find((u) => u.id === userId) ?? snapshot.users[0];
  const displayName =
    !isDemoMode && sessionUser ? sessionUser.name : (demoUser?.name ?? "User");
  const displayIubId =
    !isDemoMode && sessionUser ? sessionUser.iubId : demoUser?.iubId;
  const displayTitle = demoUser?.title;
  const displayOfficeRoom = demoUser?.officeRoom;

  const userNotifications = snapshot.notifications.filter(
    (n) => n.userId === userId
  );
  const unreadNotifications = userNotifications.filter((n) => !n.isRead).length;

  const navItems = useMemo<AppShellNavItem[]>(() => {
    if (role === "student") {
      const pendingProposals = snapshot.proposals.filter(
        (p) =>
          p.studentId === userId &&
          (p.status === "appointment_offered" || p.status === "sent")
      ).length;
      const activeApplications = snapshot.applications.filter(
        (a) =>
          a.studentId === userId &&
          (a.status === "submitted" ||
            a.status === "under_review" ||
            a.status === "shortlisted")
      ).length;
      const unreadChannels = snapshot.channels
        .filter((c) => c.studentId === userId)
        .reduce((sum, c) => sum + getChannelUnreadCount(c, userId), 0);

      return [
        {
          id: "student-home",
          label: "Home",
          shortLabel: "Home",
          href: "/student",
          icon: <Home className="size-4" strokeWidth={1.75} />,
        },
        {
          id: "student-browse",
          label: "Browse projects",
          shortLabel: "Browse",
          href: "/student/browse",
          icon: <Compass className="size-4" strokeWidth={1.75} />,
        },
        {
          id: "student-applications",
          label: "Applications",
          shortLabel: "Apps",
          href: "/student/applications",
          icon: <ClipboardList className="size-4" strokeWidth={1.75} />,
          badgeCount: activeApplications,
        },
        {
          id: "student-proposals",
          label: "Proposals",
          shortLabel: "Proposals",
          href: "/student/proposals",
          icon: <Lightbulb className="size-4" strokeWidth={1.75} />,
          badgeCount: pendingProposals,
        },
        {
          id: "student-propose-new",
          label: "Propose idea",
          shortLabel: "Propose",
          href: "/student/proposals/new",
          icon: <FilePlus2 className="size-4" strokeWidth={1.75} />,
        },
        {
          id: "student-channels",
          label: "Channels",
          shortLabel: "Channels",
          href: "/student/channels",
          icon: <MessageSquare className="size-4" strokeWidth={1.75} />,
          badgeCount: unreadChannels,
        },
        {
          id: "student-notifications",
          label: "Notifications",
          shortLabel: "Alerts",
          href: "/notifications",
          icon: <Bell className="size-4" strokeWidth={1.75} />,
          badgeCount: unreadNotifications,
        },
        {
          id: "student-deadlines",
          label: "Deadlines",
          shortLabel: "Dates",
          href: "/student/deadlines",
          icon: <Clock className="size-4" strokeWidth={1.75} />,
        },
        {
          id: "student-profile",
          label: "Profile & setup",
          shortLabel: "Profile",
          href: "/student/profile",
          icon: <UserCircle className="size-4" strokeWidth={1.75} />,
        },
      ];
    }

    if (role === "faculty") {
      const unreadApps = snapshot.applications.filter(
        (a) => a.facultyId === userId && a.status === "submitted"
      ).length;
      const newProposals = snapshot.proposals.filter(
        (p) => p.facultyId === userId && p.status === "sent"
      ).length;
      const activeChannels = snapshot.channels.filter(
        (c) => c.facultyId === userId && c.status === "active"
      ).length;
      const unreadFacultyChannels = snapshot.channels
        .filter((c) => c.facultyId === userId)
        .reduce((sum, c) => sum + getChannelUnreadCount(c, userId), 0);

      return [
        {
          id: "faculty-home",
          label: "Faculty home",
          shortLabel: "Home",
          href: "/faculty",
          icon: <Home className="size-4" strokeWidth={1.75} />,
        },
        {
          id: "faculty-applicants",
          label: "Applicants",
          shortLabel: "Applicants",
          href: "/faculty/applicants",
          icon: <Inbox className="size-4" strokeWidth={1.75} />,
          badgeCount: unreadApps,
        },
        {
          id: "faculty-proposals",
          label: "Student proposals",
          shortLabel: "Proposals",
          href: "/faculty/proposals",
          icon: <Lightbulb className="size-4" strokeWidth={1.75} />,
          badgeCount: newProposals,
        },
        {
          id: "faculty-postings",
          label: "My postings",
          shortLabel: "Postings",
          href: "/faculty/postings",
          icon: <Briefcase className="size-4" strokeWidth={1.75} />,
        },
        {
          id: "faculty-students",
          label: "Active students",
          shortLabel: "Students",
          href: "/faculty/students",
          icon: <Users className="size-4" strokeWidth={1.75} />,
          badgeCount: activeChannels,
        },
        {
          id: "faculty-channels",
          label: "Channels",
          shortLabel: "Channels",
          href: "/faculty/channels",
          icon: <MessageSquare className="size-4" strokeWidth={1.75} />,
          badgeCount: unreadFacultyChannels,
        },
        {
          id: "faculty-notifications",
          label: "Notifications",
          shortLabel: "Alerts",
          href: "/notifications",
          icon: <Bell className="size-4" strokeWidth={1.75} />,
          badgeCount: unreadNotifications,
        },
        {
          id: "faculty-postings-new",
          label: "New posting",
          shortLabel: "New post",
          href: "/faculty/postings/new",
          icon: <FilePlus2 className="size-4" strokeWidth={1.75} />,
        },
      ];
    }

    const overdueCount = snapshot.applications.filter(
      (a) =>
        a.status === "submitted" &&
        a.waitingDays >= 5 &&
        !a.facultyNotifiedByStaffAt
    ).length;

    return [
      {
        id: "staff-home",
        label: "Staff home",
        shortLabel: "Home",
        href: "/staff",
        icon: <Home className="size-4" strokeWidth={1.75} />,
      },
      {
        id: "staff-post-for-faculty",
        label: "Post for faculty",
        shortLabel: "Post proxy",
        href: "/staff/post-for-faculty",
        icon: <FilePlus2 className="size-4" strokeWidth={1.75} />,
      },
      {
        id: "staff-postings",
        label: "All postings",
        shortLabel: "Postings",
        href: "/staff/postings",
        icon: <Briefcase className="size-4" strokeWidth={1.75} />,
      },
      {
        id: "staff-waiting",
        label: "Waiting 5+ days",
        shortLabel: "Waiting",
        href: "/staff/applicants",
        icon: <Inbox className="size-4" strokeWidth={1.75} />,
        badgeCount: overdueCount,
      },
      {
        id: "staff-faculty",
        label: "Faculty status",
        shortLabel: "Faculty",
        href: "/staff#staff-faculty",
        icon: <Users className="size-4" strokeWidth={1.75} />,
      },
      {
        id: "staff-notifications",
        label: "Notifications",
        shortLabel: "Alerts",
        href: "/notifications",
        icon: <Bell className="size-4" strokeWidth={1.75} />,
        badgeCount: unreadNotifications,
      },
    ];
  }, [role, snapshot.applications, snapshot.channels, snapshot.proposals, unreadNotifications, userId]);

  const userSubtitle =
    role === "student"
      ? displayIubId
        ? `ID ${displayIubId} · CSE`
        : "CSE Student"
      : role === "faculty"
        ? !isDemoMode && sessionUser
          ? `${sessionUser.email} · CSE`
          : `${displayTitle ?? "Faculty"} · ${displayOfficeRoom ?? "CSE"}`
        : !isDemoMode && sessionUser
          ? `${sessionUser.email} · CSE Office`
          : `${displayTitle ?? "CSE Office"} · ${displayOfficeRoom ?? "BC 5002"}`;

  return (
    <AppShell
      role={role}
      userName={displayName}
      userSubtitle={userSubtitle}
      navItems={navItems}
      unreadCount={unreadNotifications}
      onOpenNotifications={() => setNotificationsOpen(true)}
      isDemoMode={isDemoMode}
      hasInlineDemoToolbar={isDemoMode}
      onOpenDemoDrawer={isDemoMode ? () => setDemoDrawerOpen(true) : undefined}
      onSignOut={
        !isDemoMode && sessionUser
          ? () => {
              void signOutUser().finally(() => {
                router.push("/signin");
                router.refresh();
              });
            }
          : undefined
      }
      pageTitle={resolvePortalPageTitle(pathname, pageTitle)}
    >
      <div className="mx-auto max-w-6xl">
        {isDemoMode ? (
          <DemoToolbar
            currentRole={role}
            variant="inline"
            isAdminSandbox={isAdminSandbox}
            isDrawerOpen={demoDrawerOpen}
            onDrawerOpenChange={setDemoDrawerOpen}
          />
        ) : null}
        {children}
      </div>

      {/* Live Notifications Modal */}
      <AppModal
        isOpen={notificationsOpen}
        onOpenChange={setNotificationsOpen}
        title="Notifications"
        subtitle={`${unreadNotifications} unread for ${displayName}`}
        size="md"
      >
        <div className="space-y-4">
          {userNotifications.length === 0 ? (
            <p className="text-sm text-[var(--ink-secondary)]">
              You have no notifications right now.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border-default)] border-y border-[var(--border-default)]">
              {userNotifications.map((notif) => (
                <li key={notif.id} className="space-y-1.5 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p
                      className={cn(
                        "text-sm text-[var(--ink-primary)]",
                        !notif.isRead ? "font-semibold" : "font-medium"
                      )}
                    >
                      {notif.title}
                    </p>
                    <span className="font-mono-id text-xs text-[var(--ink-muted)]">
                      {formatTimestamp(notif.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {notif.body}
                  </p>
                  <div className="pt-1">
                    <Link
                      href={
                        notif.actionUrl === "/student#active-channel"
                          ? "/student/channels"
                          : notif.actionUrl === "/student#meeting-offer"
                            ? "/student/proposals"
                            : notif.actionUrl === "/faculty#faculty-queue"
                              ? notif.category === "proposals"
                                ? "/faculty/proposals"
                                : "/faculty/applicants"
                              : notif.actionUrl === "/staff#staff-waiting"
                                ? "/staff/applicants"
                                : notif.actionUrl
                      }
                      onClick={() => {
                        void repository.markNotificationRead(notif.id);
                        setNotificationsOpen(false);
                      }}
                      className="inline-flex min-h-[44px] md:min-h-[36px] items-center text-xs font-semibold text-[var(--accent-primary)] hover:underline"
                    >
                      Jump to item
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            {unreadNotifications > 0 ? (
              <AppButton
                variant="outline"
                onPress={() => {
                  void repository.markAllNotificationsRead(userId);
                }}
                leftIcon={<CheckCheck className="size-4" strokeWidth={1.75} />}
              >
                Mark all read
              </AppButton>
            ) : (
              <span className="text-xs text-[var(--ink-muted)]">All caught up</span>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/notifications"
                onClick={() => setNotificationsOpen(false)}
                className="inline-flex min-h-[44px] md:min-h-[38px] items-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
              >
                View all notifications
              </Link>
              <AppButton
                variant="primary"
                onPress={() => setNotificationsOpen(false)}
              >
                Close
              </AppButton>
            </div>
          </div>
        </div>
      </AppModal>
    </AppShell>
  );
}
