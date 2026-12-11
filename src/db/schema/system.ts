import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { users } from "@/db/schema/users";

export const demoSessions = pgTable("demo_sessions", {
  id: text("id").primaryKey(),
  activeRole: text("active_role", {
    enum: ["student", "faculty", "staff"],
  })
    .notNull()
    .default("student"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastActiveAt: timestamp("last_active_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const demoEmails = pgTable(
  "demo_emails",
  {
    id: text("id").primaryKey(),
    demoSessionId: text("demo_session_id")
      .notNull()
      .references(() => demoSessions.id, { onDelete: "cascade" }),
    toEmail: text("to_email").notNull(),
    toName: text("to_name").notNull(),
    subject: text("subject").notNull(),
    paragraphs: jsonb("paragraphs").$type<string[]>().notNull().default([]),
    htmlBody: text("html_body").notNull(),
    textBody: text("text_body").notNull(),
    deepLinkUrl: text("deep_link_url").notNull(),
    triggeredByEvent: text("triggered_by_event").notNull(),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("demo_emails_session_idx").on(table.demoSessionId)]
);

export const notifications = pgTable(
  "notifications",
  {
    id: text("id").primaryKey(),
    demoSessionId: text("demo_session_id"),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    category: text("category", {
      enum: ["applications", "proposals", "channels", "postings"],
    }).notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    actionUrl: text("action_url").notNull(),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("notifications_user_read_idx").on(table.userId, table.isRead),
    index("notifications_demo_session_idx").on(table.demoSessionId),
  ]
);

export const auditEvents = pgTable(
  "audit_events",
  {
    id: text("id").primaryKey(),
    demoSessionId: text("demo_session_id"),
    actorId: text("actor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    action: text("action").notNull(),
    summary: text("summary").notNull(),
    targetType: text("target_type", {
      enum: ["posting", "application", "proposal", "channel"],
    }).notNull(),
    targetId: text("target_id").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("audit_events_demo_session_idx").on(table.demoSessionId)]
);
