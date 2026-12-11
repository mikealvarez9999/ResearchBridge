"use client";

import type { ReactNode } from "react";
import { Button, type ButtonProps, Spinner } from "@heroui/react";
import { InlineHelpPopover } from "@/components/ui/InlineHelpPopover";
import { cn } from "@/lib/utils";

export interface AppButtonProps extends Omit<ButtonProps, "children" | "className"> {
  children: ReactNode;
  className?: string;
  isLoading?: boolean;
  loadingLabel?: string;
  disabledReason?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

/**
 * Thin HCI wrapper around HeroUI v3 Button:
 * - Minimum 44x44px touch target on mobile viewports (`min-h-[44px] md:min-h-[38px]`)
 * - Accessible `aria-busy` + spinner state during async work
 * - Optional `disabledReason` surfaced via keyboard/touch-accessible InlineHelpPopover
 */
export function AppButton({
  children,
  isLoading = false,
  loadingLabel,
  disabledReason,
  leftIcon,
  rightIcon,
  isDisabled,
  className,
  variant = "primary",
  size = "md",
  ...rest
}: AppButtonProps) {
  const effectiveDisabled = Boolean(isDisabled || isLoading);

  const buttonNode = (
    <Button
      variant={variant}
      size={size}
      isDisabled={effectiveDisabled}
      aria-busy={isLoading || undefined}
      aria-description={effectiveDisabled && disabledReason ? disabledReason : undefined}
      className={cn(
        "min-h-[44px] md:min-h-[38px] gap-2 font-medium transition-colors duration-150",
        "rounded-[var(--radius-control)]",
        variant === "outline" &&
          "border border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]",
        className
      )}
      {...rest}
    >
      {isLoading ? (
        <>
          <Spinner size="sm" color="current" aria-hidden="true" />
          <span>{loadingLabel ?? children}</span>
        </>
      ) : (
        <>
          {leftIcon ? (
            <span aria-hidden="true" className="inline-flex shrink-0">
              {leftIcon}
            </span>
          ) : null}
          <span>{children}</span>
          {rightIcon ? (
            <span aria-hidden="true" className="inline-flex shrink-0">
              {rightIcon}
            </span>
          ) : null}
        </>
      )}
    </Button>
  );

  if (effectiveDisabled && disabledReason) {
    return (
      <span className="inline-flex items-center gap-1">
        {buttonNode}
        <InlineHelpPopover
          title="Why this action is inactive"
          body={disabledReason}
          ariaLabel={`Why ${typeof children === "string" ? children : "this action"} is inactive`}
        />
      </span>
    );
  }

  return buttonNode;
}
