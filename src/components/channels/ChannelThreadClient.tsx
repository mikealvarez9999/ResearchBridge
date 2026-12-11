"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  FolderKanban,
  Link2,
  Lock,
  MessageSquare,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  RefreshCw,
  Save,
  Send,
  Trash2,
} from "lucide-react";
import { EmptyStateCard } from "@/components/patterns/EmptyStateCard";
import { AppButton } from "@/components/ui/AppButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { notifyToast } from "@/components/ui/ToastRegion";
import {
  formatLinkCategoryLabel,
  getOriginBadgeProps,
} from "@/lib/channels/origin";
import { DEMO_ROLE_USER_IDS } from "@/lib/data/seed-fixtures";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { mapUserError } from "@/lib/errors/user-messages";
import {
  formatPostingTypeLabel,
  formatProjectStageLabel,
  formatTimestamp,
} from "@/lib/format";
import type { ChannelLink, ChannelMessage } from "@/lib/types/domain";
import { cn } from "@/lib/utils";
import { validateSafeHttpsUrl } from "@/lib/validators/url";

export interface ChannelThreadClientProps {
  projectId: string;
}

const LINK_CATEGORIES: Array<{ id: ChannelLink["category"]; label: string }> = [
  { id: "document", label: "Document" },
  { id: "code", label: "Code" },
  { id: "dataset", label: "Dataset" },
  { id: "design", label: "Design" },
  { id: "other", label: "Other" },
];

