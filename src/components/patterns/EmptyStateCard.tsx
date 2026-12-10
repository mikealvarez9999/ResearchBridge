import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export interface EmptyStateCardProps {
  icon: ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  secondaryHref?: string;
  onSecondaryAction?: () => void;
  className?: string;
}

/**
 * Purposeful empty-state and contextual-filler card (Design Language Addendum Section 9.3).
 * Replaces awkward blank spaces with calm editorial guidance and decisive next actions.
 */
export function EmptyStateCard({
  icon,
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
  secondaryLabel,
  secondaryHref,
  onSecondaryAction,
  className,
}: EmptyStateCardProps) {
  return (
    <section
      aria-label={title}
      className={cn(
        "rb-card flex flex-col items-start gap-4 p-6 sm:p-7",
        className
      )}
    >
      <div
        aria-hidden="true"
        className="flex size-11 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]"
      >
        {icon}
      </div>

      <div className="max-w-[52ch] space-y-1.5">
        <h2 className="font-heading text-xl font-medium text-[var(--ink-primary)]">
          {title}
        </h2>
        <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
          {description}
        </p>
      </div>

      {actionLabel || secondaryLabel ? (
        <div className="flex flex-wrap items-center gap-3 pt-1">
          {actionLabel && actionHref ? (
            <Link
              href={actionHref}
              className="inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-medium text-[var(--accent-primary-fg)] transition-colors duration-150 hover:bg-[var(--accent-primary-hover)]"
            >
              {actionLabel}
            </Link>
          ) : actionLabel && onAction ? (
            <button
              type="button"
              onClick={onAction}
              className="inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-medium text-[var(--accent-primary-fg)] transition-colors duration-150 hover:bg-[var(--accent-primary-hover)]"
            >
              {actionLabel}
            </button>
          ) : null}

          {secondaryLabel && secondaryHref ? (
            <Link
              href={secondaryHref}
              className="inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--surface-subtle)]"
            >
              {secondaryLabel}
            </Link>
          ) : secondaryLabel && onSecondaryAction ? (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--surface-subtle)]"
            >
              {secondaryLabel}
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
