"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpenCheck,
  Building2,
  GraduationCap,
  ShieldCheck,
} from "lucide-react";
import { AppButton } from "@/components/ui/AppButton";
import { notifyToast } from "@/components/ui/ToastRegion";
import { signInWithIubGoogle } from "@/lib/auth/client";
import { useDemoStore } from "@/lib/data/use-demo-store";
import type { UserRole } from "@/lib/types/domain";

const DEMO_CARDS: Array<{
  role: UserRole;
  title: string;
  persona: string;
  subtitle: string;
  route: string;
  icon: typeof GraduationCap;
}> = [
  {
    role: "student",
    title: "Student · CSE",
    persona: "DEMO STUDENT",
    subtitle: "demo.student@iub.edu.bd · Semester 9 · CGPA 3.74",
    route: "/student",
    icon: GraduationCap,
  },
  {
    role: "faculty",
    title: "Faculty Supervisor · CSE",
    persona: "DEMO PROFESSOR-1",
    subtitle: "demo.professor1@iub.edu.bd · Associate Professor",
    route: "/faculty",
    icon: BookOpenCheck,
  },
  {
    role: "staff",
    title: "Department Staff · CSE",
    persona: "DEMO STAFF",
    subtitle: "demo.staff@iub.edu.bd · Program Officer",
    route: "/staff",
    icon: Building2,
  },
];

export interface SignInClientProps {
  isDemoMode?: boolean;
  isGoogleOAuthEnabled?: boolean;
  canAccessAdminDemo?: boolean;
}

