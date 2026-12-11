import type { AppDatabase } from "@/db";
import { demoEmails, notifications } from "@/db/schema";
import {
  sendTransactionalEmail,
  type DemoEmailRecord,
} from "@/lib/email/resend";
import type { NotificationCategory } from "@/lib/types/domain";

export interface DispatchNotificationInput {
  demoSessionId: string | null;
  userId: string;
  category: NotificationCategory;
  title: string;
  body: string;
  actionUrl: string;
  email?: {
    toEmail: string;
    toName: string;
    subject: string;
    paragraphs: string[];
    triggeredByEvent: string;
    enabled?: boolean;
  };
}

export async function dispatchNotificationAndEmail(
  db: AppDatabase,
  input: DispatchNotificationInput
): Promise<{ notificationId: string; emailDeliveredVia: "demo_mail" | "resend" | "skipped" }> {
  const notificationId = `notif-${crypto.randomUUID().slice(0, 10)}`;

  await db.insert(notifications).values({
    id: notificationId,
    demoSessionId: input.demoSessionId,
    userId: input.userId,
    category: input.category,
    title: input.title,
    body: input.body,
    actionUrl: input.actionUrl,
    isRead: false,
    createdAt: new Date(),
  });

  if (!input.email || input.email.enabled === false) {
    return { notificationId, emailDeliveredVia: "skipped" };
  }

  // In Pilot Mode (demoSessionId === null), fire Resend email asynchronously so
  // external HTTP delivery never stalls database transactions or UI mutations.
  if (input.demoSessionId === null) {
    void sendTransactionalEmail(
      {
        toEmail: input.email.toEmail,
        toName: input.email.toName,
        subject: input.email.subject,
        paragraphs: input.email.paragraphs,
        deepLinkUrl: input.actionUrl,
        triggeredByEvent: input.email.triggeredByEvent,
        demoSessionId: null,
      },
      { db }
    ).catch((err) => {
      console.error("[ResearchBridge] Resend background delivery failed:", err);
    });
    return { notificationId, emailDeliveredVia: "resend" };
  }

  const emailResult = await sendTransactionalEmail(
    {
      toEmail: input.email.toEmail,
      toName: input.email.toName,
      subject: input.email.subject,
      paragraphs: input.email.paragraphs,
      deepLinkUrl: input.actionUrl,
      triggeredByEvent: input.email.triggeredByEvent,
      demoSessionId: input.demoSessionId,
    },
    {
      db,
      writeDemoEmail: input.demoSessionId
        ? async (record: DemoEmailRecord) => {
            await db.insert(demoEmails).values(record);
          }
        : undefined,
    }
  );

  return {
    notificationId,
    emailDeliveredVia: emailResult.deliveredVia,
  };
}
