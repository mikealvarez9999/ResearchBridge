"use client";

import { Ban, CheckCircle2, Circle, Clock, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export type TimelineStepState =
  | "completed"
  | "current"
  | "upcoming"
  | "declined"
  | "withdrawn";

export interface StatusTimelineStep {
  id: string;
  label: string;
  detail?: string;
  timestamp?: string;
  state: TimelineStepState;
}

export interface StatusTimelineProps {
  steps: StatusTimelineStep[];
  ariaLabel?: string;
  className?: string;
}

const STATE_CONFIG: Record<
  TimelineStepState,
  {
    badgeLabel: string;
    iconBgClass: string;
    connectorClass: string;
    labelClass: string;
  }
> = {
  completed: {
    badgeLabel: "Completed",
    iconBgClass:
      "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-fg)]",
    connectorClass: "bg-[var(--status-success-border)]",
    labelClass: "text-[var(--ink-primary)]",
  },
  current: {
    badgeLabel: "Current step",
    iconBgClass:
      "border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info-fg)]",
    connectorClass: "bg-[var(--border-default)]",
    labelClass: "text-[var(--ink-primary)]",
  },
  upcoming: {
    badgeLabel: "Upcoming",
    iconBgClass:
      "border-[var(--border-default)] bg-[var(--surface-subtle)] text-[var(--ink-muted)]",
    connectorClass: "bg-[var(--border-default)]",
    labelClass: "text-[var(--ink-muted)]",
  },
  declined: {
    badgeLabel: "Declined",
    iconBgClass:
      "border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)]",
    connectorClass: "bg-[var(--status-danger-border)]",
    labelClass: "text-[var(--status-danger-fg)]",
  },
  withdrawn: {
    badgeLabel: "Withdrawn",
    iconBgClass:
      "border-[var(--border-strong)] bg-[var(--surface-subtle)] text-[var(--ink-secondary)]",
    connectorClass: "bg-[var(--border-default)]",
    labelClass: "text-[var(--ink-secondary)]",
  },
};

function StepIcon({ state }: { state: TimelineStepState }) {
  if (state === "completed") {
    return <CheckCircle2 className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />;
  }
  if (state === "current") {
    return <Clock className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />;
  }
  if (state === "declined") {
    return <XCircle className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />;
  }
  if (state === "withdrawn") {
    return <Ban className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />;
  }
  return <Circle className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />;
}

/**
 * Accessible, sensory-redundant status timeline for application and proposal tracking.
 * Pairs distinct Lucide icons, semantic CSS tokens, and explicit text labels.
 */
export function StatusTimeline({
  steps,
  ariaLabel = "Application progress timeline",
  className,
}: StatusTimelineProps) {
  return (
    <ol aria-label={ariaLabel} className={cn("space-y-0", className)}>
      {steps.map((step, index) => {
        const config = STATE_CONFIG[step.state];
        const isLast = index === steps.length - 1;

        return (
          <li
            key={step.id}
            aria-current={step.state === "current" ? "step" : undefined}
            className="relative flex gap-3 pb-5 last:pb-0"
          >
            {!isLast ? (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute left-[15px] top-8 bottom-0 w-0.5",
                  config.connectorClass
                )}
              />
            ) : null}

            <span
              className={cn(
                "relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border",
                config.iconBgClass
              )}
            >
              <StepIcon state={step.state} />
            </span>

            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "text-sm font-semibold",
                      config.labelClass
                    )}
                  >
                    {step.label}
                  </span>
                  <span className="rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                    {config.badgeLabel}
                  </span>
                </div>
                {step.timestamp ? (
                  <span className="text-xs text-[var(--ink-muted)]">
                    {step.timestamp}
                  </span>
                ) : null}
              </div>

              {step.detail ? (
                <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {step.detail}
                </p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