export function SignInClient({
  isDemoMode = true,
  isGoogleOAuthEnabled = false,
  canAccessAdminDemo = false,
}: SignInClientProps) {
  const router = useRouter();
  const { repository } = useDemoStore();
  const [loadingRole, setLoadingRole] = useState<string | null>(null);

  async function handleDemoQuickLogin(
    role: UserRole,
    route: string,
    persona: string
  ) {
    setLoadingRole(role);
    try {
      await repository.switchDemoRole(role);
      void fetch("/api/demo/switch-role", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ role }),
      }).catch(() => undefined);
      notifyToast(`Signed in as ${persona}`, {
        description: "Demo Mode session is isolated to this browser.",
        variant: "accent",
      });
      router.push(route);
    } catch {
      setLoadingRole(null);
      notifyToast("Could not switch demo persona", {
        description: "Try selecting the role again or refresh the page.",
        variant: "danger",
      });
    }
  }

  async function handleGoogleSignIn() {
    if (!isDemoMode && isGoogleOAuthEnabled) {
      setLoadingRole("google");
      try {
        const result = await signInWithIubGoogle("/auth/redirect");
        if (result?.error) {
          setLoadingRole(null);
          notifyToast("Could not start Google sign-in", {
            description:
              result.error.message ||
              "Verify your @iub.edu.bd account and try again.",
            variant: "danger",
          });
        }
      } catch {
        setLoadingRole(null);
        notifyToast("Could not reach Google sign-in", {
          description: "Please check your connection and try again.",
          variant: "danger",
        });
      }
      return;
    }

    if (!isDemoMode && !isGoogleOAuthEnabled) {
      notifyToast("Google sign-in is not configured yet", {
        description:
          "Contact the CSE Office or system administrator to configure Google OAuth credentials.",
        variant: "warning",
      });
      return;
    }

    setLoadingRole("google");
    notifyToast("IUB Google account verified (Demo preview)", {
      description:
        "Auto-extracted 7-digit IUB ID 2111471 from 2111471@iub.edu.bd.",
      variant: "success",
    });
    router.push("/onboarding");
  }

  return (
    <div
      className={
        isDemoMode
          ? "mx-auto grid max-w-5xl gap-8 px-5 py-12 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:py-16"
          : "mx-auto max-w-lg px-5 py-12 sm:px-8 lg:py-16"
      }
    >
      {/* Primary IUB Google OAuth Panel */}
      <section className="rb-card flex flex-col justify-between gap-6 p-6 sm:p-8">
        <div className="space-y-4">
          <h1 className="font-heading text-[length:var(--text-page-title)] font-semibold leading-tight text-[var(--ink-primary)]">
            Sign in with your IUB Google account
          </h1>
          <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
            ResearchBridge uses your official{" "}
            <span className="font-mono-id font-medium text-[var(--ink-primary)]">
              @iub.edu.bd
            </span>{" "}
            Google account so no separate password is required.
          </p>

          <div className="pt-2">
            <AppButton
              variant="primary"
              size="lg"
              isLoading={loadingRole === "google"}
              loadingLabel={
                isDemoMode ? "Verifying @iub.edu.bd..." : "Redirecting to Google..."
              }
              onPress={handleGoogleSignIn}
              rightIcon={<ArrowRight className="size-4" strokeWidth={1.75} />}
              className="w-full justify-center"
            >
              Continue with IUB Google Account
            </AppButton>
          </div>

          <div className="space-y-2.5 border-t border-[var(--border-default)] pt-5 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <p className="flex items-start gap-2">
              <ShieldCheck
                className="mt-0.5 size-4 shrink-0 text-[var(--accent-primary)]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>
                <strong className="font-semibold text-[var(--ink-primary)]">
                  Students:
                </strong>{" "}
                Your 7-digit IUB ID is read automatically from your numeric email (for example,{" "}
                <span className="font-mono-id">2111471@iub.edu.bd</span>) before a 1-minute profile setup.
              </span>
            </p>
            <p className="flex items-start gap-2">
              <ShieldCheck
                className="mt-0.5 size-4 shrink-0 text-[var(--accent-primary)]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>
                <strong className="font-semibold text-[var(--ink-primary)]">
                  Faculty &amp; CSE Office Staff:
                </strong>{" "}
                Pre-invited accounts go directly to their dashboard. Unprovisioned institutional emails are routed to role verification.
              </span>
            </p>
          </div>
        </div>

        {isDemoMode ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-default)] pt-4 text-xs text-[var(--ink-muted)]">
            <Link
              href="/onboarding"
              className="inline-flex min-h-[44px] items-center font-medium text-[var(--accent-primary)] hover:underline"
            >
              Preview student onboarding
            </Link>
            <Link
              href="/pending-verification"
              className="inline-flex min-h-[44px] items-center font-medium text-[var(--accent-primary)] hover:underline"
            >
              Preview pending verification
            </Link>
          </div>
        ) : canAccessAdminDemo ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-default)] pt-4 text-xs">
            <span className="text-[var(--ink-secondary)]">
              Administrator Demo Sandbox available
            </span>
            <Link
              href="/admin/demo"
              className="inline-flex min-h-[44px] items-center font-semibold text-[var(--accent-primary)] hover:underline"
            >
              Open Demo Sandbox
            </Link>
          </div>
        ) : null}
      </section>

      {/* Gated Demo Mode Quick-Login Panel */}
      {isDemoMode ? (
      <section
        aria-labelledby="demo-quick-login-heading"
        className="flex flex-col justify-between gap-5 rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--surface-card)] p-6 sm:p-8"
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="demo-quick-login-heading"
              className="font-heading text-xl font-semibold text-[var(--ink-primary)]"
            >
              Explore Demo Mode
            </h2>
            <span className="rounded-[var(--radius-pill)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--status-warning-fg)]">
              Isolated sandbox
            </span>
          </div>
          <p className="text-sm text-[var(--ink-secondary)]">
            Jump straight into any IUB CSE role with pre-loaded postings, proposals, communication channels, and Demo Mail Inspector.
          </p>

          <div className="divide-y divide-[var(--border-default)] border-y border-[var(--border-default)]">
            {DEMO_CARDS.map((card) => {
              const Icon = card.icon;
              const isBusy = loadingRole === card.role;
              return (
                <button
                  key={card.role}
                  type="button"
                  disabled={loadingRole !== null}
                  onClick={() =>
                    handleDemoQuickLogin(card.role, card.route, card.persona)
                  }
                  className="flex min-h-[64px] w-full items-center justify-between gap-3 py-3.5 text-left transition-colors duration-150 hover:bg-[var(--surface-subtle)] disabled:opacity-60"
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]">
                      <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold text-[var(--ink-primary)]">
                        {card.persona}{" "}
                        <span className="font-normal text-[var(--ink-secondary)]">
                          ({card.title})
                        </span>
                      </p>
                      <p className="font-mono-id text-xs text-[var(--ink-muted)]">
                        {card.subtitle}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-[var(--accent-primary)]">
                    {isBusy ? "Opening..." : "Enter"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
          Changes made in Demo Mode stay inside your browser session and can be reset anytime from the Demo Mode toolbar.
        </p>
      </section>
      ) : null}
    </div>
  );
}
