"use client";

import type { ReactNode } from "react";
import { Button, Popover } from "@heroui/react";
import { HelpCircle } from "lucide-react";

export interface InlineHelpPopoverProps {
  title: string;
  body: ReactNode;
  ariaLabel?: string;
}

/**
 * Click- and keyboard-activated contextual help popover (Nielsen H-10).
 * Strictly avoids hover-only triggers (Robert Jacob Midas Touch principle).
 */
export function InlineHelpPopover({
  title,
  body,
  ariaLabel,
}: InlineHelpPopoverProps) {
  return (
    <Popover>
      <Popover.Trigger className="inline-flex">
        <Button
          variant="ghost"
          size="sm"
          isIconOnly
          aria-label={ariaLabel ?? `Explain ${title}`}
          className="min-h-[44px] min-w-[44px] md:min-h-[32px] md:min-w-[32px] rounded-full text-[var(--ink-muted)] hover:text-[var(--accent-primary)]"
        >
          <HelpCircle className="size-4" strokeWidth={1.75} aria-hidden="true" />
        </Button>
      </Popover.Trigger>
      <Popover.Content
        placement="top"
        className="rb-overlay max-w-xs border border-[var(--border-strong)] bg-[var(--surface-overlay)] p-3 text-[var(--ink-primary)]"
      >
        <Popover.Arrow />
        <Popover.Dialog className="space-y-1.5 outline-none">
          <Popover.Heading className="text-sm font-semibold text-[var(--ink-primary)]">
            {title}
          </Popover.Heading>
          <div className="text-xs leading-relaxed text-[var(--ink-secondary)]">
            {body}
          </div>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
