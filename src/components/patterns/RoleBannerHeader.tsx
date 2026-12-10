import type { ReactNode } from "react";
import { BookOpenCheck, Building2, GraduationCap } from "lucide-react";
import type { UserRole } from "@/lib/types/domain";
import { cn } from "@/lib/utils";

const ROLE_DISPLAY: Record<
  UserRole,
  { label: string; icon: typeof GraduationCap }
> = {
  student: { label: "Student · CSE", icon: GraduationCap },
  faculty: { label: "Faculty Supervisor · CSE", icon: BookOpenCheck },
  staff: { label: "Department Staff · CSE", icon: Building2 },
};

export interface RoleBannerHeaderProps {
  role: UserRole;
  roleLabelOverride?: string;
  heading: string;
  subtitle: string;
  metaLine?: string;
  actions?: ReactNode;
  className?: string;
}

/**
 * Editorial dashboard header displaying a prominent Current Role Indicator
 * beside the Newsreader heading (Design Language v1.1 Addendum Section 9.1).
 * Avoids eyebrow/kicker labels above the heading; role context sits cleanly
 * inline with the title row.
 */
export function RoleBannerHeader({
  role,
  roleLabelOverride,
  heading,
  subtitle,
  metaLine,
  actions,
  className,
}: RoleBannerHeaderProps) {
  const roleMeta = ROLE_DISPLAY[role];
  const Icon = roleMeta.icon;

  return (
    <header
      className={cn(
        "flex flex-col justify-between gap-4 border-b border-[var(--border-default)] pb-6 lg:flex-row lg:items-end",
        className
      )}
    >
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-heading text-[length:var(--text-page-title)] font-bold leading-tight tracking-[-0.02em] text-[var(--ink-primary)]">
            {heading}
          </h1>
          <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-soft-fg)]">
            <Icon className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{roleLabelOverride ?? roleMeta.label}</span>
          </span>
        </div>

        <p className="max-w-[64ch] text-[length:var(--text-body)] leading-relaxed text-[var(--ink-secondary)]">
          {subtitle}
        </p>

        {metaLine ? (
          <p className="font-mono-id text-[length:var(--text-caption)] font-medium text-[var(--ink-muted)]">
            {metaLine}
          </p>
        ) : null}
      </div>

      {actions ? (
        <div className="flex flex-wrap items-center gap-2.5">{actions}</div>
      ) : null}
    </header>
  );
}
