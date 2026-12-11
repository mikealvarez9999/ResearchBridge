import {
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { postings } from "@/db/schema/postings";
import { users } from "@/db/schema/users";

export const applications = pgTable(
  "applications",
  {
    id: text("id").primaryKey(),
    demoSessionId: text("demo_session_id"),
    postingId: text("posting_id")
      .notNull()
      .references(() => postings.id, { onDelete: "cascade" }),
    studentId: text("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    motivation: text("motivation").notNull(),
    relevantExperience: text("relevant_experience").notNull(),
    portfolioUrl: text("portfolio_url"),
    hoursPerWeek: integer("hours_per_week").notNull(),
    status: text("status", {
      enum: [
        "submitted",
        "under_review",
        "shortlisted",
        "accepted",
        "declined",
        "withdrawn",
      ],
    })
      .notNull()
      .default("submitted"),
    enrolmentType: text("enrolment_type", {
      enum: ["standard", "exceptional"],
    }),
    exceptionalReason: text("exceptional_reason"),
    facultyMessage: text("faculty_message"),
    firstViewedByFacultyAt: timestamp("first_viewed_by_faculty_at", {
      withTimezone: true,
    }),
    facultyNotifiedByStaffAt: timestamp("faculty_notified_by_staff_at", {
      withTimezone: true,
    }),
    eligibilityTier: text("eligibility_tier", {
      enum: ["eligible", "partial", "unmet"],
    })
      .notNull()
      .default("eligible"),
    eligibilityScore: integer("eligibility_score").notNull().default(100),
    matchedSkillsCount: integer("matched_skills_count").notNull().default(0),
    requiredSkillsCount: integer("required_skills_count").notNull().default(0),
    channelId: text("channel_id"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("applications_demo_session_idx").on(table.demoSessionId),
    index("applications_posting_status_idx").on(table.postingId, table.status),
    index("applications_student_idx").on(table.studentId),
    uniqueIndex("applications_active_posting_student_uidx")
      .on(table.postingId, table.studentId)
      .where(sql`${table.status} <> 'withdrawn'`),
  ]
);
