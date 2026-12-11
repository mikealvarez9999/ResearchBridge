"use client";

import { useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";

export interface StatusTabItem<T extends string> {
  id: T;
  label: string;
  count: number;
}

export interface StatusTabsProps<T extends string> {
  idPrefix: string;
  ariaLabel: string;
  tabs: StatusTabItem<T>[];
  active: T;
  onChange: (id: T) => void;
}

/**
 * WAI-ARIA tablist with roving tabindex and arrow-key navigation.
 * Pair the active tab with a `role="tabpanel"` whose id is `${idPrefix}-tabpanel`.
 */
export function StatusTabs<T extends string>({
  idPrefix,
  ariaLabel,
  tabs,
  active,
  onChange,
}: StatusTabsProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const next =
      event.key === "ArrowRight"
        ? (index + 1) % tabs.length
        : (index - 1 + tabs.length) % tabs.length;
    const target = tabs[next];
    if (target) {
      onChange(target.id);
      refs.current[next]?.focus();
    }
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border-default)] pb-3"
    >
      {tabs.map((tab, index) => {
        const isSelected = tab.id === active;
        return (
          <button
            key={tab.id}
            ref={(node) => {
              refs.current[index] = node;
            }}
            type="button"
            role="tab"
            id={`${idPrefix}-tab-${tab.id}`}
            tabIndex={isSelected ? 0 : -1}
            aria-selected={isSelected}
            aria-controls={`${idPrefix}-tabpanel`}
            onClick={() => onChange(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={cn(
              "inline-flex min-h-[44px] md:min-h-[36px] items-center gap-2 rounded-[var(--radius-control)] border px-3.5 text-sm font-medium transition-colors",
              isSelected
                ? "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]"
                : "border-transparent bg-transparent text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
            )}
          >
            <span>{tab.label}</span>
            <span className="font-mono-id rounded-[var(--radius-pill)] bg-[var(--surface-card)] px-2 py-0.5 text-xs font-semibold text-[var(--ink-secondary)]">
              {tab.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
