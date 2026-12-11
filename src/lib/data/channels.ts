import type {
  AddChannelLinkInput,
  SendChannelMessageInput,
} from "@/lib/data/repository";
import {
  forbidden,
  notFound,
  pushNotification,
  ReviewRuleError,
} from "@/lib/data/review-helpers";
import type {
  ChannelLink,
  ChannelMessage,
  DemoSessionSnapshot,
  ResearchChannel,
  UserProfile,
} from "@/lib/types/domain";
import { validateSafeHttpsUrl } from "@/lib/validators/url";

function channelUid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function cloneChannel(channel: ResearchChannel): ResearchChannel {
  return {
    ...channel,
    pinnedDecisions: [...channel.pinnedDecisions],
    unreadByUserId: channel.unreadByUserId
      ? { ...channel.unreadByUserId }
      : undefined,
    links: channel.links.map((l) => ({ ...l })),
    messages: [...channel.messages]
      .sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      )
      .map((m) => ({ ...m })),
  };
}

export function isChannelMember(
  channel: ResearchChannel,
  actorId: string
): boolean {
  return channel.studentId === actorId || channel.facultyId === actorId;
}

export function requireChannelMember(
  snapshot: DemoSessionSnapshot,
  channelId: string,
  actorId: string
): { channel: ResearchChannel; actor: UserProfile } {
  const channel = snapshot.channels.find((c) => c.id === channelId);
  if (!channel) {
    throw notFound();
  }
  if (!isChannelMember(channel, actorId)) {
    throw forbidden();
  }
  const actor = snapshot.users.find((u) => u.id === actorId);
  if (!actor) {
    throw forbidden();
  }
  return { channel, actor };
}

export function sendChannelMessageDraft(
  draft: DemoSessionSnapshot,
  input: SendChannelMessageInput,
  nowIso: string
): ChannelMessage {
  const { channel, actor } = requireChannelMember(
    draft,
    input.channelId,
    input.senderId
  );

  const trimmed = input.body.trim();
  if (!trimmed) {
    throw new ReviewRuleError({
      title: "Message cannot be empty",
      action: "Write a short update or question before sending.",
      field: "body",
    });
  }
  if (trimmed.length > 2000) {
    throw new ReviewRuleError({
      title: "Message is too long",
      action: "Keep each message under 2,000 characters.",
      field: "body",
    });
  }

  const message: ChannelMessage = {
    id: channelUid("msg"),
    channelId: channel.id,
    senderId: actor.id,
    senderName: actor.name,
    senderRole: actor.role,
    body: trimmed,
    createdAt: nowIso,
  };

  const recipientId =
    actor.id === channel.facultyId ? channel.studentId : channel.facultyId;

  const prevUnreadMap = channel.unreadByUserId ?? {};
  const nextRecipientUnread = (prevUnreadMap[recipientId] ?? 0) + 1;
  channel.unreadByUserId = {
    ...prevUnreadMap,
    [actor.id]: 0,
    [recipientId]: nextRecipientUnread,
  };
  channel.messages.push(message);
  channel.updatedAt = nowIso;
  channel.unreadCount = nextRecipientUnread;

  pushNotification(
    draft,
    recipientId,
    "channels",
    `New message in ${channel.title}`,
    `${actor.name}: ${trimmed.slice(0, 120)}`,
    `/channels/${channel.id}`,
    nowIso
  );

  return { ...message };
}

export function addChannelLinkDraft(
  draft: DemoSessionSnapshot,
  input: AddChannelLinkInput,
  nowIso: string
): ChannelLink {
  const { channel, actor } = requireChannelMember(
    draft,
    input.channelId,
    input.actorId
  );

  const label = input.label.trim();
  if (!label) {
    throw new ReviewRuleError({
      title: "Link label is required",
      action: "Add a short label such as Dataset Folder or Overleaf Draft.",
      field: "label",
    });
  }

  const urlCheck = validateSafeHttpsUrl(input.url);
  if (!urlCheck.ok) {
    throw new ReviewRuleError({
      title: "Check this web link",
      action: urlCheck.message,
      field: "url",
    });
  }

  const link: ChannelLink = {
    id: channelUid("link"),
    label,
    url: urlCheck.url,
    hostDomain: urlCheck.host,
    category: input.category,
    addedByName: actor.name,
    createdAt: nowIso,
  };

  channel.links.unshift(link);
  channel.updatedAt = nowIso;
  return { ...link };
}

export function removeChannelLinkDraft(
  draft: DemoSessionSnapshot,
  channelId: string,
  linkId: string,
  actorId: string,
  nowIso: string
): void {
  const { channel } = requireChannelMember(draft, channelId, actorId);
  const next = channel.links.filter((l) => l.id !== linkId);
  if (next.length === channel.links.length) {
    throw notFound();
  }
  channel.links = next;
  channel.updatedAt = nowIso;
}

export function saveChannelScratchpadDraft(
  draft: DemoSessionSnapshot,
  channelId: string,
  actorId: string,
  scratchpad: string,
  nowIso: string
): ResearchChannel {
  const { channel } = requireChannelMember(draft, channelId, actorId);
  channel.scratchpad = scratchpad;
  channel.pinnedDecisions = scratchpad
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  channel.updatedAt = nowIso;
  return cloneChannel(channel);
}

export function markChannelReadDraft(
  draft: DemoSessionSnapshot,
  channelId: string,
  actorId: string
): void {
  const { channel } = requireChannelMember(draft, channelId, actorId);
  const prevUnreadMap = channel.unreadByUserId ?? {};
  channel.unreadByUserId = {
    ...prevUnreadMap,
    [actorId]: 0,
  };
  const remainingUnread = Object.values(channel.unreadByUserId).reduce(
    (max, count) => Math.max(max, count),
    0
  );
  channel.unreadCount = remainingUnread;
}
