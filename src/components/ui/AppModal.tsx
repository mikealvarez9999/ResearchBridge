"use client";

import type { ReactNode } from "react";
import { Modal, useOverlayState } from "@heroui/react";
import { cn } from "@/lib/utils";

export { useOverlayState };

export interface AppModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  size?: "sm" | "md" | "lg" | "cover" | "full";
  isDismissable?: boolean;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

/**
 * Accessible HeroUI v3 Modal wrapper using compound slots (`Modal.Backdrop`,
 * `Modal.Container`, `Modal.Dialog`, `Modal.Header`, `Modal.Body`, `Modal.Footer`).
 * Enforces focus trap, Esc dismissal, and focus restoration.
 */
export function AppModal({
  isOpen,
  onOpenChange,
  title,
  subtitle,
  size = "md",
  isDismissable = true,
  children,
  footer,
  className,
}: AppModalProps) {
  return (
    <Modal.Backdrop
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      isDismissable={isDismissable}
      variant="opaque"
    >
      <Modal.Container size={size} placement="center" scroll="inside">
        <Modal.Dialog
          className={cn(
            "rb-overlay bg-[var(--surface-overlay)] text-[var(--ink-primary)] opacity-100",
            "border border-[var(--border-strong)] rounded-[var(--radius-card)]",
            className
          )}
        >
          <Modal.CloseTrigger aria-label="Close dialog" />
          <Modal.Header className="flex flex-col gap-1 border-b border-[var(--border-default)] pb-3">
            <Modal.Heading className="font-heading text-xl font-semibold text-[var(--ink-primary)]">
              {title}
            </Modal.Heading>
            {subtitle ? (
              <p className="text-sm text-[var(--ink-secondary)]">{subtitle}</p>
            ) : null}
          </Modal.Header>
          <Modal.Body className="py-4 text-[var(--ink-primary)]">{children}</Modal.Body>
          {footer ? (
            <Modal.Footer className="border-t border-[var(--border-default)] pt-3">
              {footer}
            </Modal.Footer>
          ) : null}
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
