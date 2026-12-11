import {
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { users } from "@/db/schema/users";

export const ideaDrafts = pgTable(
  "idea_drafts",
  {
    id: text("id").primaryKey(),
    demoSessionId: text("demo_session_id"),
    authorStudentId: text("author_student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    problem: text("problem").notNull(),
    approach: text("approach").notNull(),
    expectedOutcome: text("expected_outcome").notNull(),
    supportingUrl: text("supporting_url"),
    teammateIubIds: jsonb("teammate_iub_ids").$type<string[]>().notNull().default([]),
    availabilitySummary: text("availability_summary").notNull().default(""),
    availabilitySlots: jsonb("availability_slots")
      .$type<Array<{ day: string; slot: string }>>()
      .notNull()
      .default([]),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idea_drafts_demo_session_idx").on(table.demoSessionId)]
);

export const ideaTeamMembers = pgTable(
  "idea_team_members",
  {
    ideaDraftId: text("idea_draft_id")
      .notNull()
      .references(() => ideaDrafts.id, { onDelete: "cascade" }),
    invitedEmail: text("invited_email").notNull(),
    resolvedUserId: text("resolved_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    inviteStatus: text("invite_status", {
      enum: ["pending", "accepted", "declined"],
    })
      .notNull()
      .default("pending"),
  },
  (table) => [primaryKey({ columns: [table.ideaDraftId, table.invitedEmail] })]
);

export const proposalSubmissions = pgTable(
  "proposal_submissions",
  {
    id: text("id").primaryKey(),
    demoSessionId: text("demo_session_id"),
    ideaDraftId: text("idea_draft_id")
      .notNull()
      .references(() => ideaDrafts.id, { onDelete: "cascade" }),
    studentId: text("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    facultyId: text("faculty_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    parentSubmissionId: text("parent_submission_id"),
    title: text("title").notNull(),
    problem: text("problem").notNull(),
    approach: text("approach").notNull(),
    expectedOutcome: text("expected_outcome").notNull(),
    supportingUrl: text("supporting_url"),
    teammateIubIds: jsonb("teammate_iub_ids").$type<string[]>().notNull().default([]),
    availabilitySummary: text("availability_summary").notNull().default(""),
    status: text("status", {
      enum: [
        "sent",
        "viewed",
        "appointment_offered",
        "appointment_confirmed",
        "reschedule_requested",
        "meeting_held",
        "accepted",
        "declined",
      ],
    })
      .notNull()
      .default("sent"),
    facultyMessage: text("faculty_message"),
    channelId: text("channel_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("proposal_submissions_demo_session_idx").on(table.demoSessionId),
    index("proposal_submissions_faculty_status_idx").on(table.facultyId, table.status),
    uniqueIndex("proposal_submissions_one_active_per_draft_uidx")
      .on(table.ideaDraftId)
      .where(sql`${table.status} NOT IN ('accepted', 'declined')`),
  ]
);

export const proposalAppointments = pgTable("proposal_appointments", {
  id: text("id").primaryKey(),
  submissionId: text("submission_id")
    .notNull()
    .references(() => proposalSubmissions.id, { onDelete: "cascade" }),
  proposedDate: text("proposed_date").notNull(),
  proposedTime: text("proposed_time").notNull(),
  durationMinutes: integer("duration_minutes").notNull().default(30),
  meetingType: text("meeting_type", { enum: ["in_person", "online"] }).notNull(),
  locationOrUrl: text("location_or_url").notNull(),
  note: text("note"),
  status: text("status", {
    enum: ["offered", "confirmed", "reschedule_requested", "completed", "cancelled"],
  })
    .notNull()
    .default("offered"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
