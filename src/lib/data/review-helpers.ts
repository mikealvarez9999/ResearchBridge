import type {
  AppNotification,
  AuditEvent,
  DemoEmail,
  DemoSessionSnapshot,
  UserProfile,
  NotificationCategory,
} from "@/lib/types/domain";
import type { UserErrorMessage } from "@/lib/errors/user-messages";

/** Rule violation carrying polite, ready-to-display copy for mapUserError. */
export class ReviewRuleError extends Error {
  readonly userMessage: UserErrorMessage;

  constructor(userMessage: UserErrorMessage) {
    super(`${userMessage.title}. ${userMessage.action}`);
    this.name = "ReviewRuleError";
    this.userMessage = userMessage;
  }
}

export function forbidden(): Error {
  return new Error("FORBIDDEN");
}

export function notFound(): Error {
  return new Error("NOT_FOUND");
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function pushAudit(
  draft: DemoSessionSnapshot,
  actor: UserProfile,
  event: Pick<AuditEvent, "action" | "summary" | "targetType" | "targetId">,
  nowIso: string
): void {
  draft.auditEvents.unshift({
    id: uid("audit"),
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    createdAt: nowIso,
    ...event,
  });
}

export function pushNotification(
  draft: DemoSessionSnapshot,
  userId: string,
  category: NotificationCategory,
  title: string,
  body: string,
  actionUrl: string,
  nowIso: string
): void {
  const note: AppNotification = {
    id: uid("notif"),
    userId,
    category,
    title,
    body,
    actionUrl,
    isRead: false,
    createdAt: nowIso,
  };
  draft.notifications.unshift(note);
}

export function pushDemoMail(
  draft: DemoSessionSnapshot,
  recipient: { email: string; name: string },
  subject: string,
  paragraphs: string[],
  deepLinkUrl: string,
  triggeredByEvent: string,
  nowIso: string
): void {
  const mail: DemoEmail = {
    id: uid("mail"),
    toEmail: recipient.email,
    toName: recipient.name,
    subject,
    paragraphs: [`Dear ${recipient.name},`, ...paragraphs],
    htmlBody: [`Dear ${recipient.name},`, ...paragraphs]
      .map((p) => `<p>${p}</p>`)
      .join(""),
    textBody: `Dear ${recipient.name},\n\n${paragraphs.join("\n\n")}\n\nOpen ${deepLinkUrl}`,
    deepLinkUrl,
    triggeredByEvent,
    createdAt: nowIso,
    isRead: false,
  };
  draft.demoEmails.unshift(mail);
}
