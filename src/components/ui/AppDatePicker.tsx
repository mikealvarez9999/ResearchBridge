"use client";

import {
  Calendar,
  DateField,
  DatePicker,
  Description,
  FieldError,
  Label,
} from "@heroui/react";
import { getLocalTimeZone, parseDate, today, type DateValue } from "@internationalized/date";
import { cn } from "@/lib/utils";

export interface AppDatePickerProps {
  label: string;
  value?: string;
  onChange?: (isoDate: string) => void;
  minDate?: string;
  maxDate?: string;
  disallowPastDates?: boolean;
  description?: string;
  errorMessage?: string;
  isRequired?: boolean;
  isDisabled?: boolean;
  className?: string;
}

function safeParseDate(iso?: string): DateValue | undefined {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return undefined;
  try {
    return parseDate(iso);
  } catch {
    return undefined;
  }
}

/**
 * Bounded HeroUI v3 DatePicker + Calendar wrapper using `@internationalized/date`.
 * Prevents past deadlines when `disallowPastDates` is set (Norman constraints).
 */
export function AppDatePicker({
  label,
  value,
  onChange,
  minDate,
  maxDate,
  disallowPastDates = false,
  description,
  errorMessage,
  isRequired = false,
  isDisabled = false,
  className,
}: AppDatePickerProps) {
  const parsedValue = safeParseDate(value) ?? null;
  const computedMin =
    safeParseDate(minDate) ??
    (disallowPastDates ? today(getLocalTimeZone()) : undefined);
  const computedMax = safeParseDate(maxDate);

  return (
    <DatePicker
      value={parsedValue}
      onChange={(next) => {
        if (onChange) {
          onChange(next ? next.toString() : "");
        }
      }}
      minValue={computedMin}
      maxValue={computedMax}
      isRequired={isRequired}
      isDisabled={isDisabled}
      isInvalid={Boolean(errorMessage)}
      className={cn("flex flex-col gap-1.5", className)}
    >
      <Label isRequired={isRequired} isInvalid={Boolean(errorMessage)}>
        {label}
      </Label>
      <DateField.Group
        fullWidth
        className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3"
      >
        <DateField.Input>
          {(segment) => <DateField.Segment segment={segment} />}
        </DateField.Input>
        <DateField.Suffix>
          <DatePicker.Trigger
            aria-label={`Open ${label} calendar`}
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-[var(--radius-control)]"
          >
            <DatePicker.TriggerIndicator />
          </DatePicker.Trigger>
        </DateField.Suffix>
      </DateField.Group>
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
      <DatePicker.Popover className="rb-overlay border border-[var(--border-strong)] bg-[var(--surface-overlay)] p-3">
        <Calendar aria-label={`${label} calendar`}>
          <Calendar.Header>
            <Calendar.NavButton slot="previous" />
            <Calendar.Heading />
            <Calendar.NavButton slot="next" />
          </Calendar.Header>
          <Calendar.Grid>
            <Calendar.GridHeader>
              {(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}
            </Calendar.GridHeader>
            <Calendar.GridBody>
              {(date) => <Calendar.Cell date={date} />}
            </Calendar.GridBody>
          </Calendar.Grid>
        </Calendar>
      </DatePicker.Popover>
    </DatePicker>
  );
}
