import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Building2, Clock, Mail } from "lucide-react";
import { PublicNavHeader } from "@/components/landing/PublicNavHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { defaultSessionResolver } from "@/lib/auth/guards";
import { getEnv } from "@/lib/env";
import { NOINDEX_ROBOTS } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pending role verification | ResearchBridge IUB CSE",
  description:
    "Role provisioning status for unprovisioned non-numeric @iub.edu.bd institutional accounts.",
  robots: NOINDEX_ROBOTS,
};

export default async function PendingVerificationPage() {
  const env = getEnv();
  const session = env.demoMode ? null : await defaultSessionResolver();

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      <PublicNavHeader
        showAnchorLinks={false}
        sessionUser={session?.user ?? null}
      />

      <main
        id="main-content"
        className="mx-auto max-w-2xl px-5 py-14 sm:px-8 lg:py-20"
      >
        <section className="rb-card space-y-6 p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <StatusBadge status="pending" labelOverride="Pending role verification" />
            <span className="font-mono-id text-xs text-[var(--ink-muted)]">
              {session?.user.email ?? "faculty.member@iub.edu.bd"}
            </span>
          </div>

          <div className="space-y-2.5">
            <h1 className="font-heading text-[length:var(--text-page-title)] font-semibold leading-tight text-[var(--ink-primary)]">
              Your IUB account is waiting for department role activation
            </h1>
            <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
              We verified your <span className="font-mono-id">@iub.edu.bd</span> Google sign-in, but because your email does not carry a 7-digit student ID, ResearchBridge holds access until the Department of CSE Office confirms whether your account should open as Faculty Supervisor or Department Staff.
            </p>
          </div>

          <div className="space-y-3 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4 text-sm text-[var(--ink-secondary)]">
            <p className="flex items-start gap-2.5">
              <Building2
                className="mt-0.5 size-4 shrink-0 text-[var(--accent-primary)]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>
                <strong className="font-semibold text-[var(--ink-primary)]">
                  Department of CSE Office:
                </strong>{" "}
                Room BC 5002, Independent University, Bangladesh (Bashundhara R/A, Dhaka)
              </span>
            </p>
            <p className="flex items-start gap-2.5">
              <Mail
                className="mt-0.5 size-4 shrink-0 text-[var(--accent-primary)]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>
                Share your <span className="font-mono-id">@iub.edu.bd</span> email with the CSE Program Officer so your role can be linked to existing postings or supervision tracks.
              </span>
            </p>
            <p className="flex items-start gap-2.5">
              <Clock
                className="mt-0.5 size-4 shrink-0 text-[var(--accent-primary)]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>
                Once provisioned, signing in with Google routes you directly to your dashboard with zero extra onboarding steps.
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-default)] pt-4">
            <Link
              href="/signin"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
            >
              <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Back to sign in</span>
            </Link>

            <Link
              href="/faculty"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
            >
              Explore Faculty demo instead
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
