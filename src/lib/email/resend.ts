import { Resend } from "resend";
import { tryGetDb, type AppDatabase } from "@/db";
import { demoEmails } from "@/db/schema";
import { validateEnv } from "@/lib/env";

export interface TransactionalEmailInput {
  toEmail: string;
  toName: string;
  subject: string;
  paragraphs: string[];
  deepLinkUrl: string;
  triggeredByEvent: string;
  demoSessionId: string | null;
}

export interface BuiltEmailContent {
  htmlBody: string;
  textBody: string;
  absoluteDeepLink: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function resolveDeepLink(deepLinkUrl: string, baseUrl: string): string {
  if (/^https?:\/\//i.test(deepLinkUrl)) return deepLinkUrl;
  const normalizedBase = baseUrl.replace(/\/+$/, "");
  const normalizedPath = deepLinkUrl.startsWith("/") ? deepLinkUrl : `/${deepLinkUrl}`;
  return `${normalizedBase}${normalizedPath}`;
}

export function buildTransactionalEmailContent(input: {
  toName: string;
  subject: string;
  paragraphs: string[];
  deepLinkUrl: string;
  baseUrl?: string;
}): BuiltEmailContent {
  const baseUrl = input.baseUrl ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const absoluteDeepLink = resolveDeepLink(input.deepLinkUrl, baseUrl);

  const htmlParagraphs = input.paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 12px 0;color:#1F2433;font-size:15px;line-height:1.6;">${escapeHtml(
          p
        )}</p>`
    )
    .join("");

  const htmlBody = [
    `<div style="font-family:Manrope,system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#FFFFFF;border:1px solid #E2E6F0;border-radius:12px;">`,
    `<p style="margin:0 0 16px 0;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#2F3391;">ResearchBridge | IUB CSE</p>`,
    `<h1 style="margin:0 0 16px 0;font-size:20px;line-height:1.3;color:#141824;">${escapeHtml(
      input.subject
    )}</h1>`,
    htmlParagraphs,
    `<p style="margin:20px 0 0 0;"><a href="${escapeHtml(
      absoluteDeepLink
    )}" style="display:inline-block;padding:10px 18px;border-radius:8px;background:#2F3391;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">Open in ResearchBridge</a></p>`,
    `<p style="margin:20px 0 0 0;font-size:12px;color:#5A6275;">Direct link: ${escapeHtml(
      absoluteDeepLink
    )}</p>`,
    `</div>`,
  ].join("");

  const textBody = [
    "ResearchBridge | IUB CSE",
    input.subject,
    "",
    ...input.paragraphs,
    "",
    `Open in ResearchBridge: ${absoluteDeepLink}`,
  ].join("\n");

  return { htmlBody, textBody, absoluteDeepLink };
}

export interface DemoEmailRecord {
  id: string;
  demoSessionId: string;
  toEmail: string;
  toName: string;
  subject: string;
  paragraphs: string[];
  htmlBody: string;
  textBody: string;
  deepLinkUrl: string;
  triggeredByEvent: string;
  isRead: boolean;
  createdAt: Date;
}

export async function sendTransactionalEmail(
  input: TransactionalEmailInput,
  options?: {
    db?: AppDatabase;
    writeDemoEmail?: (record: DemoEmailRecord) => Promise<void>;
  }
): Promise<{ deliveredVia: "demo_mail" | "resend" | "skipped"; id?: string }> {
  const env = validateEnv(process.env);
  const built = buildTransactionalEmailContent({
    toName: input.toName,
    subject: input.subject,
    paragraphs: input.paragraphs,
    deepLinkUrl: input.deepLinkUrl,
    baseUrl: env.appUrl,
  });

  // Hard block Resend whenever DEMO_MODE=true or a demoSessionId is active.
  if (env.demoMode || input.demoSessionId !== null) {
    const demoId = `mail-${crypto.randomUUID().slice(0, 10)}`;
    const record: DemoEmailRecord = {
      id: demoId,
      demoSessionId: input.demoSessionId ?? "browser-local-demo",
      toEmail: input.toEmail,
      toName: input.toName,
      subject: input.subject,
      paragraphs: input.paragraphs,
      htmlBody: built.htmlBody,
      textBody: built.textBody,
      deepLinkUrl: input.deepLinkUrl,
      triggeredByEvent: input.triggeredByEvent,
      isRead: false,
      createdAt: new Date(),
    };

    if (options?.writeDemoEmail) {
      await options.writeDemoEmail(record);
    } else {
      const db = options?.db ?? tryGetDb();
      if (db && input.demoSessionId) {
        await db.insert(demoEmails).values(record);
      }
    }

    return { deliveredVia: "demo_mail", id: demoId };
  }

  if (!env.hasResendApiKey) {
    return { deliveredVia: "skipped" };
  }

  const resend = new Resend(env.resendApiKey);
  const result = await resend.emails.send({
    from: env.emailFrom,
    to: input.toEmail,
    subject: input.subject,
    html: built.htmlBody,
    text: built.textBody,
  });

  if (result.error) {
    throw new Error(`RESEND_DELIVERY_FAILED: ${result.error.message}`);
  }

  return { deliveredVia: "resend", id: result.data?.id };
}
