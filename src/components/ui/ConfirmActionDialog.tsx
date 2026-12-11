"use client";

import { useState } from "react";
import { Label, TextArea, Description, FieldError } from "@heroui/react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { mapUserError, type UserErrorMessage } from "@/lib/errors/user-messages";
import { AppButton } from "./AppButton";
import { AppModal } from "./AppModal";

export interface ConfirmActionDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  consequence: string;
  confirmLabel: string;
  cancelLabel?: string;
  intent: "primary" | "danger" | "warning";
  requireReason?: boolean;
  /** Shows an optional note field (not validated) and passes it to onConfirm. */
  reasonOptional?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  onConfirm: (reason?: string) => void | Promise<void>;
}

/**
 * Nielsen H-5 & Norman slip-prevention confirmation modal.
 * Enforces plain-English consequence summary, optional required rationale
 * (e.g. Exceptional Enrolment or Decline feedback), inline async error recovery,
 * and 16px+ (`gap-4`) button separation.
 */
export function ConfirmActionDialog({
  isOpen,
  onOpenChange,
  title,
  consequence,
  confirmLabel,
  cancelLabel = "Cancel",
  intent,
  requireReason = false,
  reasonOptional = false,
  reasonLabel = "Reason or note for the record",
  reasonPlaceholder = "Write a brief, clear explanation...",
  onConfirm,
}: ConfirmActionDialogProps) {
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<UserErrorMessage | null>(null);

  const trimmedReason = reason.trim();
  const reasonInvalid = requireReason && trimmedReason.length < 5;

  async function handleConfirm() {
    setTouched(true);
    setSubmitError(null);
    if (reasonInvalid) return;
    setIsSubmitting(true);
    try {
      await onConfirm(
        requireReason || (reasonOptional && trimmedReason)
          ? trimmedReason
          : undefined
      );
      setReason("");
      setTouched(false);
      setSubmitError(null);
      onOpenChange(false);
    } catch (error) {
      setSubmitError(mapUserError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleOpenChange(open: boolean) {
    if (!open && !isSubmitting) {
      setReason("");
      setTouched(false);
      setSubmitError(null);
    }
    onOpenChange(open);
  }

  return (
    <AppModal
      isOpen={isOpen}
      onOpenChange={handleOpenChange}
      title={title}
      size="sm"
      isDismissable={!isSubmitting}
      footer={
        <div className="flex w-full flex-wrap items-center justify-end gap-4">
          <AppButton
            variant="outline"
            onPress={() => handleOpenChange(false)}
            isDisabled={isSubmitting}
          >
            {cancelLabel}
          </AppButton>
          <AppButton
            variant={intent === "danger" ? "danger" : "primary"}
            isLoading={isSubmitting}
            loadingLabel="Saving..."
            onPress={handleConfirm}
            leftIcon={
              intent === "danger" || intent === "warning" ? (
                <AlertTriangle className="size-4" strokeWidth={1.75} />
              ) : (
                <CheckCircle2 className="size-4" strokeWidth={1.75} />
              )
            }
          >
            {confirmLabel}
          </AppButton>
        </div>
      }
    >
      <div className="space-y-4">
        <div
          className={
            intent === "danger"
              ? "rounded-[var(--radius-control)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-fg)]"
              : intent === "warning"
                ? "rounded-[var(--radius-control)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3 text-sm text-[var(--status-warning-fg)]"
                : "rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-3 text-sm text-[var(--ink-secondary)]"
          }
        >
          {consequence}
        </div>

        {submitError ? (
          <div
            role="alert"
            className="rounded-[var(--radius-control)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-fg)]"
          >
            <p className="font-semibold">{submitError.title}</p>
            <p className="mt-0.5 text-xs">{submitError.action}</p>
          </div>
        ) : null}

        {requireReason || reasonOptional ? (
          <div className="flex flex-col gap-1.5">
            <Label isRequired={requireReason} isInvalid={touched && reasonInvalid}>
              {reasonLabel}
            </Label>
            <TextArea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              onBlur={() => setTouched(true)}
              placeholder={reasonPlaceholder}
              rows={3}
              aria-invalid={touched && reasonInvalid}
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] p-2.5 text-sm text-[var(--ink-primary)]"
            />
            {touched && reasonInvalid ? (
              <FieldError className="text-xs text-[var(--status-danger-fg)]">
                Enter at least 5 characters so the decision record is clear.
              </FieldError>
            ) : (
              <Description className="text-xs text-[var(--ink-muted)]">
                This note is recorded in the decision history for transparency.
              </Description>
            )}
          </div>
        ) : null}
      </div>
    </AppModal>
  );
}
