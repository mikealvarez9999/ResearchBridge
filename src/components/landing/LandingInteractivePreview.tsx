"use client";

import { useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import Link from "next/link";
import * as m from "motion/react-m";
import {
  ArrowRight,
  BookOpenCheck,
  Building2,
  CheckCircle2,
  Clock,
  GraduationCap,
  Lock,
  MessageSquare,
  ShieldAlert,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/utils";

type PreviewTab = "student" | "faculty" | "staff";

const TABS: Array<{
  id: PreviewTab;
  label: string;
  roleLabel: string;
  icon: typeof GraduationCap;
}> = [
  {
    id: "student",
    label: "Criteria verification",
    roleLabel: "Student · CSE",
    icon: GraduationCap,
  },
  {
    id: "faculty",
    label: "Applicant & proposal queue",
    roleLabel: "Faculty Supervisor · CSE",
    icon: BookOpenCheck,
  },
  {
    id: "staff",
    label: "CSE Office follow-up",
    roleLabel: "Department Staff · CSE",
    icon: Building2,
  },
];

/**
 * Elevated interactive `app-frame` previewing ResearchBridge's core workflows
 * without exposing live department postings prior to @iub.edu.bd sign-in.
 */
export function LandingInteractivePreview() {
  const [activeTab, setActiveTab] = useState<PreviewTab>("student");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const currentMeta = TABS.find((t) => t.id === activeTab) ?? TABS[0]!;

  function handleTabKeyDown(
    event: ReactKeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + TABS.length) % TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = TABS.length - 1;
    }
    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TABS[nextIndex];
      if (targetTab) {
        setActiveTab(targetTab.id);
        tabRefs.current[nextIndex]?.focus();
      }
    }
  }

  return (
    <m.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.2, 0, 0, 1] }}
      className="rb-frame-elevated overflow-hidden"
    >
      {/* Window chrome */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-default)] bg-[var(--surface-subtle)] px-4 py-3 sm:px-5">
        <div
          role="tablist"
          aria-label="Preview ResearchBridge workspace views"
          className="flex flex-wrap items-center gap-1"
        >
          {TABS.map((tab, index) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(node) => {
                  tabRefs.current[index] = node;
                }}
                type="button"
                role="tab"
                id={`preview-tab-${tab.id}`}
                tabIndex={isSelected ? 0 : -1}
                aria-selected={isSelected}
                aria-controls={`preview-panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
                className={cn(
                  "relative inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-[var(--radius-control)] px-3.5 text-sm font-semibold transition-colors duration-150",
                  isSelected
                    ? "text-[var(--accent-soft-fg)]"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                )}
              >
                {isSelected ? (
                  <m.span
                    layoutId="landing-preview-tab-bg"
                    transition={{ type: "spring", stiffness: 360, damping: 32 }}
                    className="absolute inset-0 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--accent-soft)]"
                    aria-hidden="true"
                  />
                ) : null}
                <Icon className="relative z-10 size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <span className="inline-flex items-center gap-1.5 font-mono-id text-xs font-medium text-[var(--ink-muted)]">
          <Lock className="size-3.5 text-[var(--accent-primary)]" strokeWidth={1.75} aria-hidden="true" />
          <span>{currentMeta.roleLabel}</span>
        </span>
      </div>

      {/* Live interactive workspace panel */}
      <div
        role="tabpanel"
        id={`preview-panel-${activeTab}`}
        aria-labelledby={`preview-tab-${activeTab}`}
        className="p-5 sm:p-7 lg:min-h-[268px]"
      >
        {activeTab === "student" ? (
          <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <StatusBadge status="eligible" size="md" />
                <span className="font-mono-id text-sm font-medium text-[var(--ink-secondary)]">
                  Deterministic pre-flight check
                </span>
              </div>

              <div className="space-y-2">
                <h3 className="font-heading text-xl font-bold leading-snug text-[var(--ink-primary)]">
                  Know exactly where you stand before clicking Apply
                </h3>
                <p className="text-[length:var(--text-body)] leading-relaxed text-[var(--ink-secondary)]">
                  Every posting inside the authenticated portal compares your verified CGPA, completed CSE prerequisites, weekly hours, and curated skills automatically, with zero hidden scoring.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {["CGPA threshold", "Required courses", "Curated skills", "PDF circular"].map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3 py-1 text-xs font-semibold text-[var(--status-success-fg)]"
                  >
                    <CheckCircle2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    {item}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-between gap-4 rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[var(--ink-primary)]">
                    Sample eligibility breakdown
                  </p>
                  <span className="font-mono-id text-xs font-semibold text-[var(--status-success-fg)]">
                    100% matched
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-card)]">
                  <div className="h-full w-full rounded-full bg-[var(--status-success-fg)]" />
                </div>
                <ul className="space-y-2 text-sm text-[var(--ink-secondary)]">
                  <li className="flex items-center justify-between gap-2">
                    <span>Minimum CGPA</span>
                    <span className="font-mono-id font-semibold text-[var(--status-success-fg)]">
                      Met
                    </span>
                  </li>
                  <li className="flex items-center justify-between gap-2">
                    <span>Required CSE courses</span>
                    <span className="font-mono-id font-semibold text-[var(--status-success-fg)]">
                      2 / 2 completed
                    </span>
                  </li>
                  <li className="flex items-center justify-between gap-2">
                    <span>Weekly availability</span>
                    <span className="font-mono-id font-semibold text-[var(--status-success-fg)]">
                      12 hrs/week
                    </span>
                  </li>
                </ul>
              </div>

              <Link
                href="/student"
                className="inline-flex min-h-[44px] items-center justify-between rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
              >
                <span>Open Student demo</span>
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : activeTab === "faculty" ? (
          <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
            <div className="space-y-4">
              <h3 className="font-heading text-xl font-bold leading-snug text-[var(--ink-primary)]">
                Structured applicant triage &amp; single-supervisor idea pitches
              </h3>
              <div className="divide-y divide-[var(--border-default)] border-y border-[var(--border-default)]">
                <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                  <div>
                    <p className="text-sm font-semibold text-[var(--ink-primary)]">
                      Standard criteria-met applicants
                    </p>
                    <p className="text-sm text-[var(--ink-secondary)]">
                      1-click Accept locks seat capacity and opens a dedicated student channel.
                    </p>
                  </div>
                  <StatusBadge status="eligible" size="md" />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                  <div>
                    <p className="text-sm font-semibold text-[var(--ink-primary)]">
                      Exceptional Enrolment safeguard
                    </p>
                    <p className="text-sm text-[var(--ink-secondary)]">
                      Admit promising students missing a prerequisite by recording a rationale.
                    </p>
                  </div>
                  <StatusBadge status="exceptional" labelOverride="Rationale required" size="md" />
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-4 rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-5">
              <div className="space-y-2.5">
                <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-track-fg)]">
                  <ShieldAlert className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  Live availability controls
                </div>
                <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                  Toggle whether you are accepting new applicants or student idea proposals anytime, and onboard ongoing research students via 7-digit IUB ID.
                </p>
                <div className="flex items-center gap-2 text-xs font-medium text-[var(--ink-muted)]">
                  <MessageSquare className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>Direct Faculty-Student channels included</span>
                </div>
              </div>

              <Link
                href="/faculty"
                className="inline-flex min-h-[44px] items-center justify-between rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
              >
                <span>Open Faculty demo</span>
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
            <div className="space-y-4">
              <h3 className="font-heading text-xl font-bold leading-snug text-[var(--ink-primary)]">
                CSE Office proxy-posting &amp; 5-day follow-up tracking
              </h3>
              <div className="divide-y divide-[var(--border-default)] border-y border-[var(--border-default)]">
                <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                  <div>
                    <p className="text-sm font-semibold text-[var(--ink-primary)]">
                      Publish emailed or in-person calls for busy faculty
                    </p>
                    <p className="text-sm text-[var(--ink-secondary)]">
                      Logs intake channel and emails the supervisor a copy upon publication.
                    </p>
                  </div>
                  <StatusBadge status="active" labelOverride="Proxy attribution" size="md" />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                  <div>
                    <p className="text-sm font-semibold text-[var(--ink-primary)]">
                      Track applicants waiting 5+ days
                    </p>
                    <p className="text-sm text-[var(--ink-secondary)]">
                      Read-only visibility with 1-click audited faculty reminder notifications.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3 py-1 font-mono-id text-xs font-semibold text-[var(--status-warning-fg)]">
                    <Clock className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    5+ day queue
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-4 rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-5">
              <div className="space-y-2.5">
                <p className="text-sm font-semibold text-[var(--ink-primary)]">
                  Strict role boundaries
                </p>
                <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                  Department Staff keep calls moving without ever seeing or triggering faculty admission decisions.
                </p>
              </div>

              <Link
                href="/staff"
                className="inline-flex min-h-[44px] items-center justify-between rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
              >
                <span>Open Staff demo</span>
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </m.div>
  );
}
