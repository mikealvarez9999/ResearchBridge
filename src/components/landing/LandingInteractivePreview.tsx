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
  FileText,
  GraduationCap,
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
  href: string;
  icon: typeof GraduationCap;
}> = [
  {
    id: "student",
    label: "Criteria verification",
    roleLabel: "Student · CSE",
    href: "/student",
    icon: GraduationCap,
  },
  {
    id: "faculty",
    label: "Applicant & proposal queue",
    roleLabel: "Faculty Supervisor · CSE",
    href: "/faculty",
    icon: BookOpenCheck,
  },
  {
    id: "staff",
    label: "CSE Office follow-up",
    roleLabel: "Department Staff · CSE",
    href: "/staff",
    icon: Building2,
  },
];

/**
 * Live HTML `app-frame` showing the real ResearchBridge interface across roles.
 * Implements ARIA tablist roving keyboard navigation (ArrowLeft/ArrowRight/Home/End)
 * and fixed desktop min-height to eliminate vertical shift between tabs.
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
      className="rb-card overflow-hidden"
    >
      {/* Window chrome */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-default)] bg-[var(--surface-subtle)] px-4 py-3">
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
                  "relative inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-[var(--radius-control)] px-3 text-xs font-semibold transition-colors duration-150",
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
                <Icon className="relative z-10 size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <span className="font-mono-id text-xs text-[var(--ink-muted)]">
          {currentMeta.roleLabel}
        </span>
      </div>

      {/* Live interactive workspace panel */}
      <div
        role="tabpanel"
        id={`preview-panel-${activeTab}`}
        aria-labelledby={`preview-tab-${activeTab}`}
        className="p-5 sm:p-6 lg:min-h-[248px]"
      >
        {activeTab === "student" ? (
          <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status="eligible" />
                <span className="font-mono-id text-xs text-[var(--ink-muted)]">
                  Spring 2027 · 10 hrs/week · Paid RA
                </span>
              </div>

              <div className="space-y-1.5">
                <h3 className="text-[length:var(--text-card-title)] font-semibold leading-snug text-[var(--ink-primary)]">
                  Lightweight Diabetic Retinopathy Screening for Rural Clinics
                </h3>
                <p className="text-sm text-[var(--ink-secondary)]">
                  Supervised by Dr. Farhana Hossain (Associate Professor, BC 5014). Quantized PyTorch vision backbones evaluated on clinical tablet hardware.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {["Python", "PyTorch", "Computer Vision"].map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1 rounded-[var(--radius-pill)] border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2.5 py-1 text-xs font-medium text-[var(--status-success-fg)]"
                  >
                    <CheckCircle2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    {skill}
                  </span>
                ))}
                <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--ink-secondary)]">
                  <FileText className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                  Circular PDF attached
                </span>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-4 border-t border-[var(--border-default)] pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-[var(--ink-muted)]">
                  System eligibility check for Tahsin Ahmed (2111471)
                </p>
                <ul className="space-y-2 text-xs text-[var(--ink-secondary)]">
                  <li className="flex items-center justify-between gap-2">
                    <span>Minimum CGPA (3.25)</span>
                    <span className="font-mono-id font-semibold text-[var(--status-success-fg)]">
                      3.74 met
                    </span>
                  </li>
                  <li className="flex items-center justify-between gap-2">
                    <span>Required courses</span>
                    <span className="font-mono-id font-semibold text-[var(--status-success-fg)]">
                      CSE 317, CSE 425
                    </span>
                  </li>
                  <li className="flex items-center justify-between gap-2">
                    <span>Required skills</span>
                    <span className="font-mono-id font-semibold text-[var(--status-success-fg)]">
                      3 / 3 matched
                    </span>
                  </li>
                  <li className="flex items-center justify-between gap-2">
                    <span>Weekly availability</span>
                    <span className="font-mono-id font-semibold text-[var(--status-success-fg)]">
                      12 hrs available
                    </span>
                  </li>
                </ul>
              </div>

              <Link
                href="/student"
                className="inline-flex min-h-[44px] items-center justify-between rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-xs font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
              >
                <span>Open Student demo dashboard</span>
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : activeTab === "faculty" ? (
          <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
            <div className="space-y-3">
              <p className="text-xs font-semibold text-[var(--ink-muted)]">
                Needs Dr. Farhana Hossain&apos;s attention
              </p>
              <div className="divide-y divide-[var(--border-default)] border-y border-[var(--border-default)]">
                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-[var(--ink-primary)]">
                      Raisa Tabassum{" "}
                      <span className="font-mono-id text-xs font-normal text-[var(--ink-muted)]">
                        2120843 · CGPA 3.82
                      </span>
                    </p>
                    <p className="text-xs text-[var(--ink-secondary)]">
                      Applied to Explainable Triage Dashboards · 2 of 3 required skills
                    </p>
                  </div>
                  <StatusBadge status="partial" />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-[var(--ink-primary)]">
                      Mehedi Hasan{" "}
                      <span className="font-mono-id text-xs font-normal text-[var(--ink-muted)]">
                        2210519 · CGPA 3.12
                      </span>
                    </p>
                    <p className="text-xs text-[var(--ink-secondary)]">
                      Applied to Retinal Screening · Requires Exceptional Enrolment rationale
                    </p>
                  </div>
                  <StatusBadge status="exceptional" labelOverride="Exceptional eligible" />
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-4 border-t border-[var(--border-default)] pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
              <div className="space-y-2.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-track-fg)]">
                  <ShieldAlert className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  Exceptional Enrolment safeguard
                </div>
                <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                  Faculty can still admit promising students who fall short of one criterion by recording a brief rationale. Acceptance opens a shared communication channel automatically.
                </p>
                <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                  <MessageSquare className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>2 active student channels running</span>
                </div>
              </div>

              <Link
                href="/faculty"
                className="inline-flex min-h-[44px] items-center justify-between rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-xs font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
              >
                <span>Open Faculty demo dashboard</span>
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
            <div className="space-y-3">
              <p className="text-xs font-semibold text-[var(--ink-muted)]">
                Waiting on faculty review (5+ days)
              </p>
              <div className="divide-y divide-[var(--border-default)] border-y border-[var(--border-default)]">
                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-[var(--ink-primary)]">
                      Solar-Powered Air Quality Sensor Mesh
                    </p>
                    <p className="text-xs text-[var(--ink-secondary)]">
                      Dr. Mahbub Alam · Applicant Mehedi Hasan (2210519)
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2.5 py-0.5 font-mono-id text-xs font-semibold text-[var(--status-warning-fg)]">
                    <Clock className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    7 days
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-[var(--ink-primary)]">
                      Retrieval-Grounded Claim Verification for Bangla Science News
                    </p>
                    <p className="text-xs text-[var(--ink-secondary)]">
                      Dr. Nusrat Jahan · Applicant Raisa Tabassum (2120843)
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2.5 py-0.5 font-mono-id text-xs font-semibold text-[var(--status-warning-fg)]">
                    <Clock className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    6 days
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-4 border-t border-[var(--border-default)] pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[var(--ink-primary)]">
                  Proxy-posting and read-only nudges
                </p>
                <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                  CSE Office staff can publish postings on behalf of busy faculty and log reminders for overdue applicants while keeping acceptance authority strictly with supervisors.
                </p>
              </div>

              <Link
                href="/staff"
                className="inline-flex min-h-[44px] items-center justify-between rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-xs font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
              >
                <span>Open Staff demo dashboard</span>
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </m.div>
  );
}
