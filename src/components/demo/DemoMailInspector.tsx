"use client";

import { useEffect, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ExternalLink,
  Mail,
  MailOpen,
  ShieldCheck,
} from "lucide-react";
import { AppButton } from "@/components/ui/AppButton";
import { AppModal } from "@/components/ui/AppModal";
import { formatEmailEventLabel, formatTimestamp } from "@/lib/format";
import type { DemoEmail } from "@/lib/types/domain";
import { cn } from "@/lib/utils";

export interface DemoMailInspectorProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  emails: DemoEmail[];
  onSelectEmail?: (emailId: string) => void;
}

/**
 * In-app Demo Mail Inspector (Architecture Spec Section 3 & 5.4).
 * - ArrowUp/ArrowDown keyboard listbox support
 * - Marks initially opened message as read
 * - Mobile (<md) list-or-detail drill-in preventing nested scroll traps
 * - Renders structured paragraphs without splitting honorifics like "Dr."
 */
export function DemoMailInspector({
  isOpen,
  onOpenChange,
  emails,
  onSelectEmail,
}: DemoMailInspectorProps) {
  const [selectedId, setSelectedId] = useState<string | null>(
    emails[0]?.id ?? null
  );
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"formatted" | "plain">("formatted");

  const activeEmail =
    emails.find((m) => m.id === selectedId) ?? emails[0] ?? null;

  useEffect(() => {
    if (isOpen && activeEmail && !activeEmail.isRead && onSelectEmail) {
      onSelectEmail(activeEmail.id);
    }
  }, [activeEmail, isOpen, onSelectEmail]);

  function handleSelect(email: DemoEmail) {
    setSelectedId(email.id);
    setMobileDetailOpen(true);
    if (!email.isRead && onSelectEmail) {
      onSelectEmail(email.id);
    }
  }

  function handleListboxKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (emails.length === 0) return;
    const currentIndex = Math.max(
      0,
      emails.findIndex((m) => m.id === activeEmail?.id)
    );
    if (event.key === "ArrowDown") {
      event.preventDefault();
      const next = emails[(currentIndex + 1) % emails.length];
      if (next) handleSelect(next);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const prev = emails[(currentIndex - 1 + emails.length) % emails.length];
      if (prev) handleSelect(prev);
    }
  }

  return (
    <AppModal
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) setMobileDetailOpen(false);
        onOpenChange(open);
      }}
      title="Demo Mail Inspector"
      subtitle="Outbound emails are intercepted locally in Demo Mode and never sent to external inboxes."
      size="lg"
      className="rb-modal-wide w-full"
      footer={
        <div className="flex w-full justify-end">
          <AppButton variant="outline" onPress={() => onOpenChange(false)}>
            Close inspector
          </AppButton>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-control)] border border-[var(--status-info-border)] bg-[var(--status-info-bg)] px-3.5 py-2.5 text-xs text-[var(--status-info-fg)]">
          <span className="inline-flex items-center gap-2 font-medium">
            <ShieldCheck className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            Live Resend delivery is disabled while Demo Mode is active.
          </span>
          <span className="font-mono-id">
            {emails.length} {emails.length === 1 ? "message" : "messages"}
          </span>
        </div>

        {emails.length === 0 ? (
          <div className="rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-6 text-center text-sm text-[var(--ink-secondary)]">
            No intercepted demo emails yet. Actions like Staff reminders, proxy postings, or meeting offers will appear here.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-[260px_1fr]">
            {/* Inbox list (hidden on mobile when viewing message detail) */}
            <div
              role="listbox"
              aria-label="Intercepted demo emails"
              tabIndex={0}
              onKeyDown={handleListboxKeyDown}
              className={cn(
                "space-y-1.5 md:max-h-[380px] md:overflow-y-auto md:pr-1",
                mobileDetailOpen && "hidden md:block"
              )}
            >
              {emails.map((email) => {
                const selected = activeEmail?.id === email.id;
                return (
                  <button
                    key={email.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => handleSelect(email)}
                    className={cn(
                      "flex min-h-[44px] w-full flex-col gap-1 rounded-[var(--radius-control)] border p-3 text-left transition-colors duration-150",
                      selected
                        ? "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]"
                        : "border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                        {email.isRead ? (
                          <MailOpen className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        ) : (
                          <Mail className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        )}
                        <span className="truncate">{email.toName}</span>
                      </span>
                      <span className="font-mono-id shrink-0 text-xs text-[var(--ink-muted)]">
                        {formatTimestamp(email.createdAt)}
                      </span>
                    </div>
                    <p className="line-clamp-2 text-xs font-medium leading-snug">
                      {email.subject}
                    </p>
                    <span className="font-mono-id truncate text-xs text-[var(--ink-muted)]">
                      {email.toEmail}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Email preview pane */}
            {activeEmail ? (
              <div
                className={cn(
                  "min-w-0 flex flex-col justify-between gap-4 rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--surface-card)] p-4",
                  !mobileDetailOpen && "hidden md:flex"
                )}
              >
                <div className="min-w-0 space-y-3">
                  <button
                    type="button"
                    onClick={() => setMobileDetailOpen(false)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)] md:hidden"
                  >
                    <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    <span>Back to inbox</span>
                  </button>

                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-default)] pb-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="text-base font-semibold text-[var(--ink-primary)]">
                        {activeEmail.subject}
                      </h3>
                      <p className="break-words text-xs text-[var(--ink-secondary)]">
                        To:{" "}
                        <span className="font-medium text-[var(--ink-primary)]">
                          {activeEmail.toName}
                        </span>{" "}
                        <span className="font-mono-id break-all text-[var(--ink-muted)]">
                          ({activeEmail.toEmail})
                        </span>
                      </p>
                      <p className="text-xs text-[var(--ink-muted)]">
                        Trigger: {formatEmailEventLabel(activeEmail.triggeredByEvent)}
                      </p>
                    </div>

                    <div
                      role="group"
                      aria-label="Message body format"
                      className="inline-flex shrink-0 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-0.5"
                    >
                      <button
                        type="button"
                        onClick={() => setViewMode("formatted")}
                        aria-pressed={viewMode === "formatted"}
                        className={cn(
                          "min-h-[44px] md:min-h-[34px] whitespace-nowrap rounded-[var(--radius-control)] px-3 text-xs font-medium transition-colors",
                          viewMode === "formatted"
                            ? "bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]"
                            : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                        )}
                      >
                        Formatted
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode("plain")}
                        aria-pressed={viewMode === "plain"}
                        className={cn(
                          "min-h-[44px] md:min-h-[34px] whitespace-nowrap rounded-[var(--radius-control)] px-3 text-xs font-medium transition-colors",
                          viewMode === "plain"
                            ? "bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]"
                            : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                        )}
                      >
                        Plain text
                      </button>
                    </div>
                  </div>

                  {viewMode === "formatted" ? (
                    <div className="space-y-2.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
                      {activeEmail.paragraphs.map((paragraph, idx) => (
                        <p key={idx}>{paragraph}</p>
                      ))}
                    </div>
                  ) : (
                    <pre className="whitespace-pre-wrap rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-3 font-mono-id text-xs leading-relaxed text-[var(--ink-secondary)]">
                      {activeEmail.textBody}
                    </pre>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-default)] pt-3">
                  <span className="font-mono-id text-xs text-[var(--ink-muted)]">
                    Destination: {activeEmail.deepLinkUrl}
                  </span>
                  <Link
                    href={activeEmail.deepLinkUrl}
                    onClick={() => onOpenChange(false)}
                    className="inline-flex min-h-[44px] md:min-h-[38px] items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-3.5 text-xs font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)]"
                  >
                    <span>Open destination</span>
                    <ExternalLink className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </AppModal>
  );
}
