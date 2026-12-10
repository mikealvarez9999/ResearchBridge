"use client";

import { Description, FieldError, Label, ListBox, Select } from "@heroui/react";
import { cn } from "@/lib/utils";

export interface SelectOption {
  id: string;
  label: string;
  description?: string;
}

export interface AppSelectProps {
  label: string;
  options: SelectOption[];
  value?: string;
  onChange?: (id: string) => void;
  placeholder?: string;
  description?: string;
  errorMessage?: string;
  isRequired?: boolean;
  isDisabled?: boolean;
  className?: string;
}

/**
 * HeroUI v3 Select wrapper passing explicit `id` and `textValue`
 * separately from React's `key` on every `ListBox.Item`.
 */
export function AppSelect({
  label,
  options,
  value,
  onChange,
  placeholder = "Choose an option",
  description,
  errorMessage,
  isRequired = false,
  isDisabled = false,
  className,
}: AppSelectProps) {
  return (
    <Select
      value={value || null}
      onChange={(next) => {
        if (onChange) {
          onChange(next ? String(next) : "");
        }
      }}
      placeholder={placeholder}
      isRequired={isRequired}
      isDisabled={isDisabled}
      isInvalid={Boolean(errorMessage)}
      fullWidth
      className={cn("flex flex-col gap-1.5", className)}
    >
      <Label isRequired={isRequired} isInvalid={Boolean(errorMessage)}>
        {label}
      </Label>
      <Select.Trigger className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm text-[var(--ink-primary)]">
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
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
      <Select.Popover className="rb-overlay border border-[var(--border-strong)] bg-[var(--surface-overlay)]">
        <ListBox aria-label={label}>
          {options.map((opt) => (
            <ListBox.Item
              key={opt.id}
              id={opt.id}
              textValue={opt.label}
              className="min-h-[40px] cursor-pointer rounded-[var(--radius-control)] px-3 py-2 text-sm text-[var(--ink-primary)]"
            >
              <div className="flex flex-col">
                <span className="font-medium">{opt.label}</span>
                {opt.description ? (
                  <span className="text-xs text-[var(--ink-muted)]">
                    {opt.description}
                  </span>
                ) : null}
              </div>
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}
