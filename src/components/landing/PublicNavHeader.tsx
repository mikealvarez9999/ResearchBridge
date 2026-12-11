"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { ArrowLeft, BookMarked, Contrast, LogOut, Moon, Sun } from "lucide-react";
import { signOutUser } from "@/lib/auth/client";
import type { SessionUser } from "@/lib/types/domain";
import { cn } from "@/lib/utils";

const THEME_OPTIONS = [
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
  { id: "high-contrast", label: "High-Contrast", icon: Contrast },
] as const;

export interface PublicNavHeaderProps {
  showAnchorLinks?: boolean;
  sessionUser?: SessionUser | null;
}

export function PublicNavHeader({
  showAnchorLinks = true,
  sessionUser = null,
}: PublicNavHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [signingOut, setSigningOut] = useState(false);
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const activeTheme = mounted ? theme ?? "light" : "light";
  const isSignInPage = pathname === "/signin";

  const activeThemeIndex = Math.max(
    0,
    THEME_OPTIONS.findIndex((opt) => opt.id === activeTheme)
  );
  const ActiveThemeIcon = THEME_OPTIONS[activeThemeIndex]?.icon ?? Sun;
  const nextThemeOption =
    THEME_OPTIONS[(activeThemeIndex + 1) % THEME_OPTIONS.length] ??
    THEME_OPTIONS[0];

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-default)] bg-[var(--surface-card)]">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5 sm:px-8">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2.5 rounded-[var(--radius-control)] text-[var(--ink-primary)]"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]">
            <BookMarked className="size-4" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span className="font-heading text-lg font-semibold tracking-tight">
            ResearchBridge
          </span>
          <span className="hidden rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-2 py-0.5 font-mono-id text-xs font-medium text-[var(--ink-secondary)] sm:inline-block">
            IUB CSE
          </span>
        </Link>

        {showAnchorLinks ? (
          <nav
            aria-label="Primary landing navigation"
            className="hidden items-center gap-1 md:flex"
          >
            <a
              href="#workflow"
              className="inline-flex min-h-[40px] items-center rounded-[var(--radius-control)] px-3 text-sm font-medium text-[var(--ink-secondary)] transition-colors duration-150 hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
            >
              Workflow
            </a>
            <a
              href="#iub-access"
              className="inline-flex min-h-[40px] items-center rounded-[var(--radius-control)] px-3 text-sm font-medium text-[var(--ink-secondary)] transition-colors duration-150 hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
            >
              IUB Access
            </a>
            <Link
              href="/student"
              className="inline-flex min-h-[40px] items-center rounded-[var(--radius-control)] px-3 text-sm font-medium text-[var(--ink-secondary)] transition-colors duration-150 hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
            >
              Live demo
            </Link>
          </nav>
        ) : null}

        <div className="flex shrink-0 items-center gap-2">
          {/* Compact 44x44px cycle button on <sm mobile so the header stays on one crisp row */}
          <button
            type="button"
            onClick={() => setTheme(nextThemeOption.id)}
            aria-label={`Switch theme to ${nextThemeOption.label}`}
            className="inline-flex min-h-[44px] min-w-[44px] sm:hidden items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-card-hover)]"
          >
            <ActiveThemeIcon className="size-4" strokeWidth={1.75} aria-hidden="true" />
          </button>

          {/* Full 3-mode switcher on sm+ */}
          <div
            role="group"
            aria-label="Color theme"
            className="hidden sm:inline-flex items-center rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-0.5"
          >
            {THEME_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const selected = activeTheme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTheme(opt.id)}
                  aria-pressed={selected}
                  aria-label={opt.label}
                  className={cn(
                    "inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-[var(--radius-control)] px-2.5 text-xs font-medium transition-colors duration-150",
                    selected
                      ? "bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  )}
                >
                  <Icon className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden lg:inline">{opt.label}</span>
                </button>
              );
            })}
          </div>

          {isSignInPage ? (
            <Link
              href="/"
              className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3.5 text-sm font-medium text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--surface-subtle)]"
            >
              <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Home</span>
            </Link>
          ) : sessionUser ? (
            <div className="flex items-center gap-2">
              <span className="hidden rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-2.5 py-1 font-mono-id text-xs font-medium text-[var(--ink-secondary)] md:inline-block">
                {sessionUser.iubId ?? sessionUser.email}
              </span>
              {sessionUser.status === "active" ? (
                <Link
                  href="/auth/redirect"
                  className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-3.5 text-sm font-medium text-[var(--accent-primary-fg)] transition-colors duration-150 hover:bg-[var(--accent-primary-hover)]"
                >
                  Open portal
                </Link>
              ) : null}
              <button
                type="button"
                disabled={signingOut}
                onClick={async () => {
                  setSigningOut(true);
                  try {
                    await signOutUser();
                  } finally {
                    router.push("/signin");
                    router.refresh();
                  }
                }}
                className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm font-medium text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--surface-subtle)] disabled:opacity-60"
              >
                <LogOut className="size-4" strokeWidth={1.75} aria-hidden="true" />
                <span>{signingOut ? "Signing out..." : "Sign out"}</span>
              </button>
            </div>
          ) : (
            <Link
              href="/signin"
              className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-medium text-[var(--accent-primary-fg)] transition-colors duration-150 hover:bg-[var(--accent-primary-hover)]"
            >
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
