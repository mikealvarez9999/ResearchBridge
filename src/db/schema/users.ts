import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    demoSessionId: text("demo_session_id"),
    email: text("email").notNull(),
    emailVerified: boolean("email_verified").notNull().default(false),
    name: text("name").notNull(),
    image: text("image"),
    iubId: text("iub_id"),
    primaryRole: text("primary_role", {
      enum: ["student", "faculty", "staff"],
    })
      .notNull()
      .default("student"),
    status: text("status", {
      enum: ["invited", "pending_verification", "onboarding", "active", "suspended"],
    })
      .notNull()
      .default("onboarding"),
    isDemo: boolean("is_demo").notNull().default(false),
    canProxyPost: boolean("can_proxy_post").notNull().default(false),
    canReviewDeptApps: boolean("can_review_dept_apps").notNull().default(false),
    acceptingStudents: boolean("accepting_students").notNull().default(true),
    acceptingProposals: boolean("accepting_proposals").notNull().default(true),
    department: text("department").notNull().default("CSE"),
    designation: text("designation"),
    officeRoom: text("office_room"),
    education: text("education"),
    researchAreas: jsonb("research_areas").$type<string[]>().notNull().default([]),
    typicalReplyWindow: text("typical_reply_window")
      .notNull()
      .default("Usually replies within 2 to 3 days"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("users_demo_session_idx").on(table.demoSessionId),
    uniqueIndex("users_pilot_email_uidx")
      .on(table.email)
      .where(sql`${table.demoSessionId} IS NULL`),
    uniqueIndex("users_demo_email_uidx")
      .on(table.demoSessionId, table.email)
      .where(sql`${table.demoSessionId} IS NOT NULL`),
    uniqueIndex("users_pilot_iub_id_uidx")
      .on(table.iubId)
      .where(sql`${table.demoSessionId} IS NULL AND ${table.iubId} IS NOT NULL`),
  ]
);

export const studentProfiles = pgTable(
  "student_profiles",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    demoSessionId: text("demo_session_id"),
    iubId: text("iub_id").notNull(),
    bio: text("bio").notNull().default(""),
    cgpa: doublePrecision("cgpa").notNull().default(0),
    semesterNumber: integer("semester_number").notNull().default(1),
    hoursPerWeek: integer("hours_per_week").notNull().default(8),
    researchInterests: jsonb("research_interests").$type<string[]>().notNull().default([]),
    githubUrl: text("github_url"),
    linkedinUrl: text("linkedin_url"),
    cvUrl: text("cv_url"),
    emailNotificationsEnabled: boolean("email_notifications_enabled")
      .notNull()
      .default(true),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("student_profiles_demo_session_idx").on(table.demoSessionId)]
);