export function ChannelThreadClient({ projectId }: ChannelThreadClientProps) {
  const { snapshot, repository } = useDemoStore();
  const activeRole = snapshot.activeRole;
  const userId = DEMO_ROLE_USER_IDS[activeRole];
  const activeUser = snapshot.users.find((u) => u.id === userId);

  const channel = useMemo(
    () => snapshot.channels.find((c) => c.id === projectId) ?? null,
    [projectId, snapshot.channels]
  );

  const isMember = Boolean(
    channel && (channel.studentId === userId || channel.facultyId === userId)
  );

  const backHref =
    activeRole === "faculty"
      ? "/faculty/channels"
      : activeRole === "student"
        ? "/student/channels"
        : "/staff";

  const [panelOpen, setPanelOpen] = useState(true);
  const [draftBody, setDraftBody] = useState("");
  const [composerError, setComposerError] = useState<string | null>(null);
  const [optimisticMessages, setOptimisticMessages] = useState<
    ChannelMessage[]
  >([]);
  const [sending, setSending] = useState(false);

  // Pinned link form state
  const [addLinkOpen, setAddLinkOpen] = useState(false);
  const [linkLabel, setLinkLabel] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkCategory, setLinkCategory] =
    useState<ChannelLink["category"]>("document");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [savingLink, setSavingLink] = useState(false);

  // Scratchpad state keyed by channel updates
  const persistedScratchpad = channel
    ? (channel.scratchpad ?? channel.pinnedDecisions.join("\n"))
    : "";
  const [scratchpadDraft, setScratchpadDraft] = useState<string | null>(null);
  const [savingScratchpad, setSavingScratchpad] = useState(false);
  const scratchpadValue = scratchpadDraft ?? persistedScratchpad;

  const sortedMessages = useMemo(() => {
    if (!channel) return [];
    const combined = [...channel.messages, ...optimisticMessages];
    return combined.sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
  }, [channel, optimisticMessages]);

  if (!channel) {
    return (
      <div className="space-y-4">
        <Link
          href={backHref}
          className="inline-flex min-h-[44px] md:min-h-[36px] items-center gap-1.5 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Back to channels</span>
        </Link>
        <EmptyStateCard
          icon={<MessageSquare className="size-5" strokeWidth={1.75} />}
          title="Channel not found"
          description="This research channel could not be found in your current workspace. Return to your channels list to open an active project thread."
          actionLabel="View my channels"
          actionHref={backHref}
        />
      </div>
    );
  }

  if (!isMember) {
    return (
      <div className="space-y-4">
        <Link
          href={backHref}
          className="inline-flex min-h-[44px] md:min-h-[36px] items-center gap-1.5 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Back to portal</span>
        </Link>
        <EmptyStateCard
          icon={<Lock className="size-5" strokeWidth={1.75} />}
          title="Access restricted to project members"
          description="Only the assigned student and faculty supervisor for this research project can open this communication channel."
          actionLabel={
            activeRole === "staff"
              ? "Return to staff home"
              : "View my channels"
          }
          actionHref={backHref}
        />
      </div>
    );
  }

  const originBadge = getOriginBadgeProps(channel.origin);

  async function handleRefresh() {
    if (!channel) return;
    try {
      await repository.markChannelRead(channel.id, userId);
      notifyToast("Channel refreshed", {
        description: "Latest messages and pinned workspace items are up to date.",
      });
    } catch (error) {
      const mapped = mapUserError(error);
      notifyToast(mapped.title, {
        description: mapped.action,
        variant: "danger",
      });
    }
  }

  async function handleSendMessage(event: FormEvent) {
    event.preventDefault();
    if (!channel || sending) return;

    const trimmed = draftBody.trim();
    if (!trimmed) {
      setComposerError("Write a short update or question before sending.");
      return;
    }

    setComposerError(null);
    setSending(true);

    const tempId = `optimistic-${Date.now()}`;
    const optimistic: ChannelMessage = {
      id: tempId,
      channelId: channel.id,
      senderId: userId,
      senderName: activeUser?.name ?? "You",
      senderRole: activeRole,
      body: trimmed,
      createdAt: new Date().toISOString(),
    };

    setOptimisticMessages((prev) => [...prev, optimistic]);
    setDraftBody("");

    try {
      await repository.sendChannelMessage({
        channelId: channel.id,
        senderId: userId,
        body: trimmed,
      });
      setOptimisticMessages((prev) => prev.filter((m) => m.id !== tempId));
    } catch (error) {
      setOptimisticMessages((prev) => prev.filter((m) => m.id !== tempId));
      setDraftBody(trimmed);
      const mapped = mapUserError(error);
      setComposerError(mapped.action);
      notifyToast(mapped.title, {
        description: mapped.action,
        variant: "danger",
      });
    } finally {
      setSending(false);
    }
  }

  function validateLinkOnBlur() {
    if (!linkUrl.trim()) {
      setLinkError(null);
      return;
    }
    const res = validateSafeHttpsUrl(linkUrl);
    setLinkError(res.ok ? null : res.message);
  }

  async function handleAddLink(event: FormEvent) {
    event.preventDefault();
    if (!channel || savingLink) return;

    if (!linkLabel.trim()) {
      setLinkError("Enter a short label for this link.");
      return;
    }
    const urlCheck = validateSafeHttpsUrl(linkUrl);
    if (!urlCheck.ok) {
      setLinkError(urlCheck.message);
      return;
    }

    setLinkError(null);
    setSavingLink(true);
    try {
      await repository.addChannelLink({
        channelId: channel.id,
        actorId: userId,
        label: linkLabel.trim(),
        url: urlCheck.url,
        category: linkCategory,
      });
      setLinkLabel("");
      setLinkUrl("");
      setAddLinkOpen(false);
      notifyToast("External link pinned", {
        description: `${urlCheck.host} added to Pinned External Links.`,
        variant: "success",
      });
    } catch (error) {
      const mapped = mapUserError(error);
      setLinkError(mapped.action);
      notifyToast(mapped.title, {
        description: mapped.action,
        variant: "danger",
      });
    } finally {
      setSavingLink(false);
    }
  }

  async function handleRemoveLink(link: ChannelLink) {
    if (!channel) return;
    try {
      await repository.removeChannelLink(channel.id, link.id, userId);
      notifyToast("Pinned link removed", {
        description: `${link.label} was removed from this channel.`,
      });
    } catch (error) {
      const mapped = mapUserError(error);
      notifyToast(mapped.title, {
        description: mapped.action,
        variant: "danger",
      });
    }
  }

  async function handleSaveScratchpad() {
    if (!channel || savingScratchpad) return;
    setSavingScratchpad(true);
    try {
      await repository.saveChannelScratchpad(
        channel.id,
        userId,
        scratchpadValue
      );
      setScratchpadDraft(null);
      notifyToast("Meeting decisions saved", {
        description: "Quick Meeting Decisions scratchpad updated for both members.",
        variant: "success",
      });
    } catch (error) {
      const mapped = mapUserError(error);
      notifyToast(mapped.title, {
        description: mapped.action,
        variant: "danger",
      });
    } finally {
      setSavingScratchpad(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={backHref}
          className="inline-flex min-h-[44px] md:min-h-[36px] items-center gap-1.5 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Back to channels</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <AppButton
            variant="outline"
            size="sm"
            onPress={handleRefresh}
            leftIcon={<RefreshCw className="size-3.5" strokeWidth={1.75} />}
          >
            Refresh
          </AppButton>
          <AppButton
            variant="outline"
            size="sm"
            aria-expanded={panelOpen}
            onPress={() => setPanelOpen((prev) => !prev)}
            leftIcon={
              panelOpen ? (
                <PanelRightClose className="size-3.5" strokeWidth={1.75} />
              ) : (
                <PanelRightOpen className="size-3.5" strokeWidth={1.75} />
              )
            }
          >
            {panelOpen ? "Hide workspace panel" : "Show workspace panel"}
          </AppButton>
        </div>
      </div>

      {/* Participant & Origin Header */}
      <header className="rb-card space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <h1 className="font-heading text-[length:var(--text-page-title)] font-bold leading-tight tracking-[-0.02em] text-[var(--ink-primary)]">
              {channel.title}
            </h1>
            <p className="text-sm text-[var(--ink-secondary)]">
              Supervisor:{" "}
              <span className="font-semibold text-[var(--ink-primary)]">
                {channel.facultyName}
              </span>{" "}
              · Student:{" "}
              <span className="font-semibold text-[var(--ink-primary)]">
                {channel.studentName}
              </span>{" "}
              <span className="font-mono-id text-xs text-[var(--ink-muted)]">
                ({channel.studentIubId})
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              status={originBadge.status}
              labelOverride={originBadge.label}
              size="md"
            />
            <StatusBadge status={channel.status} size="md" />
            {channel.studentAccountStatus === "invited" ? (
              <StatusBadge status="invited" size="md" />
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[var(--border-default)] pt-3 text-xs text-[var(--ink-secondary)]">
          <span>{formatPostingTypeLabel(channel.type)}</span>
          <span>Stage: {formatProjectStageLabel(channel.stage)}</span>
          <span>Semester: {channel.semester}</span>
          {channel.nextMeetingLabel ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-primary)]">
              <Calendar
                className="size-3.5 text-[var(--accent-primary)]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              {channel.nextMeetingLabel}
            </span>
          ) : null}
        </div>

        {channel.exceptionalReason ? (
          <div className="rounded-[var(--radius-control)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--status-warning-fg)]">
            <span className="font-semibold">Exceptional Enrolment rationale:</span>{" "}
            {channel.exceptionalReason}
          </div>
        ) : null}
      </header>

      {/* Main Thread + Collapsible Side Panel */}
      <div
        className={cn(
          "grid gap-6",
          panelOpen ? "lg:grid-cols-[minmax(0,1fr)_340px]" : "grid-cols-1"
        )}
      >
        {/* Chronological Message Thread */}
        <section
          aria-label="Channel messages"
          className="rb-card flex min-w-0 flex-col justify-between p-5 sm:p-6"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
              <h2 className="font-heading text-lg font-semibold text-[var(--ink-primary)]">
                Discussion thread
              </h2>
              <span
                aria-live="polite"
                className="font-mono-id text-xs text-[var(--ink-muted)]"
              >
                {sortedMessages.length} messages
              </span>
            </div>

            {sortedMessages.length === 0 ? (
              <p className="py-8 text-center text-sm text-[var(--ink-secondary)]">
                No messages yet. Send the first update or meeting agenda below.
              </p>
            ) : (
              <ol className="space-y-3.5" aria-live="polite">
                {sortedMessages.map((msg) => {
                  const isSelf = msg.senderId === userId;
                  const isOptimistic = msg.id.startsWith("optimistic-");
                  return (
                    <li
                      key={msg.id}
                      className={cn(
                        "rounded-[var(--radius-control)] border p-3.5",
                        isSelf
                          ? "border-[var(--border-strong)] bg-[var(--accent-soft)]"
                          : "border-[var(--border-default)] bg-[var(--surface-subtle)]",
                        isOptimistic && "opacity-75"
                      )}
                    >
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-[var(--ink-primary)]">
                            {msg.senderName}
                          </span>
                          <span className="rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-card)] px-2 py-0.5 text-[11px] font-medium capitalize text-[var(--ink-secondary)]">
                            {msg.senderRole}
                          </span>
                        </div>
                        <span className="font-mono-id text-[11px] text-[var(--ink-muted)]">
                          {isOptimistic
                            ? "Sending..."
                            : formatTimestamp(msg.createdAt)}
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink-primary)]">
                        {msg.body}
                      </p>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          {/* Composer */}
          <form
            onSubmit={handleSendMessage}
            className="mt-6 space-y-3 border-t border-[var(--border-default)] pt-4"
          >
            <div>
              <label
                htmlFor="channel-message-input"
                className="mb-1.5 block text-xs font-semibold text-[var(--ink-primary)]"
              >
                New message
              </label>
              <textarea
                id="channel-message-input"
                rows={3}
                value={draftBody}
                onChange={(e) => {
                  setDraftBody(e.target.value);
                  if (composerError) setComposerError(null);
                }}
                placeholder="Share a progress update, dataset question, or meeting agenda..."
                aria-invalid={Boolean(composerError)}
                aria-describedby={
                  composerError ? "channel-message-error" : undefined
                }
                className="w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-card)] p-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
              {composerError ? (
                <p
                  id="channel-message-error"
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-[var(--status-danger-fg)]"
                >
                  {composerError}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[var(--ink-muted)]">
                Visible only to {channel.facultyName} and {channel.studentName}.
              </span>
              <AppButton
                type="submit"
                variant="primary"
                isDisabled={sending}
                leftIcon={<Send className="size-4" strokeWidth={1.75} />}
              >
                {sending ? "Sending..." : "Send message"}
              </AppButton>
            </div>
          </form>
        </section>

        {/* Collapsible Side Panel */}
        {panelOpen ? (
          <aside
            aria-label="Channel workspace panel"
            className="min-w-0 space-y-5"
          >
            {/* Pinned External Links */}
            <section className="rb-card space-y-4 p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-base font-semibold text-[var(--ink-primary)]">
                  Pinned External Links
                </h2>
                <AppButton
                  variant="outline"
                  size="sm"
                  aria-expanded={addLinkOpen}
                  onPress={() => {
                    setAddLinkOpen((prev) => !prev);
                    setLinkError(null);
                  }}
                  leftIcon={<Plus className="size-3.5" strokeWidth={1.75} />}
                >
                  {addLinkOpen ? "Cancel" : "Add link"}
                </AppButton>
              </div>

              {addLinkOpen ? (
                <form
                  onSubmit={handleAddLink}
                  className="space-y-3 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-3.5"
                >
                  <div>
                    <label
                      htmlFor="pin-link-label"
                      className="mb-1 block text-xs font-medium text-[var(--ink-primary)]"
                    >
                      Label
                    </label>
                    <input
                      id="pin-link-label"
                      type="text"
                      value={linkLabel}
                      onChange={(e) => setLinkLabel(e.target.value)}
                      placeholder="e.g., Overleaf Draft"
                      className="min-h-[44px] md:min-h-[38px] w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-card)] px-3 text-xs text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="pin-link-url"
                      className="mb-1 block text-xs font-medium text-[var(--ink-primary)]"
                    >
                      HTTPS URL
                    </label>
                    <input
                      id="pin-link-url"
                      type="url"
                      value={linkUrl}
                      onChange={(e) => {
                        setLinkUrl(e.target.value);
                        if (linkError) setLinkError(null);
                      }}
                      onBlur={validateLinkOnBlur}
                      placeholder="https://github.com/..."
                      aria-invalid={Boolean(linkError)}
                      aria-describedby={
                        linkError ? "pin-link-error" : undefined
                      }
                      className="min-h-[44px] md:min-h-[38px] w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-card)] px-3 text-xs text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="pin-link-category"
                      className="mb-1 block text-xs font-medium text-[var(--ink-primary)]"
                    >
                      Category
                    </label>
                    <select
                      id="pin-link-category"
                      value={linkCategory}
                      onChange={(e) =>
                        setLinkCategory(
                          e.target.value as ChannelLink["category"]
                        )
                      }
                      className="min-h-[44px] md:min-h-[38px] w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-card)] px-3 text-xs text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    >
                      {LINK_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {linkError ? (
                    <p
                      id="pin-link-error"
                      role="alert"
                      className="text-xs font-medium text-[var(--status-danger-fg)]"
                    >
                      {linkError}
                    </p>
                  ) : null}

                  <AppButton
                    type="submit"
                    variant="primary"
                    size="sm"
                    isDisabled={savingLink}
                    className="w-full justify-center"
                  >
                    {savingLink ? "Pinning..." : "Pin external link"}
                  </AppButton>
                </form>
              ) : null}

              {channel.links.length === 0 ? (
                <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                  No external links pinned yet. Add an HTTPS link to your repo, dataset, or paper draft.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {channel.links.map((link) => (
                    <li
                      key={link.id}
                      className="flex items-start justify-between gap-2 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex max-w-full items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:underline"
                        >
                          <Link2
                            className="size-3.5 shrink-0"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span className="truncate">{link.label}</span>
                          <ExternalLink
                            className="size-3 shrink-0"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </a>
                        <p className="font-mono-id truncate text-[11px] text-[var(--ink-muted)]">
                          {formatLinkCategoryLabel(link.category)} ·{" "}
                          {link.hostDomain} · {link.addedByName}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleRemoveLink(link)}
                        aria-label={`Remove ${link.label}`}
                        className="inline-flex min-h-[44px] min-w-[44px] md:min-h-[32px] md:min-w-[32px] shrink-0 items-center justify-center rounded-[var(--radius-control)] text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-card)] hover:text-[var(--status-danger-fg)]"
                      >
                        <Trash2
                          className="size-3.5"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Quick Meeting Decisions Scratchpad */}
            <section className="rb-card space-y-3 p-5">
              <div className="space-y-1">
                <h2 className="font-heading text-base font-semibold text-[var(--ink-primary)]">
                  Quick Meeting Decisions
                </h2>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Shared scratchpad (one decision per line) synced for both participants.
                </p>
              </div>

              <label htmlFor="channel-scratchpad" className="sr-only">
                Quick Meeting Decisions scratchpad
              </label>
              <textarea
                id="channel-scratchpad"
                rows={4}
                value={scratchpadValue}
                onChange={(e) => setScratchpadDraft(e.target.value)}
                placeholder="Write key decisions or action items from your latest check-in..."
                className="w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-card)] p-3 text-xs leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />

              <AppButton
                variant="secondary"
                size="sm"
                isDisabled={savingScratchpad || scratchpadDraft === null}
                onPress={handleSaveScratchpad}
                leftIcon={<Save className="size-3.5" strokeWidth={1.75} />}
                className="w-full justify-center"
              >
                {savingScratchpad ? "Saving..." : "Save decisions"}
              </AppButton>
            </section>

            {/* v2 Workspace Expansion Placeholder */}
            <section
              aria-label="Planned Workspace v2 expansion"
              className="rounded-[var(--radius-card)] border border-dashed border-[var(--border-strong)] bg-[var(--surface-subtle)] p-5 space-y-2"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink-primary)]">
                <FolderKanban
                  className="size-4 text-[var(--accent-primary)]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>Workspace v2 expansion (planned)</span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                Milestones, Tasks, Meeting notes, and Files will expand into this panel in a future v2 release. Use Pinned External Links and Quick Meeting Decisions above for now.
              </p>
            </section>
          </aside>
        ) : null}
      </div>
    </div>
  );
}
