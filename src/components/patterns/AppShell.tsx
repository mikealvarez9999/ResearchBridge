"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import {
  Bell,
  BookMarked,
  BookOpenCheck,
  Building2,
  Contrast,
  GraduationCap,
  LogOut,
  Menu,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sun,
  X,
} from "lucide-react";
import { AppModal } from "@/components/ui/AppModal";
import { cn } from "@/lib/utils";

export type AppShellRole = "student" | "faculty" | "staff";

export interface AppShellNavItem {
  id: string;
  label: string;
  shortLabel?: string;
  href: string;
  icon: ReactNode;
  badgeCount?: number;
}

export interface AppShellProps {
  role: AppShellRole;
  roleLabel?: string;
  userName: string;
  userSubtitle: string;
  navItems: AppShellNavItem[];
  unreadCount?: number;
  onOpenNotifications?: () => void;
  isDemoMode?: boolean;
  onOpenDemoDrawer?: () => void;
  onSignOut?: () => void;
  /** When true, hides the desktop top-bar Demo Controls button so an inline DemoToolbar is the single desktop control surface. */
  hasInlineDemoToolbar?: boolean;
  pageTitle?: string;
  children: ReactNode;
}

const ROLE_META: Record<
  AppShellRole,
  { label: string; shortLabel: string; icon: ReactNode }
