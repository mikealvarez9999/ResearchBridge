import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { PublicNavHeader } from "@/components/landing/PublicNavHeader";
import { NOINDEX_ROBOTS } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  title: "Page not found | ResearchBridge IUB CSE",
  description: "The requested ResearchBridge page could not be found.",
  robots: NOINDEX_ROBOTS,
};

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      <PublicNavHeader showAnchorLinks={false} />
      <main
        id="main-content"
        className="mx-auto max-w-xl px-5 py-16 sm:px-8 lg:py-24"
      >
        <section className="rb-card space-y-5 p-6 text-center sm:p-8">
          <div className="mx-auto flex size-12 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]">
            <Compass className="size-6" strokeWidth={1.75} aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <p className="font-mono-id text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Error 404
            </p>
            <h1 className="font-heading text-[length:var(--text-page-title)] font-semibold leading-tight text-[var(--ink-primary)]">
              We could not find that page
            </h1>
            <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
              The link may be outdated, or the page requires signing in with an authorized @iub.edu.bd account.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-5 text-sm font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
            >
              <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Return to home</span>
            </Link>
            <Link
              href="/signin"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-5 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
            >
              Sign in
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
