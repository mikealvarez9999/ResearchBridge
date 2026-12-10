"use client";

import { useMemo, useState } from "react";
import {
  Chip,
  ComboBox,
  Description,
  FieldError,
  Input,
  Label,
  ListBox,
} from "@heroui/react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SkillOption {
  id: string;
  label: string;
  category?: string;
  aliases?: string[];
}

export interface AppSkillMultiSelectProps {
  label: string;
  options: SkillOption[];
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
  placeholder?: string;
  description?: string;
  errorMessage?: string;
  maxSelections?: number;
  className?: string;
}

/**
 * Searchable multi-select skill picker built on HeroUI v3 ComboBox.
 * Supports alias matching (e.g., searching "ML" finds "Machine Learning")
 * and accessible removable skill chips.
 */
export function AppSkillMultiSelect({
  label,
  options,
  selectedIds,
  onChange,
  placeholder = "Search skills or aliases (e.g. ML, React, CSE)...",
  description,
  errorMessage,
  maxSelections,
  className,
}: AppSkillMultiSelectProps) {
  const [query, setQuery] = useState("");
  const [liveStatus, setLiveStatus] = useState("");

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const selectedOptions = useMemo(
    () =>
      selectedIds
        .map((id) => options.find((opt) => opt.id === id))
        .filter((opt): opt is SkillOption => Boolean(opt)),
    [options, selectedIds]
  );

  const filteredOptions = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return options.filter((opt) => {
      if (selectedSet.has(opt.id)) return false;
      if (!normalized) return true;
      if (opt.label.toLowerCase().includes(normalized)) return true;
      if (opt.category && opt.category.toLowerCase().includes(normalized)) return true;
      return Boolean(
        opt.aliases?.some((alias) => alias.toLowerCase().includes(normalized))
      );
    });
  }, [options, query, selectedSet]);

  const atLimit = Boolean(maxSelections && selectedIds.length >= maxSelections);

  function addSkill(id: string) {
    if (!id || selectedSet.has(id) || atLimit) return;
    const found = options.find((o) => o.id === id);
    onChange([...selectedIds, id]);
    setQuery("");
    if (found) {
      setLiveStatus(`Added ${found.label}.`);
    }
  }

  function removeSkill(id: string) {
    const found = options.find((o) => o.id === id);
    onChange(selectedIds.filter((item) => item !== id));
    if (found) {
      setLiveStatus(`Removed ${found.label}.`);
    }
  }

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="sr-only" aria-live="polite">
        {liveStatus}
      </div>

      <ComboBox
        inputValue={query}
        onInputChange={setQuery}
        selectedKey={null}
        onSelectionChange={(key) => {
          if (key) addSkill(String(key));
        }}
        menuTrigger="focus"
        allowsEmptyCollection
        isDisabled={atLimit}
        isInvalid={Boolean(errorMessage)}
        fullWidth
      >
        <Label isInvalid={Boolean(errorMessage)}>{label}</Label>
        <ComboBox.InputGroup className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3">
          <Search
            className="size-4 shrink-0 text-[var(--ink-muted)]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <Input
            placeholder={atLimit ? `Maximum ${maxSelections} selected` : placeholder}
            className="text-sm text-[var(--ink-primary)]"
          />
          <ComboBox.Trigger aria-label={`Toggle ${label} options`} />
        </ComboBox.InputGroup>
        {description && !errorMessage ? (
          <Description className="text-xs text-[var(--ink-muted)]">
            {description}
          </Description>
        ) : null}
        {errorMessage ? (
          <FieldError className="text-xs text-[var(--status-danger-fg)]">
            {errorMessage}
          </FieldError>
        ) : null}
        <ComboBox.Popover className="rb-overlay border border-[var(--border-strong)] bg-[var(--surface-overlay)]">
          <ListBox
            aria-label={`${label} suggestions`}
            renderEmptyState={() => (
              <div className="px-3 py-2 text-xs text-[var(--ink-muted)]">
                No matching skills found. Try another keyword or alias.
              </div>
            )}
          >
            {filteredOptions.map((opt) => (
              <ListBox.Item
                key={opt.id}
                id={opt.id}
                textValue={`${opt.label} ${opt.aliases?.join(" ") ?? ""}`}
                className="min-h-[40px] cursor-pointer rounded-[var(--radius-control)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="font-medium">{opt.label}</span>
                  {opt.category ? (
                    <span className="text-xs text-[var(--ink-muted)]">
                      {opt.category}
                    </span>
                  ) : null}
                </div>
              </ListBox.Item>
            ))}
          </ListBox>
        </ComboBox.Popover>
      </ComboBox>

      {selectedOptions.length > 0 ? (
        <div className="flex flex-wrap gap-2 pt-1" role="list" aria-label={`Selected ${label}`}>
          {selectedOptions.map((opt) => (
            <div key={opt.id} role="listitem">
              <Chip
                size="sm"
                variant="soft"
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--accent-soft-fg)]"
              >
                <Chip.Label>{opt.label}</Chip.Label>
                <button
                  type="button"
                  onClick={() => removeSkill(opt.id)}
                  aria-label={`Remove ${opt.label}`}
                  className="inline-flex min-h-[44px] min-w-[44px] md:min-h-[26px] md:min-w-[26px] items-center justify-center rounded-full hover:bg-[var(--surface-card)]"
                >
                  <X className="size-3.5 md:size-3" strokeWidth={2} aria-hidden="true" />
                </button>
              </Chip>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
