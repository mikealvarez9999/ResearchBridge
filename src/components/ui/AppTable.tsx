"use client";

import { useMemo, useState, type ComponentProps, type ReactNode } from "react";
import { Table } from "@heroui/react";
import { cn } from "@/lib/utils";

type TableSortDescriptor = NonNullable<ComponentProps<typeof Table.Content>["sortDescriptor"]>;

export interface AppTableColumn<T> {
  id: string;
  header: string;
  isRowHeader?: boolean;
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  renderCell: (row: T) => ReactNode;
  className?: string;
}

export interface AppTableProps<T extends { id: string }> {
  ariaLabel: string;
  rows: T[];
  columns: AppTableColumn<T>[];
  getRowTextValue?: (row: T) => string;
  emptyTitle?: string;
  emptyDescription?: string;
  onRowAction?: (row: T) => void;
  className?: string;
}

/**
 * Responsive HeroUI v3 Table wrapper:
 * - Desktop/tablet (>= 768px): full sortable `Table` with explicit `id` + `textValue`
 * - Mobile (< 768px): stacked accessible summary cards with zero horizontal scroll trap
 */
export function AppTable<T extends { id: string }>({
  ariaLabel,
  rows,
  columns,
  getRowTextValue,
  emptyTitle = "No entries yet",
  emptyDescription = "Matching items will appear here once added.",
  onRowAction,
  className,
}: AppTableProps<T>) {
  const [sortDescriptor, setSortDescriptor] = useState<TableSortDescriptor | undefined>(
    undefined
  );
  const [sortAnnouncement, setSortAnnouncement] = useState("");

  const sortedRows = useMemo(() => {
    if (!sortDescriptor?.column) return rows;
    const col = columns.find((c) => c.id === String(sortDescriptor.column));
    if (!col || !col.sortValue) return rows;

    const getVal = col.sortValue;
    const dir = sortDescriptor.direction === "descending" ? -1 : 1;
    return [...rows].sort((a, b) => {
      const av = getVal(a);
      const bv = getVal(b);
      if (typeof av === "number" && typeof bv === "number") {
        return (av - bv) * dir;
      }
      return String(av).localeCompare(String(bv)) * dir;
    });
  }, [rows, columns, sortDescriptor]);

  function handleSortChange(next: TableSortDescriptor) {
    setSortDescriptor(next);
    const col = columns.find((c) => c.id === String(next.column));
    if (col) {
      setSortAnnouncement(`Sorted by ${col.header} ${next.direction}.`);
    }
  }

  if (rows.length === 0) {
    return (
      <div className="rb-card p-6 text-center">
        <p className="text-base font-semibold text-[var(--ink-primary)]">{emptyTitle}</p>
        <p className="mt-1 text-sm text-[var(--ink-secondary)]">{emptyDescription}</p>
      </div>
    );
  }

  return (
    <div className={cn("w-full", className)}>
      <div className="sr-only" aria-live="polite">
        {sortAnnouncement}
      </div>

      {/* Desktop & tablet table (>= 768px) */}
      <div className="hidden md:block">
        <Table className="rb-card overflow-hidden">
          <Table.ScrollContainer>
            <Table.Content
              aria-label={ariaLabel}
              sortDescriptor={sortDescriptor}
              onSortChange={handleSortChange}
              onRowAction={
                onRowAction
                  ? (key) => {
                      const found = sortedRows.find((r) => r.id === String(key));
                      if (found) onRowAction(found);
                    }
                  : undefined
              }
            >
              <Table.Header>
                {columns.map((col) => (
                  <Table.Column
                    key={col.id}
                    id={col.id}
                    isRowHeader={col.isRowHeader}
                    allowsSorting={col.sortable}
                    className={col.className}
                  >
                    {({ sortDirection }) =>
                      col.sortable ? (
                        <Table.SortableColumnHeader sortDirection={sortDirection}>
                          {col.header}
                        </Table.SortableColumnHeader>
                      ) : (
                        col.header
                      )
                    }
                  </Table.Column>
                ))}
              </Table.Header>
              <Table.Body>
                {sortedRows.map((row) => {
                  const rowText = getRowTextValue ? getRowTextValue(row) : row.id;
                  return (
                    <Table.Row
                      key={row.id}
                      id={row.id}
                      textValue={rowText}
                      className={onRowAction ? "cursor-pointer hover:bg-[var(--surface-card-hover)]" : undefined}
                    >
                      {columns.map((col) => (
                        <Table.Cell key={col.id} className={col.className}>
                          {col.renderCell(row)}
                        </Table.Cell>
                      ))}
                    </Table.Row>
                  );
                })}
              </Table.Body>
            </Table.Content>
          </Table.ScrollContainer>
        </Table>
      </div>

      {/* Mobile stacked summary cards (< 768px) */}
      <div className="flex flex-col gap-3 md:hidden" role="list" aria-label={ariaLabel}>
        {sortedRows.map((row) => (
          <div
            key={row.id}
            role="listitem"
            className="rb-card flex flex-col gap-2.5 p-4"
          >
            {columns.map((col, idx) => (
              <div
                key={col.id}
                className={cn(
                  "flex items-start justify-between gap-3",
                  idx === 0
                    ? "border-b border-[var(--border-default)] pb-2"
                    : "text-sm"
                )}
              >
                <span className="shrink-0 text-xs font-medium text-[var(--ink-muted)]">
                  {col.header}
                </span>
                <div className="min-w-0 text-right text-[var(--ink-primary)]">
                  {col.renderCell(row)}
                </div>
              </div>
            ))}
            {onRowAction ? (
              <button
                type="button"
                onClick={() => onRowAction(row)}
                className="mt-1 inline-flex min-h-[44px] w-full items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3 text-sm font-medium text-[var(--ink-primary)]"
              >
                Open details
              </button>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
