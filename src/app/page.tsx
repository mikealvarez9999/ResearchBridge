import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  Building2,
  CheckCircle2,
  GraduationCap,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { LandingInteractivePreview } from "@/components/landing/LandingInteractivePreview";
import { PublicNavHeader } from "@/components/landing/PublicNavHeader";
import { defaultSessionResolver } from "@/lib/auth/guards";
import { getEnv } from "@/lib/env";
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  INDEXABLE_ROBOTS,
  SITE_NAME,
  buildLandingJsonLd,
  resolveSiteUrl,
} from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: DEFAULT_TITLE,
  description: DEFAULT_DESCRIPTION,
  alternates: {
    canonical: "/",
  },
  robots: INDEXABLE_ROBOTS,
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: SITE_NAME,
    url: "/",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
};

export default async function LandingPage() {
  const env = getEnv();
  const session = env.demoMode ? null : await defaultSessionResolver();
  const siteUrl = resolveSiteUrl();
  const jsonLd = buildLandingJsonLd(siteUrl.origin);

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <PublicNavHeader sessionUser={session?.user ?? null} />

      <main id="main-content">
        {/* Hero section with subtle atmospheric IUB indigo radial glow */}
        <section className="rb-hero-backdrop border-b border-[var(--border-default)] pb-16 pt-12 sm:pt-16 lg:pb-24 lg:pt-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-3xl space-y-5">
              <div className="inline-flex items-center gap-2 rounded-[var(--radius-pill)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)]">
                <Lock className="size-3.5 text-[var(--accent-primary)]" strokeWidth={1.75} aria-hidden="true" />
                <span>Department of CSE · Independent University, Bangladesh</span>
              </div>

              <h1 className="font-heading text-[length:var(--text-hero)] font-bold leading-[1.08] tracking-[-0.025em] text-[var(--ink-primary)]">
                Research discovery and supervision, built for IUB CSE.
              </h1>

              <p className="max-w-[60ch] text-base leading-relaxed text-[var(--ink-secondary)] sm:text-lg">
                Connect students, faculty supervisors, and the CSE Office in one private workspace. Sign in with your <span className="font-mono-id font-medium text-[var(--ink-primary)]">@iub.edu.bd</span> account to view open research postings, check eligibility criteria upfront, and coordinate in dedicated channels.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link
                  href="/signin"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-6 text-sm font-semibold text-[var(--accent-primary-fg)] transition-colors duration-150 hover:bg-[var(--accent-primary-hover)]"
                >
                  <span>Continue with IUB Google Account</span>
                  <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>

                <Link
                  href="/student"
                  className="inline-flex min-h-[48px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-5 text-sm font-semibold text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--surface-subtle)]"
                >
                  Explore Demo Mode
                </Link>
              </div>
            </div>

            {/* Interactive workspace tour (no private postings exposed before sign-in) */}
            <div className="mt-10 lg:mt-14">
              <LandingInteractivePreview />
            </div>
          </div>
        </section>

        {/* Three-Role Architecture */}
        <section id="workflow" className="bg-[var(--surface-card)] py-16 lg:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-2xl space-y-3">
              <h2 className="font-heading text-2xl font-bold tracking-[-0.02em] text-[var(--ink-primary)] sm:text-3xl">
                One clear path for students, faculty, and the CSE Office
              </h2>
              <p className="text-[length:var(--text-body)] leading-relaxed text-[var(--ink-secondary)]">
                Every workflow replaces scattered hallway conversations and buried emails with explicit expectations and clear ownership.
              </p>
            </div>

            <div className="mt-12 grid gap-8 md:grid-cols-3 md:gap-0 md:divide-x md:divide-[var(--border-default)]">
              <div className="flex flex-col justify-between gap-6 md:pr-8">
                <div className="space-y-3.5">
                  <div className="inline-flex size-11 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]">
                    <GraduationCap className="size-5" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <h3 className="font-heading text-xl font-bold text-[var(--ink-primary)]">
                    Students see criteria upfront
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                    Check your CGPA, completed CSE courses, weekly hours, and skills against every posting after sign-in, download faculty PDF circulars, or pitch an idea to one accepting supervisor.
                  </p>
                </div>
                <Link
                  href="/student"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[var(--accent-primary)] hover:underline"
                >
                  <span>Preview Student portal</span>
                  <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>

              <div className="flex flex-col justify-between gap-6 border-t border-[var(--border-default)] pt-6 md:border-t-0 md:px-8 md:pt-0">
                <div className="space-y-3.5">
                  <div className="inline-flex size-11 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]">
                    <BookOpenCheck className="size-5" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <h3 className="font-heading text-xl font-bold text-[var(--ink-primary)]">
                    Faculty keep full review control
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                    Toggle open availability anytime, import circular PDFs into structured drafts, admit promising students via Exceptional Enrolment, and bring ongoing thesis students onto one channel.
                  </p>
                </div>
                <Link
                  href="/faculty"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[var(--accent-primary)] hover:underline"
                >
                  <span>Preview Faculty portal</span>
                  <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>

              <div className="flex flex-col justify-between gap-6 border-t border-[var(--border-default)] pt-6 md:border-t-0 md:pl-8 md:pt-0">
                <div className="space-y-3.5">
                  <div className="inline-flex size-11 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]">
                    <Building2 className="size-5" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <h3 className="font-heading text-xl font-bold text-[var(--ink-primary)]">
                    CSE Office coordinates cleanly
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                    Publish emailed or in-person calls on behalf of busy faculty and monitor applications waiting 5+ days, while keeping acceptance authority strictly with supervisors.
                  </p>
                </div>
                <Link
                  href="/staff"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[var(--accent-primary)] hover:underline"
                >
                  <span>Preview Staff portal</span>
                  <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Rich IUB Royal Indigo Access & Privacy Band */}
        <section id="iub-access" className="rb-brand-band py-16 lg:py-20">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-[1.2fr_1fr] lg:items-center">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 rounded-[var(--radius-pill)] border border-current/25 px-3 py-1 text-xs font-semibold">
                <ShieldCheck className="size-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Verified @iub.edu.bd access only</span>
              </div>
              <h2 className="font-heading text-2xl font-bold leading-tight sm:text-3xl">
                Postings and research ideas stay private inside the department
              </h2>
              <p className="max-w-[56ch] text-sm leading-relaxed opacity-90 sm:text-base">
                Open research projects, faculty availability, and student proposals are visible only after signing in with an institutional <span className="font-mono-id">@iub.edu.bd</span> Google account or launching an isolated Demo Mode session.
              </p>
            </div>

            <div className="space-y-3 rounded-[var(--radius-card)] border border-current/20 bg-current/5 p-6">
              <ul className="space-y-3 text-sm">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>Auto-extracts 7-digit Student ID directly from Google sign-in</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>No public scraping of faculty circulars or student applications</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>1-click Demo Mode lets evaluators test all three roles safely</span>
                </li>
              </ul>

              <div className="flex flex-wrap gap-3 pt-3">
                <Link
                  href="/signin"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] bg-[var(--surface-card)] px-5 text-sm font-semibold text-[var(--ink-primary)] transition-opacity hover:opacity-90"
                >
                  Sign in with Google
                </Link>
                <Link
                  href="/student"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] border border-current/40 px-4 text-sm font-semibold transition-colors hover:bg-current/10"
                >
                  Open Student demo
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border-default)] bg-[var(--surface-canvas)] py-8">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-5 text-sm text-[var(--ink-muted)] sm:px-8 md:flex-row md:items-center">
          <div className="space-y-1">
            <p className="font-semibold text-[var(--ink-primary)]">
              ResearchBridge · Department of Computer Science &amp; Engineering
            </p>
            <p className="text-xs">
              Independent University, Bangladesh · Bashundhara R/A, Dhaka
            </p>
          </div>
          <nav aria-label="Footer links" className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-medium">
            <Link href="/signin" className="inline-flex min-h-[44px] items-center hover:text-[var(--ink-primary)] hover:underline">
              Sign in
            </Link>
            <Link href="/onboarding" className="inline-flex min-h-[44px] items-center hover:text-[var(--ink-primary)] hover:underline">
              Student onboarding
            </Link>
            <Link href="/student" className="inline-flex min-h-[44px] items-center hover:text-[var(--ink-primary)] hover:underline">
              Student demo
            </Link>
            <Link href="/faculty" className="inline-flex min-h-[44px] items-center hover:text-[var(--ink-primary)] hover:underline">
              Faculty demo
            </Link>
            <Link href="/staff" className="inline-flex min-h-[44px] items-center hover:text-[var(--ink-primary)] hover:underline">
              Staff demo
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
