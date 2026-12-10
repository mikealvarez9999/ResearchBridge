"use client";

import type { ReactNode } from "react";
import { Chip } from "@heroui/react";
import {
  AlertTriangle,
  Ban,
  CalendarClock,
  CheckCheck,
  CheckCircle2,
  Clock,
  Eye,
  FileEdit,
  ShieldAlert,
  Sparkles,
  Users,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type CanonicalStatus =
  | "open"
  | "filled"
  | "closed"
  | "draft"
  | "submitted"
  | "under_review"
  | "shortlisted"
  | "accepted"
  | "declined"
  | "withdrawn"
  | "sent"
  | "viewed"
  | "appointment_offered"
  | "confirmed"
  | "reschedule_requested"
  | "meeting_held"
  | "eligible"
  | "partial"
  | "unmet"
  | "exceptional"
  | "ongoing"
  | "active"
  | "invited"
  | "pending"
  | "in_progress"
  | "awaiting_signoff"
  | "completed"
  | "cleared"
  | "suspended";

interface StatusConfig {
  label: string;
  toneClass: string;
  icon: ReactNode;
}

const STATUS_MAP: Record<CanonicalStatus, StatusConfig> = {
  open: {
    label: "Open",
    toneClass:
      "bg-[var(--status-success-bg)] text-[var(--status-success-fg)] border-[var(--status-success-border)]",
    icon: <CheckCircle2 className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  active: {
    label: "Active",
    toneClass:
      "bg-[var(--status-success-bg)] text-[var(--status-success-fg)] border-[var(--status-success-border)]",
    icon: <CheckCircle2 className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  accepted: {
    label: "Accepted",
    toneClass:
      "bg-[var(--status-success-bg)] text-[var(--status-success-fg)] border-[var(--status-success-border)]",
    icon: <CheckCircle2 className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  eligible: {
    label: "Meets criteria",
    toneClass:
      "bg-[var(--status-success-bg)] text-[var(--status-success-fg)] border-[var(--status-success-border)]",
    icon: <CheckCircle2 className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  confirmed: {
    label: "Confirmed",
    toneClass:
      "bg-[var(--status-success-bg)] text-[var(--status-success-fg)] border-[var(--status-success-border)]",
    icon: <CheckCheck className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  completed: {
    label: "Completed",
    toneClass:
      "bg-[var(--status-success-bg)] text-[var(--status-success-fg)] border-[var(--status-success-border)]",
    icon: <CheckCheck className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  cleared: {
    label: "Cleared",
    toneClass:
      "bg-[var(--status-success-bg)] text-[var(--status-success-fg)] border-[var(--status-success-border)]",
    icon: <CheckCircle2 className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  filled: {
    label: "Filled",
    toneClass:
      "bg-[var(--accent-soft)] text-[var(--accent-soft-fg)] border-[var(--border-strong)]",
    icon: <Users className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  meeting_held: {
    label: "Meeting held",
    toneClass:
      "bg-[var(--accent-soft)] text-[var(--accent-soft-fg)] border-[var(--border-strong)]",
    icon: <CheckCheck className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  ongoing: {
    label: "Ongoing research",
    toneClass:
      "bg-[var(--accent-soft)] text-[var(--accent-soft-fg)] border-[var(--border-strong)]",
    icon: <Users className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  shortlisted: {
    label: "Shortlisted",
    toneClass:
      "bg-[var(--status-info-bg)] text-[var(--status-info-fg)] border-[var(--status-info-border)]",
    icon: <Sparkles className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  appointment_offered: {
    label: "Appointment offered",
    toneClass:
      "bg-[var(--status-info-bg)] text-[var(--status-info-fg)] border-[var(--status-info-border)]",
    icon: <CalendarClock className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  under_review: {
    label: "Under review",
    toneClass:
      "bg-[var(--status-info-bg)] text-[var(--status-info-fg)] border-[var(--status-info-border)]",
    icon: <Eye className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  viewed: {
    label: "Viewed",
    toneClass:
      "bg-[var(--status-info-bg)] text-[var(--status-info-fg)] border-[var(--status-info-border)]",
    icon: <Eye className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  in_progress: {
    label: "In progress",
    toneClass:
      "bg-[var(--status-info-bg)] text-[var(--status-info-fg)] border-[var(--status-info-border)]",
    icon: <Clock className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  invited: {
    label: "Invited",
    toneClass:
      "bg-[var(--status-info-bg)] text-[var(--status-info-fg)] border-[var(--status-info-border)]",
    icon: <Users className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  submitted: {
    label: "Submitted",
    toneClass:
      "bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)] border-[var(--status-warning-border)]",
    icon: <Clock className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  sent: {
    label: "Sent",
    toneClass:
      "bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)] border-[var(--status-warning-border)]",
    icon: <Clock className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  pending: {
    label: "Pending",
    toneClass:
      "bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)] border-[var(--status-warning-border)]",
    icon: <Clock className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  partial: {
    label: "Partial match",
    toneClass:
      "bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)] border-[var(--status-warning-border)]",
    icon: <AlertTriangle className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  reschedule_requested: {
    label: "Reschedule requested",
    toneClass:
      "bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)] border-[var(--status-warning-border)]",
    icon: <CalendarClock className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  awaiting_signoff: {
    label: "Awaiting sign-off",
    toneClass:
      "bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)] border-[var(--status-warning-border)]",
    icon: <Clock className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  draft: {
    label: "Draft",
    toneClass:
      "bg-[var(--surface-subtle)] text-[var(--ink-secondary)] border-[var(--border-strong)]",
    icon: <FileEdit className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  exceptional: {
    label: "Exceptional enrolment",
    toneClass:
      "bg-[var(--accent-track-bg)] text-[var(--accent-track-fg)] border-[var(--accent-track-border)]",
    icon: <ShieldAlert className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  declined: {
    label: "Declined",
    toneClass:
      "bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)] border-[var(--status-danger-border)]",
    icon: <XCircle className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  unmet: {
    label: "Missing required",
    toneClass:
      "bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)] border-[var(--status-danger-border)]",
    icon: <XCircle className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  closed: {
    label: "Closed",
    toneClass:
      "bg-[var(--surface-subtle)] text-[var(--ink-secondary)] border-[var(--border-strong)]",
    icon: <Ban className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  withdrawn: {
    label: "Withdrawn",
    toneClass:
      "bg-[var(--surface-subtle)] text-[var(--ink-secondary)] border-[var(--border-strong)]",
    icon: <Ban className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
  suspended: {
    label: "Suspended",
    toneClass:
      "bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)] border-[var(--status-danger-border)]",
    icon: <Ban className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
};

export interface StatusBadgeProps {
  status: CanonicalStatus;
  size?: "sm" | "md";
  labelOverride?: string;
  className?: string;
}

/**
 * Mandatory sensory-redundancy status badge: pairs semantic color tokens,
 * a distinct Lucide icon, and an explicit text label (never color-only).
 */
export function StatusBadge({
  status,
  size = "sm",
  labelOverride,
  className,
}: StatusBadgeProps) {
  const config = STATUS_MAP[status];

  return (
    <Chip
      size={size === "md" ? "md" : "sm"}
      variant="soft"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border px-2.5 font-medium",
        size === "md"
          ? "px-3 py-1 text-[length:var(--text-ui)]"
          : "px-2.5 py-0.5 text-[length:var(--text-caption)]",
        config.toneClass,
        className
      )}
    >
      {config.icon}
      <Chip.Label className="leading-none">{labelOverride ?? config.label}</Chip.Label>
    </Chip>
  );
}