> = {
  student: {
    label: "Student · CSE",
    shortLabel: "Student",
    icon: <GraduationCap className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  faculty: {
    label: "Faculty Supervisor · CSE",
    shortLabel: "Faculty",
    icon: <BookOpenCheck className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  staff: {
    label: "Department Staff · CSE",
    shortLabel: "Staff",
    icon: <Building2 className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
};

const THEME_OPTIONS = [
  { id: "light", label: "Light", icon: <Sun className="size-3.5" strokeWidth={1.75} aria-hidden="true" /> },
  { id: "dark", label: "Dark", icon: <Moon className="size-3.5" strokeWidth={1.75} aria-hidden="true" /> },
  {
    id: "high-contrast",
    label: "High-Contrast",
    icon: <Contrast className="size-3.5" strokeWidth={1.75} aria-hidden="true" />,
  },
] as const;

interface QuickJumpEntry {
  id: string;
  label: string;
  meta: string;
  icon: ReactNode;
  onSelect: () => void;
}

/**
 * Responsive ResearchBridge AppShell:
 * - Animated collapsible desktop sidebar (248px expanded / 68px icon rail) via motion/react
 * - Prominent Current Role Indicator pill
 * - Single-row sticky top bar across 390px, 768px, 1024px, and 1440px
 * - Cmd/Ctrl+K Quick-Jump command palette with ArrowUp/Down/Enter + theme switching
 * - Focus-trapped Tablet slide-over dialog + mobile fixed bottom nav (4 primary items + More sheet)
 */
export function AppShell({
  role,
  roleLabel,
  userName,
  userSubtitle,
  navItems,
  unreadCount = 0,
  onOpenNotifications,
  isDemoMode = false,
  onOpenDemoDrawer,
  onSignOut,
  hasInlineDemoToolbar = false,
  pageTitle = "ResearchBridge",
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();

  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [tabletDrawerOpen, setTabletDrawerOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [quickJumpQuery, setQuickJumpQuery] = useState("");
  const [quickJumpIndex, setQuickJumpIndex] = useState(0);

  const tabletMenuButtonRef = useRef<HTMLButtonElement | null>(null);
  const tabletCloseButtonRef = useRef<HTMLButtonElement | null>(null);
  const tabletDrawerRef = useRef<HTMLElement | null>(null);
  const wasTabletOpenRef = useRef(false);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setQuickJumpOpen((prev) => !prev);
      }
      if (event.key === "Escape" && tabletDrawerOpen) {
        setTabletDrawerOpen(false);
      }
      if (event.key === "Tab" && tabletDrawerOpen && tabletDrawerRef.current) {
        const focusables = tabletDrawerRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [tabletDrawerOpen]);

  useEffect(() => {
    if (tabletDrawerOpen) {
      wasTabletOpenRef.current = true;
      tabletCloseButtonRef.current?.focus();
    } else if (wasTabletOpenRef.current) {
      wasTabletOpenRef.current = false;
      tabletMenuButtonRef.current?.focus();
    }
  }, [tabletDrawerOpen]);

  const currentRole = ROLE_META[role];
  const resolvedRoleLabel = roleLabel ?? currentRole.label;
  const activeTheme = mounted ? theme ?? "light" : "light";

  const primaryMobileNav = useMemo(() => navItems.slice(0, 4), [navItems]);
  const secondaryMobileNav = useMemo(() => navItems.slice(4), [navItems]);

  const quickJumpEntries = useMemo<QuickJumpEntry[]>(() => {
    const navEntries: QuickJumpEntry[] = navItems.map((item) => ({
      id: `nav-${item.id}`,
      label: item.label,
      meta: item.href,
      icon: item.icon,
      onSelect: () => {
        setQuickJumpOpen(false);
        setQuickJumpQuery("");
        router.push(item.href);
      },
    }));
    const themeEntries: QuickJumpEntry[] = THEME_OPTIONS.map((opt) => ({
      id: `theme-${opt.id}`,
      label: `Switch to ${opt.label} theme`,
      meta: "Theme",
      icon: opt.icon,
      onSelect: () => {
        setTheme(opt.id);
        setQuickJumpOpen(false);
        setQuickJumpQuery("");
      },
    }));
    return [...navEntries, ...themeEntries];
  }, [navItems, router, setTheme]);

  const filteredQuickJump = useMemo(() => {
    const q = quickJumpQuery.trim().toLowerCase();
    if (!q) return quickJumpEntries;
    return quickJumpEntries.filter(
      (entry) =>
        entry.label.toLowerCase().includes(q) ||
        entry.meta.toLowerCase().includes(q)
    );
  }, [quickJumpEntries, quickJumpQuery]);

  const safeActiveIndex =
    filteredQuickJump.length === 0
      ? -1
      : Math.min(quickJumpIndex, filteredQuickJump.length - 1);

  function handleQuickJumpKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (filteredQuickJump.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setQuickJumpIndex((prev) => (prev + 1) % filteredQuickJump.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setQuickJumpIndex((prev) =>
        (prev - 1 + filteredQuickJump.length) % filteredQuickJump.length
      );
    } else if (event.key === "Enter" && safeActiveIndex >= 0) {
      event.preventDefault();
      filteredQuickJump[safeActiveIndex]?.onSelect();
    }
  }

  function isRouteActive(href: string) {
    if (href.includes("#")) return false;
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className="flex min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      {/* Desktop collapsible sidebar (>= 1024px) */}
      <m.aside
        aria-label="Primary sidebar"
        initial={false}
        animate={{ width: sidebarCollapsed ? 68 : 248 }}
        transition={{ type: "spring", stiffness: 320, damping: 32 }}
        className="hidden lg:flex shrink-0 flex-col border-r border-[var(--border-default)] bg-[var(--surface-card)]"
      >
        <div
          className={cn(
            "flex h-16 items-center border-b border-[var(--border-default)] px-3",
            sidebarCollapsed ? "justify-center" : "justify-between gap-2"
          )}
        >
          {!sidebarCollapsed ? (
            <Link
              href={navItems[0]?.href ?? "/"}
              className="flex items-center gap-2.5 rounded-[var(--radius-control)] px-2 py-1.5 text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
              aria-label="ResearchBridge workspace home"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]">
                <BookMarked className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span className="font-heading text-lg font-bold tracking-tight">
                ResearchBridge
              </span>
            </Link>
          ) : null}

          <button
            type="button"
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            aria-expanded={!sidebarCollapsed}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--ink-secondary)] transition-colors duration-150 hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="size-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <PanelLeftClose className="size-4" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Prominent Current Role Indicator inside sidebar */}
        <div className="border-b border-[var(--border-default)] p-3">
          <div
            title={resolvedRoleLabel}
            className={cn(
              "flex items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2.5 py-2 text-[var(--accent-soft-fg)]",
              sidebarCollapsed && "justify-center px-0"
            )}
          >
            {currentRole.icon}
            {!sidebarCollapsed ? (
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold leading-tight">
                  {resolvedRoleLabel}
                </p>
              </div>
            ) : (
              <span className="sr-only">{resolvedRoleLabel}</span>
            )}
          </div>
        </div>

        {/* Navigation links */}
        <nav aria-label="Workspace navigation" className="flex-1 space-y-1 p-2.5">
          {navItems.map((item) => {
            const active = isRouteActive(item.href);
            const hasBadge =
              typeof item.badgeCount === "number" && item.badgeCount > 0;
            const collapsedAriaLabel = hasBadge
              ? `${item.label} (${item.badgeCount})`
              : item.label;
            return (
              <Link
                key={item.id}
                href={item.href}
                title={sidebarCollapsed ? collapsedAriaLabel : undefined}
                aria-current={active ? "page" : undefined}
                aria-label={sidebarCollapsed ? collapsedAriaLabel : undefined}
                className={cn(
                  "relative flex min-h-[42px] items-center gap-3 rounded-[var(--radius-control)] px-3 text-sm font-medium transition-colors duration-150",
                  active
                    ? "border border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]"
                    : "border border-transparent text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]",
                  sidebarCollapsed && "justify-center px-0"
                )}
              >
                <span aria-hidden="true" className="inline-flex shrink-0">
                  {item.icon}
                </span>
                {!sidebarCollapsed ? (
                  <>
                    <span className="flex-1 truncate">{item.label}</span>
                    {hasBadge ? (
                      <span className="tabular-nums rounded-full bg-[var(--accent-primary)] px-2 py-0.5 text-xs font-semibold text-[var(--accent-primary-fg)]">
                        {item.badgeCount}
                      </span>
                    ) : null}
                  </>
                ) : hasBadge ? (
                  <span
                    aria-hidden="true"
                    className="tabular-nums absolute right-0.5 top-0.5 flex min-w-5 items-center justify-center rounded-full bg-[var(--accent-primary)] px-1 text-xs font-semibold leading-4 text-[var(--accent-primary-fg)]"
                  >
                    {item.badgeCount}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        {/* User summary footer */}
        <div className="border-t border-[var(--border-default)] p-3">
          {!sidebarCollapsed ? (
            <div className="space-y-0.5 px-1">
              <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                {userName}
              </p>
              <p className="truncate text-xs text-[var(--ink-muted)]">{userSubtitle}</p>
            </div>
          ) : (
            <div
              title={`${userName}, ${userSubtitle}`}
              className="mx-auto flex size-9 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-xs font-semibold text-[var(--ink-primary)]"
              aria-label={`${userName}, ${userSubtitle}`}
            >
              {userName
                .split(" ")
                .map((part) => part[0])
                .slice(0, 2)
                .join("")}
            </div>
          )}
        </div>
      </m.aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Single-Row Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2.5 border-b border-[var(--border-default)] bg-[var(--surface-card)] px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            {/* Tablet drawer trigger (768px-1023px) */}
            <button
              ref={tabletMenuButtonRef}
              type="button"
              onClick={() => setTabletDrawerOpen(true)}
              aria-expanded={tabletDrawerOpen}
              aria-haspopup="dialog"
              aria-label="Open navigation menu"
              className="hidden md:inline-flex lg:hidden min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--surface-subtle)]"
            >
              <Menu className="size-5" strokeWidth={1.75} aria-hidden="true" />
            </button>

            <span className="truncate font-heading text-lg font-semibold text-[var(--ink-primary)]">
              {pageTitle}
            </span>

            {/* Show Role Pill in top bar when desktop sidebar is collapsed or on tablet/mobile */}
            <span
              className={cn(
                "hidden sm:inline-flex shrink-0 items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-soft-fg)]",
                !sidebarCollapsed && "lg:hidden"
              )}
            >
              {currentRole.icon}
              <span>{resolvedRoleLabel}</span>
            </span>
          </div>

          {/* Right Controls: Quick Jump, Theme Switcher (md+), Notifications, Mobile Demo Trigger */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setQuickJumpOpen(true)}
              aria-expanded={quickJumpOpen}
              aria-haspopup="dialog"
              className="hidden sm:inline-flex min-h-[44px] md:min-h-[38px] items-center gap-2 whitespace-nowrap rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3 text-xs font-medium text-[var(--ink-secondary)] transition-colors duration-150 hover:bg-[var(--surface-card-hover)] hover:text-[var(--ink-primary)]"
            >
              <Search className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Quick jump</span>
              <kbd
                aria-hidden="true"
                className="hidden xl:inline rounded border border-[var(--border-default)] bg-[var(--surface-card)] px-1.5 py-0.5 font-mono-id text-xs text-[var(--ink-muted)]"
              >
                Cmd/Ctrl+K
              </kbd>
              <span className="sr-only"> (Cmd or Ctrl plus K)</span>
            </button>

            {/* Theme switcher visible md+ (on <md mobile, lives inside Mobile More sheet to avoid chrome crowding) */}
            <div
              role="group"
              aria-label="Color theme"
              className="hidden md:inline-flex items-center rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-0.5"
            >
              {THEME_OPTIONS.map((opt) => {
                const selected = activeTheme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTheme(opt.id)}
                    aria-pressed={selected}
                    aria-label={opt.label}
                    title={opt.label}
                    className={cn(
                      "inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-[var(--radius-control)] px-2.5 text-xs font-medium transition-colors duration-150",
                      selected
                        ? "bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]"
                        : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                    )}
                  >
                    {opt.icon}
                    <span className="hidden xl:inline">{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Notification Bell: opens inline Notifications modal when handler supplied */}
            {onOpenNotifications ? (
              <button
                type="button"
                onClick={onOpenNotifications}
                className="relative inline-flex min-h-[44px] min-w-[44px] md:min-h-[38px] md:min-w-[38px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--surface-subtle)]"
              >
                <Bell className="size-4" strokeWidth={1.75} aria-hidden="true" />
                <span className="sr-only">Notifications</span>
                {unreadCount > 0 ? (
                  <span className="tabular-nums absolute -right-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-[var(--accent-primary)] px-1 text-xs font-semibold leading-4 text-[var(--accent-primary-fg)]">
                    {unreadCount}
                    <span className="sr-only"> unread</span>
                  </span>
                ) : null}
              </button>
            ) : (
              <Link
                href="/signin"
                className="relative inline-flex min-h-[44px] min-w-[44px] md:min-h-[38px] md:min-w-[38px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--surface-subtle)]"
              >
                <Bell className="size-4" strokeWidth={1.75} aria-hidden="true" />
                <span className="sr-only">Notifications</span>
                {unreadCount > 0 ? (
                  <span className="tabular-nums absolute -right-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-[var(--accent-primary)] px-1 text-xs font-semibold leading-4 text-[var(--accent-primary-fg)]">
                    {unreadCount}
                    <span className="sr-only"> unread</span>
                  </span>
                ) : null}
              </Link>
            )}

            {isDemoMode && onOpenDemoDrawer ? (
              <button
                type="button"
                onClick={onOpenDemoDrawer}
                className={cn(
                  "inline-flex min-h-[44px] md:min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-[var(--radius-control)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3 text-xs font-semibold text-[var(--status-warning-fg)] transition-opacity duration-150 hover:opacity-90",
                  hasInlineDemoToolbar && "md:hidden"
                )}
              >
                Demo Controls
              </button>
            ) : !isDemoMode && onSignOut ? (
              <div className="flex items-center gap-2">
                <span className="hidden max-w-[160px] truncate rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--ink-primary)] md:inline-block">
                  {userName}
                </span>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex min-h-[44px] md:min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-xs font-medium text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--surface-subtle)]"
                >
                  <LogOut className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Sign out</span>
                </button>
              </div>
            ) : null}
          </div>
        </header>

        {/* Main Content */}
        <main
          id="main-content"
          className="flex-1 px-4 py-6 pb-24 md:pb-8 lg:px-8"
        >
          {children}
        </main>
      </div>

      {/* Tablet Slide-Over Focus-Trapped Dialog Drawer (768px - 1023px) */}
      <AnimatePresence>
        {tabletDrawerOpen ? (
          <div className="fixed inset-0 z-50 hidden md:flex lg:hidden">
            <m.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setTabletDrawerOpen(false)}
              className="fixed inset-0 bg-[var(--ink-primary)]/40"
              aria-hidden="true"
            />
            <m.aside
              ref={tabletDrawerRef}
              role="dialog"
              aria-modal="true"
              aria-label="Tablet navigation menu"
              initial={{ x: -272 }}
              animate={{ x: 0 }}
              exit={{ x: -272 }}
              transition={{ duration: 0.2 }}
              className="relative z-10 flex w-68 flex-col border-r border-[var(--border-strong)] bg-[var(--surface-card)] p-4"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
                <span className="font-heading text-lg font-semibold">ResearchBridge</span>
                <button
                  ref={tabletCloseButtonRef}
                  type="button"
                  onClick={() => setTabletDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-default)] transition-colors duration-150 hover:bg-[var(--surface-subtle)]"
                >
                  <X className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>

              <div className="my-3 flex items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3 py-2 text-xs font-semibold text-[var(--accent-soft-fg)]">
                {currentRole.icon}
                <span>{resolvedRoleLabel}</span>
              </div>

              <nav aria-label="Drawer links" className="flex-1 space-y-1">
                {navItems.map((item) => {
                  const active = isRouteActive(item.href);
                  const hasBadge =
                    typeof item.badgeCount === "number" && item.badgeCount > 0;
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setTabletDrawerOpen(false)}
                      className={cn(
                        "flex min-h-[44px] items-center gap-3 rounded-[var(--radius-control)] px-3 text-sm font-medium",
                        active
                          ? "border border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]"
                          : "text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
                      )}
                    >
                      <span aria-hidden="true">{item.icon}</span>
                      <span className="flex-1 truncate">{item.label}</span>
                      {hasBadge ? (
                        <span className="tabular-nums rounded-full bg-[var(--accent-primary)] px-2 py-0.5 text-xs font-semibold text-[var(--accent-primary-fg)]">
                          {item.badgeCount}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </nav>

              <div className="border-t border-[var(--border-default)] pt-3">
                <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                  {userName}
                </p>
                <p className="truncate text-xs text-[var(--ink-muted)]">{userSubtitle}</p>
              </div>
            </m.aside>
          </div>
        ) : null}
      </AnimatePresence>

      {/* Mobile Fixed Bottom Navigation (< 768px) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-[var(--border-strong)] bg-[var(--surface-card)] px-1.5 py-1.5 md:hidden"
      >
        {primaryMobileNav.map((item) => {
          const active = isRouteActive(item.href);
          const hasBadge =
            typeof item.badgeCount === "number" && item.badgeCount > 0;
          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-[var(--radius-control)] px-2 text-xs font-medium",
                active
                  ? "bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]"
                  : "text-[var(--ink-secondary)]"
              )}
            >
              <span aria-hidden="true">{item.icon}</span>
              <span className="text-xs leading-tight">
                {item.shortLabel ?? item.label}
              </span>
              {hasBadge ? (
                <span className="tabular-nums absolute right-0.5 top-0 flex min-w-5 items-center justify-center rounded-full bg-[var(--accent-primary)] px-1 text-xs font-semibold leading-4 text-[var(--accent-primary-fg)]">
                  {item.badgeCount}
                </span>
              ) : null}
            </Link>
          );
        })}

        <button
          type="button"
          onClick={() => setMobileMoreOpen(true)}
          aria-expanded={mobileMoreOpen}
          aria-haspopup="dialog"
          aria-label="More navigation and settings"
          className="flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-[var(--radius-control)] px-2 text-xs font-medium text-[var(--ink-secondary)]"
        >
          <MoreHorizontal className="size-5" strokeWidth={1.75} aria-hidden="true" />
          <span className="text-xs leading-tight">More</span>
        </button>
      </nav>

      {/* Mobile More Sheet */}
      <AppModal
        isOpen={mobileMoreOpen}
        onOpenChange={setMobileMoreOpen}
        title="Menu & preferences"
        subtitle={`${userName} (${resolvedRoleLabel})`}
        size="sm"
      >
        <div className="space-y-4">
          {secondaryMobileNav.length > 0 ? (
            <div className="space-y-1">
              {secondaryMobileNav.map((item) => {
                const active = isRouteActive(item.href);
                const hasBadge =
                  typeof item.badgeCount === "number" && item.badgeCount > 0;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setMobileMoreOpen(false)}
                    className={cn(
                      "flex min-h-[44px] items-center gap-3 rounded-[var(--radius-control)] px-3 text-sm font-medium",
                      active
                        ? "border border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]"
                        : "text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                    )}
                  >
                    <span aria-hidden="true">{item.icon}</span>
                    <span className="flex-1">{item.label}</span>
                    {hasBadge ? (
                      <span className="tabular-nums rounded-full bg-[var(--accent-primary)] px-2 py-0.5 text-xs font-semibold text-[var(--accent-primary-fg)]">
                        {item.badgeCount}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          ) : null}

          <div className="space-y-2 border-t border-[var(--border-default)] pt-3">
            <p className="text-xs font-semibold text-[var(--ink-muted)]">Color theme</p>
            <div className="grid grid-cols-3 gap-2">
              {THEME_OPTIONS.map((opt) => {
                const selected = activeTheme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTheme(opt.id)}
                    aria-pressed={selected}
                    className={cn(
                      "inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[var(--radius-control)] border px-2 text-xs font-medium",
                      selected
                        ? "border-[var(--border-strong)] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]"
                        : "border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--ink-primary)]"
                    )}
                  >
                    {opt.icon}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setMobileMoreOpen(false);
              setQuickJumpOpen(true);
            }}
            className="flex min-h-[44px] w-full items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3 text-sm font-medium text-[var(--ink-primary)]"
          >
            <Search className="size-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Open Quick Jump</span>
          </button>

          <Link
            href="/signin"
            onClick={() => setMobileMoreOpen(false)}
            className="flex min-h-[44px] w-full items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-card)] px-3 text-sm font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
          >
            Switch account or sign out
          </Link>
        </div>
      </AppModal>

      {/* Cmd/Ctrl+K Quick-Jump Command Palette */}
      <AppModal
        isOpen={quickJumpOpen}
        onOpenChange={(open) => {
          setQuickJumpOpen(open);
          if (!open) {
            setQuickJumpQuery("");
            setQuickJumpIndex(0);
          }
        }}
        title="Quick jump"
        subtitle="Jump to any destination or switch theme using Up/Down and Enter."
        size="md"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 focus-within:outline focus-within:outline-[var(--focus-ring-width)] focus-within:outline-offset-2 focus-within:outline-[var(--focus-ring-color)]">
            <Search
              className="size-4 shrink-0 text-[var(--ink-muted)]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              type="text"
              autoFocus
              value={quickJumpQuery}
              onChange={(e) => {
                setQuickJumpQuery(e.target.value);
                setQuickJumpIndex(0);
              }}
              onKeyDown={handleQuickJumpKeyDown}
              placeholder="Filter destinations or themes..."
              aria-label="Filter destinations or themes"
              className="min-h-[44px] w-full bg-transparent text-sm text-[var(--ink-primary)] focus:outline-none placeholder:text-[var(--ink-muted)]"
            />
          </div>

          <div className="space-y-1" role="listbox" aria-label="Quick jump results">
            {filteredQuickJump.map((entry, idx) => {
              const isHighlighted = idx === safeActiveIndex;
              return (
                <button
                  key={entry.id}
                  type="button"
                  role="option"
                  aria-selected={isHighlighted}
                  onMouseEnter={() => setQuickJumpIndex(idx)}
                  onClick={entry.onSelect}
                  className={cn(
                    "flex min-h-[44px] w-full items-center justify-between rounded-[var(--radius-control)] px-3 text-left text-sm font-medium transition-colors duration-150",
                    isHighlighted
                      ? "border border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]"
                      : "border border-transparent text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <span aria-hidden="true">{entry.icon}</span>
                    <span>{entry.label}</span>
                  </span>
                  <span className="font-mono-id text-xs text-[var(--ink-muted)]">
                    {entry.meta}
                  </span>
                </button>
              );
            })}
            {filteredQuickJump.length === 0 ? (
              <p className="px-3 py-2 text-sm text-[var(--ink-muted)]">
                No destinations or themes match that search.
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-default)] pt-2 text-xs text-[var(--ink-muted)]">
            <span>Use Up/Down arrows to highlight, Enter to select</span>
            <span>Esc to close</span>
          </div>
        </div>
      </AppModal>
    </div>
  );
}
