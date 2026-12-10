"use client";

import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from "lucide-react";
import { EmptyStateCard } from "@/components/patterns/EmptyStateCard";
import { AppSelect, type SelectOption } from "@/components/ui/AppSelect";
import { cn } from "@/lib/utils";

export interface FilterableListProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  searchLabel?: string;
  filterControls?: ReactNode;
  sortOptions?: SelectOption[];
  sortValue?: string;
  onSortChange?: (value: string) => void;
  totalCount: number;
  itemLabel?: string;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onResetFilters?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  children: ReactNode;
  className?: string;
}

/**
 * Reusable accessible filterable list shell with search, filter slot, sort select,
 * polite live result count, EmptyStateCard fallback, and pagination.
 */
export function FilterableList({
  searchQuery,
  onSearchChange,
  searchPlaceholder = "Search by title, supervisor, skill, or course...",
  searchLabel = "Search opportunities",
  filterControls,
  sortOptions,
  sortValue,
  onSortChange,
  totalCount,
  itemLabel = "postings",
  currentPage,
  totalPages,
  onPageChange,
  onResetFilters,
  emptyTitle = "No matching postings found",
  emptyDescription = "Try adjusting your search keywords or clearing active filters to view all open research opportunities.",
  children,
  className,
}: FilterableListProps) {
  return (
    <div className={cn("space-y-5", className)}>
      {/* Search + Sort Bar */}
      <section
        aria-label="Search and filter controls"
        className="rb-card space-y-4 p-4 sm:p-5"
      >
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px] md:items-end">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="filterable-list-search"
              className="text-sm font-medium text-[var(--ink-primary)]"
            >
              {searchLabel}
            </label>
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-3 size-4 text-[var(--ink-muted)]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                id="filterable-list-search"
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] pl-9 pr-12 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  aria-label="Clear search query"
                  className="absolute right-0 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-control)] text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
                >
                  <X className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>

          {sortOptions && sortOptions.length > 0 && onSortChange ? (
            <AppSelect
              label="Sort by"
              options={sortOptions}
              value={sortValue}
              onChange={onSortChange}
            />
          ) : null}
        </div>

        {filterControls ? (
          <div className="border-t border-[var(--border-default)] pt-3.5">
            {filterControls}
          </div>
        ) : null}
      </section>

      {/* Polite live result count */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <p
          aria-live="polite"
          className="text-sm font-medium text-[var(--ink-secondary)]"
        >
          Showing <span className="font-mono-id font-semibold text-[var(--ink-primary)]">{totalCount}</span>{" "}
          {totalCount === 1 ? itemLabel.replace(/s$/, "") : itemLabel}
        </p>

        {totalPages > 1 && totalCount > 0 ? (
          <p className="font-mono-id text-xs text-[var(--ink-muted)]">
            Page {currentPage} of {totalPages}
          </p>
        ) : null}
      </div>

      {/* Results or EmptyStateCard */}
      {totalCount === 0 ? (
        <EmptyStateCard
          icon={<SlidersHorizontal className="size-5" strokeWidth={1.75} />}
          title={emptyTitle}
          description={emptyDescription}
          actionLabel={onResetFilters ? "Reset filters" : undefined}
          onAction={onResetFilters}
        />
      ) : (
        <div className="space-y-4">{children}</div>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && totalCount > 0 ? (
        <nav
          aria-label="Pagination"
          className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-default)] pt-4"
        >
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
            className="inline-flex min-h-[44px] md:min-h-[38px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3.5 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ChevronLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Previous</span>
          </button>

          <div className="flex items-center gap-1.5">
            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => {
              const isCurrent = page === currentPage;
              return (
                <button
                  key={page}
                  type="button"
                  aria-current={isCurrent ? "page" : undefined}
                  aria-label={`Page ${page}`}
                  onClick={() => onPageChange(page)}
                  className={cn(
                    "inline-flex min-h-[44px] min-w-[44px] md:min-h-[38px] md:min-w-[38px] items-center justify-center rounded-[var(--radius-control)] border font-mono-id text-sm font-medium transition-colors",
                    isCurrent
                      ? "border-[var(--border-strong)] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]"
                      : "border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
                  )}
                >
                  {page}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(currentPage + 1)}
            className="inline-flex min-h-[44px] md:min-h-[38px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3.5 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span>Next</span>
            <ChevronRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </nav>
      ) : null}
    </div>
  );
}
