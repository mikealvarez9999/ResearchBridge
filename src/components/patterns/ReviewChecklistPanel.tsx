"use client";

import { useId } from "react";
import { CheckCircle2, ClipboardCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ReviewChecklistItem {
  id: string;
  label: string;
  description?: string;
}

export interface ReviewChecklistPanelProps {
  title?: string;
  items: ReviewChecklistItem[];
  checkedIds: string[];
  onToggle: (id: string) => void;
  className?: string;
}

/**
 * Reusable review checklist (criteria verified, profile reviewed, links opened).
 * Advisory: shows progress with text + icon, never blocks a decision by itself.
 */
export function ReviewChecklistPanel({
  title = "Review checklist",
  items,
  checkedIds,
  onToggle,
  className,
}: ReviewChecklistPanelProps) {
  const headingId = useId();
  const doneCount = items.filter((i) => checkedIds.includes(i.id)).length;
  const allDone = items.length > 0 && doneCount === items.length;

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--surface-card)] p-4 sm:p-5",
        className
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          id={headingId}
          className="flex items-center gap-2 font-heading text-base font-semibold text-[var(--ink-primary)]"
        >
          <ClipboardCheck className="size-4" strokeWidth={1.75} aria-hidden="true" />
          {title}
        </h2>
        <span
          className={cn(
            "inline-flex items-center gap-1 text-xs font-medium",
            allDone ? "text-[var(--status-success-fg)]" : "text-[var(--ink-secondary)]"
          )}
          aria-live="polite"
        >
          {allDone ? (
            <CheckCircle2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          ) : null}
          {doneCount} of {items.length} reviewed
        </span>
      </div>
      <ul className="mt-3 space-y-1.5">
        {items.map((item) => {
          const inputId = `${headingId}-${item.id}`;
          return (
            <li key={item.id}>
              <label
                htmlFor={inputId}
                className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-[var(--radius-control)] px-2 py-2 hover:bg-[var(--surface-subtle)]"
              >
                <input
                  id={inputId}
                  type="checkbox"
                  checked={checkedIds.includes(item.id)}
                  onChange={() => onToggle(item.id)}
                  className="mt-0.5 size-4 shrink-0 accent-[var(--accent-primary)]"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-[var(--ink-primary)]">
                    {item.label}
                  </span>
                  {item.description ? (
                    <span className="block text-xs text-[var(--ink-secondary)]">
                      {item.description}
                    </span>
                  ) : null}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
