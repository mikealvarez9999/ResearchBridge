import {
  index,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { postings } from "@/db/schema/postings";
import { proposalSubmissions } from "@/db/schema/proposals";
import { users } from "@/db/schema/users";

export const projects = pgTable(
  "projects",
  {
    id: text("id").primaryKey(),
    demoSessionId: text("demo_session_id"),
    postingId: text("posting_id").references(() => postings.id, {
      onDelete: "set null",
    }),
    proposalSubmissionId: text("proposal_submission_id").references(
      () => proposalSubmissions.id,
      { onDelete: "set null" }
    ),
    title: text("title").notNull(),
    type: text("type", {
      enum: ["thesis", "senior_project", "research_assistant", "volunteer"],
    }).notNull(),
    semester: text("semester").notNull(),
    origin: text("origin", {
      enum: [
        "accepted_application",
        "exceptional_enrolment",
        "accepted_proposal",
        "ongoing_research",
      ],
    }).notNull(),
    exceptionalReason: text("exceptional_reason"),
    stage: text("stage", {
      enum: [
        "just_starting",
        "literature_review",
        "data_collection",
        "implementation",
        "writing",
      ],
    }).notNull(),
    status: text("status", { enum: ["active", "completed"] })
      .notNull()
      .default("active"),
    nextMeetingLabel: text("next_meeting_label"),
    pinnedDecisions: jsonb("pinned_decisions").$type<string[]>().notNull().default([]),
    scratchpad: text("scratchpad").notNull().default(""),
    unreadByUserId: jsonb("unread_by_user_id")
      .$type<Record<string, number>>()
      .notNull()
      .default({}),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("projects_demo_session_idx").on(table.demoSessionId)]
);

export const projectMembers = pgTable(
  "project_members",
  {
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role", {
      enum: ["student", "supervisor", "co_supervisor", "panel_evaluator"],
    }).notNull(),
    addedBy: text("added_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.projectId, table.userId] })]
);

export const channelMessages = pgTable(
  "channel_messages",
  {
    id: text("id").primaryKey(),
    demoSessionId: text("demo_session_id"),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    senderId: text("sender_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("channel_messages_project_created_idx").on(
      table.projectId,
      table.createdAt
    ),
  ]
);

export const channelLinks = pgTable(
  "channel_links",
  {
    id: text("id").primaryKey(),
    demoSessionId: text("demo_session_id"),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    addedById: text("added_by_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    url: text("url").notNull(),
    hostDomain: text("host_domain").notNull(),
    category: text("category", {
      enum: ["code", "dataset", "document", "design", "other"],
    }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("channel_links_project_idx").on(table.projectId)]
);
