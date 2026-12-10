import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface DashboardSpotlightProps {
  title: string;
  description: string;
  badge?: ReactNode;
  highlightFigure?: {
    value: string;
    caption: string;
  };
  details?: Array<{
    label: string;
    value: string;
  }>;
  actions?: ReactNode;
  tone?: "default" | "warm";
  className?: string;
}

/**
 * Attention-weighted editorial spotlight card replacing generic 4-KPI-card rows.
 * Uses full semantic borders (never one-sided accent bars) and tabular numerals.
 */
export function DashboardSpotlight({
  title,
  description,
  badge,
  highlightFigure,
  details,
  actions,
  tone = "default",
  className,
}: DashboardSpotlightProps) {
  return (
    <section
      aria-label={title}
      className={cn(
        tone === "warm" ? "rb-card-warm p-5 sm:p-6" : "rb-card p-5 sm:p-6",
        className
      )}
    >
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1 space-y-2.5">
          {badge ? <div className="flex flex-wrap items-center gap-2">{badge}</div> : null}

          <h2 className="font-heading text-xl font-bold leading-snug text-[var(--ink-primary)] sm:text-2xl">
            {title}
          </h2>

          <p className="max-w-[60ch] text-[length:var(--text-body)] leading-relaxed text-[var(--ink-secondary)]">
            {description}
          </p>

          {details && details.length > 0 ? (
            <dl className="flex flex-wrap gap-x-6 gap-y-2 pt-1">
              {details.map((item) => (
                <div key={item.label} className="space-y-0.5">
                  <dt className="text-xs font-medium text-[var(--ink-muted)]">{item.label}</dt>
                  <dd className="font-mono-id text-sm font-semibold text-[var(--ink-primary)]">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>

        {highlightFigure ? (
          <div className="shrink-0 border-t border-[var(--border-default)] pt-3 text-left sm:min-w-[144px] sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0 sm:text-right">
            <p className="font-heading text-3xl font-semibold tabular-nums leading-none text-[var(--ink-primary)]">
              {highlightFigure.value}
            </p>
            <p className="mt-1.5 text-xs font-medium text-[var(--ink-secondary)]">
              {highlightFigure.caption}
            </p>
          </div>
        ) : null}
      </div>

      {actions ? (
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[var(--border-default)] pt-4">
          {actions}
        </div>
      ) : null}
    </section>
  );
}
