import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  Building2,
  Calendar,
  Clock,
  FileText,
  GraduationCap,
} from "lucide-react";
import { LandingInteractivePreview } from "@/components/landing/LandingInteractivePreview";
import { PublicNavHeader } from "@/components/landing/PublicNavHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { createSeedDemoSnapshot } from "@/lib/data/seed-fixtures";
import { formatShortDate } from "@/lib/format";

const POSTING_TYPE_LABEL: Record<string, string> = {
  thesis: "Thesis",
  senior_project: "Senior Project",
  research_assistant: "Research Assistant",
  volunteer: "Volunteer Research",
};

const FUNDING_LABEL: Record<string, string> = {
  paid: "Paid stipend",
  unpaid_credit: "Academic credit",
  volunteer: "Volunteer",
};

export default function LandingPage() {
  const seed = createSeedDemoSnapshot("landing-static-preview");
  const allOpenPostings = seed.postings.filter((p) => p.status === "open");
  const featuredPostings = allOpenPostings.slice(0, 4);
  const skillMap = new Map(seed.skills.map((s) => [s.id, s.label]));

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      <PublicNavHeader />

      <main id="main-content">
        {/* Hero section */}
        <section className="mx-auto max-w-6xl px-5 pb-16 pt-12 sm:px-8 sm:pt-16 lg:pb-20 lg:pt-20">
          <div className="max-w-3xl space-y-5">
            <h1 className="font-heading text-[length:var(--text-hero)] font-semibold leading-[1.12] tracking-[-0.02em] text-[var(--ink-primary)]">
              Find your next research project, or the student to build it with.
            </h1>

            <p className="max-w-[62ch] text-base leading-relaxed text-[var(--ink-secondary)] sm:text-lg">
              ResearchBridge connects students, faculty supervisors, and the Department of CSE Office at Independent University, Bangladesh. Browse {allOpenPostings.length} open Spring 2027 postings with transparent criteria checks, pitch an idea to a specific supervisor, and coordinate inside one communication channel.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/signin"
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-5 text-sm font-semibold text-[var(--accent-primary-fg)] transition-colors duration-150 hover:bg-[var(--accent-primary-hover)]"
              >
                <span>Continue with IUB Google Account</span>
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>

              <a
                href="#open-postings"
                className="inline-flex min-h-[46px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-5 text-sm font-semibold text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--surface-subtle)]"
              >
                Browse open projects
              </a>
            </div>
          </div>

          {/* Live interactive app-frame preview */}
          <div className="mt-10 lg:mt-12">
            <LandingInteractivePreview />
          </div>
        </section>

        {/* How ResearchBridge works across all three IUB CSE roles */}
        <section
          id="how-it-works"
          className="border-y border-[var(--border-default)] bg-[var(--surface-card)] py-16 lg:py-20"
        >
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-2xl space-y-2.5">
              <h2 className="font-heading text-2xl font-semibold tracking-[-0.015em] text-[var(--ink-primary)] sm:text-3xl">
                One clear path for students, faculty, and the CSE Office
              </h2>
              <p className="text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
                Every posting, proposal, and follow-up replaces scattered hallway conversations and buried email threads with explicit expectations.
              </p>
            </div>

            <div className="mt-10 grid gap-8 md:grid-cols-3 md:gap-0 md:divide-x md:divide-[var(--border-default)]">
              <div className="flex flex-col justify-between gap-5 md:pr-8">
                <div className="space-y-3">
                  <div className="inline-flex size-10 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]">
                    <GraduationCap className="size-5" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <h3 className="font-heading text-xl font-medium text-[var(--ink-primary)]">
                    Students know where they stand before applying
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                    Compare your completed courses, CGPA, weekly hours, and skills against every posting upfront, download the faculty&apos;s original PDF circular, or propose your own idea to one accepting supervisor.
                  </p>
                </div>
                <Link
                  href="/student"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[var(--accent-primary)] hover:underline"
                >
                  <span>Explore Student portal</span>
                  <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>

              <div className="flex flex-col justify-between gap-5 border-t border-[var(--border-default)] pt-6 md:border-t-0 md:px-8 md:pt-0">
                <div className="space-y-3">
                  <div className="inline-flex size-10 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]">
                    <BookOpenCheck className="size-5" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <h3 className="font-heading text-xl font-medium text-[var(--ink-primary)]">
                    Faculty review qualified queues and keep full control
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                    Toggle open availability anytime, import an existing PDF circular into a structured draft, grant Exceptional Enrolment with a recorded rationale, and bring ongoing students onto one channel.
                  </p>
                </div>
                <Link
                  href="/faculty"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[var(--accent-primary)] hover:underline"
                >
                  <span>Explore Faculty portal</span>
                  <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>

              <div className="flex flex-col justify-between gap-5 border-t border-[var(--border-default)] pt-6 md:border-t-0 md:pl-8 md:pt-0">
                <div className="space-y-3">
                  <div className="inline-flex size-10 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]">
                    <Building2 className="size-5" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <h3 className="font-heading text-xl font-medium text-[var(--ink-primary)]">
                    CSE Office posts on behalf of faculty without crossing boundaries
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                    Publish emailed or in-person calls for busy supervisors and track applicants waiting more than 5 days, while keeping acceptance and mentoring decisions strictly with faculty.
                  </p>
                </div>
                <Link
                  href="/staff"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[var(--accent-primary)] hover:underline"
                >
                  <span>Explore Staff portal</span>
                  <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Live Open Postings Teaser */}
        <section
          id="open-postings"
          className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <h2 className="font-heading text-2xl font-semibold tracking-[-0.015em] text-[var(--ink-primary)] sm:text-3xl">
                Open Spring 2027 postings in IUB CSE
              </h2>
              <p className="text-sm text-[var(--ink-secondary)] sm:text-base">
                Showing {featuredPostings.length} of {allOpenPostings.length} active calls. Sign in with your <span className="font-mono-id">@iub.edu.bd</span> account to check personal criteria eligibility and apply.
              </p>
            </div>

            <Link
              href="/student#matched-postings"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
            >
              <span>See all {allOpenPostings.length} postings in Student portal</span>
              <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {featuredPostings.map((posting) => (
              <article
                key={posting.id}
                className="rb-card flex flex-col justify-between gap-4 p-5"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={posting.status} />
                      <span className="rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-secondary)]">
                        {POSTING_TYPE_LABEL[posting.type] ?? posting.type}
                      </span>
                    </div>
                    <span className="font-mono-id text-xs text-[var(--ink-muted)]">
                      {posting.openings - posting.filledCount} of {posting.openings} open
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="text-[length:var(--text-card-title)] font-semibold leading-snug text-[var(--ink-primary)]">
                      {posting.title}
                    </h3>
                    <p className="text-xs font-medium text-[var(--ink-secondary)]">
                      {posting.facultyName} · {posting.facultyDesignation}
                      {posting.postedByStaffName ? " · Posted via CSE Office" : ""}
                    </p>
                  </div>

                  <p className="line-clamp-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                    {posting.description}
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {posting.requiredSkillIds.map((skillId) => (
                      <span
                        key={skillId}
                        className="rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-primary)]"
                      >
                        {skillMap.get(skillId) ?? skillId}
                      </span>
                    ))}
                    {posting.circularPdf ? (
                      <span className="inline-flex items-center gap-1 rounded-[var(--radius-pill)] border border-[var(--status-info-border)] bg-[var(--status-info-bg)] px-2.5 py-0.5 text-xs font-medium text-[var(--status-info-fg)]">
                        <FileText className="size-3" strokeWidth={1.75} aria-hidden="true" />
                        PDF circular
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-default)] pt-3.5 text-xs text-[var(--ink-muted)]">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1 font-mono-id">
                      <Clock className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      {posting.hoursPerWeek} hrs/wk
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono-id">
                      <Calendar className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      Apply by {formatShortDate(posting.applyBy)}
                    </span>
                    <span>{FUNDING_LABEL[posting.fundingType] ?? posting.fundingType}</span>
                  </div>

                  <Link
                    href="/signin"
                    className="inline-flex min-h-[44px] md:min-h-[38px] items-center gap-1 font-semibold text-[var(--accent-primary)] hover:underline"
                  >
                    <span>Sign in to apply</span>
                    <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Closing Action Band */}
        <section className="border-t border-[var(--border-default)] bg-[var(--surface-card)] py-14">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 sm:px-8 md:flex-row md:items-center">
            <div className="max-w-xl space-y-2">
              <h2 className="font-heading text-2xl font-semibold text-[var(--ink-primary)]">
                Start with your IUB account or test all three roles in Demo Mode
              </h2>
              <p className="text-sm text-[var(--ink-secondary)]">
                Demo Mode runs on isolated browser data with 1-click switching across Student, Faculty, and Staff perspectives.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/signin"
                className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-5 text-sm font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
              >
                Continue with IUB Google Account
              </Link>
              <Link
                href="/student"
                className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
              >
                Try live demo
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border-default)] bg-[var(--surface-canvas)] py-8">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-5 text-xs text-[var(--ink-muted)] sm:px-8 md:flex-row md:items-center">
          <div className="space-y-1">
            <p className="font-semibold text-[var(--ink-primary)]">
              ResearchBridge · Department of Computer Science &amp; Engineering
            </p>
            <p>
              Independent University, Bangladesh · Bashundhara R/A, Dhaka
            </p>
          </div>
          <nav aria-label="Footer links" className="flex flex-wrap items-center gap-x-4 gap-y-1">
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
