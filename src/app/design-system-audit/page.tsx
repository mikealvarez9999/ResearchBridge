"use client";

import { useState } from "react";
import {
  BookOpen,
  Compass,
  FileText,
  FolderKanban,
  Inbox,
  LayoutDashboard,
  Lightbulb,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { AppShell, type AppShellNavItem, type AppShellRole } from "@/components/patterns/AppShell";
import { EmptyStateCard } from "@/components/patterns/EmptyStateCard";
import { AppButton } from "@/components/ui/AppButton";
import { AppDatePicker } from "@/components/ui/AppDatePicker";
import { AppModal, useOverlayState } from "@/components/ui/AppModal";
import { AppSelect, type SelectOption } from "@/components/ui/AppSelect";
import { AppSkillMultiSelect, type SkillOption } from "@/components/ui/AppSkillMultiSelect";
import { AppTable, type AppTableColumn } from "@/components/ui/AppTable";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import { InlineHelpPopover } from "@/components/ui/InlineHelpPopover";
import {
  ChannelThreadSkeleton,
  DashboardSpotlightSkeleton,
  PostingCardSkeleton,
} from "@/components/ui/Skeletons";
import { StatusBadge, type CanonicalStatus } from "@/components/ui/StatusBadge";
import { notifyToast } from "@/components/ui/ToastRegion";

const DEMO_NAV: AppShellNavItem[] = [
  {
    id: "audit-overview",
    label: "Design Audit",
    shortLabel: "Audit",
    href: "/design-system-audit",
    icon: <LayoutDashboard className="size-4" strokeWidth={1.75} />,
  },
  {
    id: "browse",
    label: "Browse Projects",
    shortLabel: "Browse",
    href: "/student/browse",
    icon: <Compass className="size-4" strokeWidth={1.75} />,
  },
  {
    id: "proposals",
    label: "Idea Proposals",
    shortLabel: "Proposals",
    href: "/student/proposals",
    icon: <Lightbulb className="size-4" strokeWidth={1.75} />,
    badgeCount: 2,
  },
  {
    id: "channels",
    label: "Channels",
    shortLabel: "Channels",
    href: "/student/channels",
    icon: <Inbox className="size-4" strokeWidth={1.75} />,
  },
  {
    id: "postings",
    label: "Faculty Postings",
    shortLabel: "Postings",
    href: "/faculty/postings",
    icon: <FolderKanban className="size-4" strokeWidth={1.75} />,
  },
];

const TRACK_OPTIONS: SelectOption[] = [
  { id: "research-assistant", label: "Research Assistant", description: "Paid or volunteer lab role" },
  { id: "thesis", label: "Thesis", description: "Faculty-supervised undergraduate thesis" },
  { id: "senior-project", label: "Senior Project", description: "CSE 498 / CSE 499 capstone track" },
];

const SKILL_OPTIONS: SkillOption[] = [
  { id: "ml", label: "Machine Learning", category: "AI / ML", aliases: ["ML", "scikit-learn"] },
  { id: "pytorch", label: "PyTorch", category: "AI / ML", aliases: ["DL", "Deep Learning"] },
  { id: "nextjs", label: "Next.js", category: "Web", aliases: ["React", "App Router"] },
  { id: "hci", label: "Human-Computer Interaction", category: "HCI", aliases: ["UX", "Usability"] },
  { id: "embedded", label: "Embedded C / ESP32", category: "Hardware", aliases: ["IoT", "Arduino"] },
];

interface AuditApplicationRow {
  id: string;
  studentName: string;
  iubId: string;
  matchRatio: string;
  cgpa: string;
  status: CanonicalStatus;
}

const SAMPLE_ROWS: AuditApplicationRow[] = [
  {
    id: "row-1",
    studentName: "Tahsin Ahmed",
    iubId: "2210345",
    matchRatio: "4/4 skills",
    cgpa: "3.78",
    status: "eligible",
  },
  {
    id: "row-2",
    studentName: "Nafisa Rahman",
    iubId: "2130892",
    matchRatio: "3/4 skills",
    cgpa: "3.42",
    status: "partial",
  },
  {
    id: "row-3",
    studentName: "Farhan Karim",
    iubId: "2221104",
    matchRatio: "2/4 skills",
    cgpa: "2.91",
    status: "exceptional",
  },
];

const STATUS_GROUPS: Array<{ title: string; statuses: CanonicalStatus[] }> = [
  {
    title: "Postings & Active Projects",
    statuses: ["open", "filled", "closed", "draft", "ongoing"],
  },
  {
    title: "Applications & Proposals",
    statuses: ["submitted", "under_review", "shortlisted", "accepted", "declined", "withdrawn"],
  },
  {
    title: "Criteria & Enrolment",
    statuses: ["eligible", "partial", "unmet", "exceptional"],
  },
];

export default function DesignSystemAuditPage() {
  const [role, setRole] = useState<AppShellRole>("faculty");
  const [track, setTrack] = useState("research-assistant");
  const [skills, setSkills] = useState<string[]>(["ml", "hci"]);
  const [deadline, setDeadline] = useState("2027-01-20");

  const infoModal = useOverlayState();
  const acceptDialog = useOverlayState();
  const declineDialog = useOverlayState();

  const columns: AppTableColumn<AuditApplicationRow>[] = [
    {
      id: "studentName",
      header: "Student",
      isRowHeader: true,
      sortable: true,
      sortValue: (r) => r.studentName,
      renderCell: (r) => (
        <div className="flex flex-col">
          <span className="font-medium text-[var(--ink-primary)]">{r.studentName}</span>
          <span className="font-mono-id text-xs text-[var(--ink-muted)]">{r.iubId}</span>
        </div>
      ),
    },
    {
      id: "matchRatio",
      header: "Criteria match",
      sortable: true,
      sortValue: (r) => r.matchRatio,
      renderCell: (r) => (
        <span className="font-mono-id tabular-nums text-sm">{r.matchRatio}</span>
      ),
    },
    {
      id: "cgpa",
      header: "CGPA",
      sortable: true,
      sortValue: (r) => Number(r.cgpa),
      renderCell: (r) => <span className="tabular-nums text-sm">{r.cgpa}</span>,
    },
    {
      id: "status",
      header: "Eligibility & status",
      renderCell: (r) => <StatusBadge status={r.status} />,
    },
  ];

  return (
    <AppShell
      role={role}
      userName="Dr. Farhana Hossain"
      userSubtitle="Department of CSE · IUB"
      navItems={DEMO_NAV}
      unreadCount={3}
      isDemoMode
      onOpenDemoDrawer={() =>
        notifyToast("Demo mode active", {
          description: "Isolated sandbox controls will appear here in Phase 1.",
          variant: "accent",
        })
      }
      pageTitle="Design System Audit"
    >
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Page Heading + Role Indicator Preview */}
        <section className="rb-card flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-[65ch] space-y-1.5">
            <h1 className="font-heading text-[var(--text-page-title)] font-semibold leading-tight text-[var(--ink-primary)]">
              IUB Academic Design System & HCI Contract
            </h1>
            <p className="text-sm text-[var(--ink-secondary)]">
              Live verification surface for Light, Dark, and WCAG AAA High-Contrast tokens,
              HeroUI v3 wrappers, responsive table-to-card adaptation, and Shneiderman dialog safeguards.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Preview role badge">
            {(["student", "faculty", "staff"] as const).map((r) => (
              <AppButton
                key={r}
                variant={role === r ? "primary" : "outline"}
                size="sm"
                aria-pressed={role === r}
                onPress={() => setRole(r)}
              >
                {r === "student" ? "Student" : r === "faculty" ? "Faculty" : "Staff"}
              </AppButton>
            ))}
          </div>
        </section>

        {/* Typography and Academic Script Specimen */}
        <section className="rb-card space-y-4 p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-[var(--text-section)] font-medium text-[var(--ink-primary)]">
              Typography and Academic Script Specimen
            </h2>
            <InlineHelpPopover
              title="Typography Pairing"
              body="Newsreader anchors editorial headings, Manrope handles interface copy up to 68ch, JetBrains Mono aligns IUB IDs and ratios, and Noto Sans Bengali renders Bangla titles cleanly."
            />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4">
              <p className="font-heading text-2xl font-semibold text-[var(--ink-primary)]">
                Find your next research project at IUB CSE
              </p>
              <p className="max-w-[68ch] text-sm text-[var(--ink-secondary)]">
                Transparent criteria matching compares your coursework, CGPA, and technical skills against faculty expectations before you apply.
              </p>
            </div>
            <div className="space-y-2 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4">
              <p className="font-mono-id tabular-nums text-sm font-medium text-[var(--ink-primary)]">
                ID 2210345 · CSE 498 · CGPA 3.78 · 4/4 matched
              </p>
              <p className="text-sm text-[var(--ink-secondary)]">
                বাংলা গবেষণা শিরোনাম: স্বয়ংক্রিয় বাংলা পাঠ্য বিশ্লেষণ ও একাডেমিক সহায়তা
              </p>
            </div>
          </div>
        </section>

        {/* Status Badges (Sensory Redundancy, Chunked by Domain) */}
        <section className="rb-card space-y-4 p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-[var(--text-section)] font-medium text-[var(--ink-primary)]">
              Sensory-Redundant Status Badges
            </h2>
            <InlineHelpPopover
              title="Status Accessibility"
              body="Every status badge pairs semantic color tokens, a distinct icon, and a plain text label so states stay clear across themes and assistive technologies."
            />
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {STATUS_GROUPS.map((group) => (
              <div
                key={group.title}
                className="space-y-2.5 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-3.5"
              >
                <p className="text-xs font-semibold text-[var(--ink-secondary)]">
                  {group.title}
                </p>
                <div className="flex flex-wrap gap-2">
                  {group.statuses.map((status) => (
                    <StatusBadge key={status} status={status} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Interactive Form Wrappers & Dialog Triggers */}
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rb-card space-y-4 p-6">
            <h2 className="font-heading text-[var(--text-section)] font-medium text-[var(--ink-primary)]">
              Form & Selection Controls
            </h2>
            <AppSelect
              label="Research track"
              options={TRACK_OPTIONS}
              value={track}
              onChange={setTrack}
              description="Select the research track for this posting."
            />
            <AppSkillMultiSelect
              label="Required Research Skills"
              options={SKILL_OPTIONS}
              selectedIds={skills}
              onChange={setSkills}
              description="Try typing ML, UX, or IoT to verify alias matching."
            />
            <AppDatePicker
              label="Application Deadline"
              value={deadline}
              onChange={setDeadline}
              disallowPastDates
              description="Past dates are blocked to prevent invalid posting deadlines."
            />
          </div>

          <div className="rb-card flex flex-col justify-between gap-5 p-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-[var(--text-section)] font-medium text-[var(--ink-primary)]">
                  Buttons, Dialogs & Toast Feedback
                </h2>
                <InlineHelpPopover
                  title="Error Prevention (H-5)"
                  body="Irreversible decisions open a confirmation modal with a plain-English consequence summary and 16px+ spacing around destructive buttons."
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <AppButton
                  variant="primary"
                  leftIcon={<ShieldCheck className="size-4" strokeWidth={1.75} />}
                  onPress={acceptDialog.open}
                >
                  Confirm Enrolment
                </AppButton>
                <AppButton
                  variant="secondary"
                  leftIcon={<BookOpen className="size-4" strokeWidth={1.75} />}
                  onPress={infoModal.open}
                >
                  Open Info Modal
                </AppButton>
                <AppButton
                  variant="outline"
                  leftIcon={<Sparkles className="size-4" strokeWidth={1.75} />}
                  onPress={() =>
                    notifyToast("Application shortlisted", {
                      description: "Tahsin Ahmed moved to shortlisted candidates.",
                      variant: "success",
                      undoLabel: "Undo",
                      onUndo: () =>
                        notifyToast("Shortlist reverted", {
                          variant: "default",
                        }),
                    })
                  }
                >
                  Trigger Undo Toast
                </AppButton>
              </div>

              <div className="flex flex-wrap items-center gap-4 border-t border-[var(--border-default)] pt-4">
                <AppButton
                  variant="danger-soft"
                  onPress={declineDialog.open}
                >
                  Decline with Rationale
                </AppButton>
                <AppButton
                  variant="outline"
                  isDisabled
                  disabledReason="Select at least one candidate to send a batch reminder."
                >
                  Send Reminder
                </AppButton>
              </div>
            </div>

            <EmptyStateCard
              icon={<FileText className="size-5" strokeWidth={1.75} />}
              title="No circular attached yet"
              description="Upload a recruitment PDF circular or add project details manually so students can inspect your requirements."
              actionLabel="View Faculty Postings"
              actionHref="/faculty/postings"
            />
          </div>
        </section>

        {/* Responsive AppTable */}
        <section className="space-y-3">
          <h2 className="font-heading text-[var(--text-section)] font-medium text-[var(--ink-primary)]">
            Responsive Applicant Table (Desktop Table to Mobile Cards)
          </h2>
          <AppTable
            ariaLabel="Sample research applicants"
            rows={SAMPLE_ROWS}
            columns={columns}
            getRowTextValue={(r) => `${r.studentName} ${r.iubId}`}
          />
        </section>

        {/* Geometry-Matched Skeletons */}
        <section className="space-y-3">
          <h2 className="font-heading text-[var(--text-section)] font-medium text-[var(--ink-primary)]">
            Geometry-Matched Shimmer Skeletons
          </h2>
          <div className="grid gap-4 lg:grid-cols-3">
            <DashboardSpotlightSkeleton />
            <PostingCardSkeleton />
            <ChannelThreadSkeleton />
          </div>
        </section>
      </div>

      {/* Info Modal */}
      <AppModal
        isOpen={infoModal.isOpen}
        onOpenChange={infoModal.setOpen}
        title="Exceptional Enrolment Policy"
        subtitle="Faculty override with transparent audit rationale"
        footer={
          <AppButton variant="primary" onPress={infoModal.close}>
            Understood
          </AppButton>
        }
      >
        <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
          When an applicant does not satisfy all posted criteria, standard acceptance is
          constrained. Faculty can admit the student via Exceptional Enrolment by
          providing a brief rationale recorded for transparency.
        </p>
      </AppModal>

      {/* Primary Confirm Dialog */}
      <ConfirmActionDialog
        isOpen={acceptDialog.isOpen}
        onOpenChange={acceptDialog.setOpen}
        title="Accept applicant into project?"
        consequence="Tahsin Ahmed will be notified immediately and a Faculty-Student Communication Channel will open for this project."
        confirmLabel="Accept & Open Channel"
        intent="primary"
        onConfirm={() => {
          notifyToast("Applicant accepted", {
            description: "Communication channel created for Tahsin Ahmed.",
            variant: "success",
          });
        }}
      />

      {/* Destructive / Rationale Confirm Dialog */}
      <ConfirmActionDialog
        isOpen={declineDialog.isOpen}
        onOpenChange={declineDialog.setOpen}
        title="Decline this application?"
        consequence="The student will see your note and this application will close. You can reopen recruitment later if openings remain."
        confirmLabel="Confirm Decline"
        intent="danger"
        requireReason
        reasonLabel="Constructive note for the student"
        reasonPlaceholder="For example: Please complete CSE 317 first and apply next semester."
        onConfirm={() => {
          notifyToast("Application declined", {
            description: "Feedback sent to the applicant.",
            variant: "warning",
          });
        }}
      />
    </AppShell>
  );
}
