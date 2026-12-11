import {
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { skillsCatalog } from "@/db/schema/catalog";
import { users } from "@/db/schema/users";

export const postings = pgTable(
  "postings",
  {
    id: text("id").primaryKey(),
    demoSessionId: text("demo_session_id"),
    facultyId: text("faculty_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    postedByStaffId: text("posted_by_staff_id").references(() => users.id, {
      onDelete: "set null",
    }),
    proxyChannel: text("proxy_channel", { enum: ["email", "in_person"] }),
    proxyReference: text("proxy_reference"),
    semester: text("semester").notNull().default("Spring 2027"),
    title: text("title").notNull(),
    type: text("type", {
      enum: ["thesis", "senior_project", "research_assistant", "volunteer"],
    }).notNull(),
    stage: text("stage", {
      enum: [
        "just_starting",
        "literature_review",
        "data_collection",
        "implementation",
        "writing",
      ],
    }).notNull(),
    description: text("description").notNull(),
    responsibilities: jsonb("responsibilities").$type<string[]>().notNull().default([]),
    openings: integer("openings").notNull().default(1),
    filledCount: integer("filled_count").notNull().default(0),
    workspaceMode: text("workspace_mode", {
      enum: ["shared_per_posting", "individual_per_student"],
    })
      .notNull()
      .default("shared_per_posting"),
    hoursPerWeek: integer("hours_per_week").notNull(),
    duration: text("duration").notNull(),
    fundingType: text("funding_type", {
      enum: ["unpaid_credit", "paid", "volunteer"],
    }).notNull(),
    authorshipPlan: text("authorship_plan").notNull(),
    requiredCourses: jsonb("required_courses").$type<string[]>().notNull().default([]),
    minCgpa: doublePrecision("min_cgpa"),
    applyBy: text("apply_by").notNull(),
    referenceUrl: text("reference_url"),
    status: text("status", {
      enum: ["draft", "open", "filled", "closed"],
    })
      .notNull()
      .default("open"),
    circularPdfPath: text("circular_pdf_path"),
    circularPdfName: text("circular_pdf_name"),
    circularPdfSizeBytes: integer("circular_pdf_size_bytes"),
    circularPdfUploadedAt: timestamp("circular_pdf_uploaded_at", {
      withTimezone: true,
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("postings_demo_session_idx").on(table.demoSessionId),
    index("postings_faculty_status_idx").on(table.facultyId, table.status),
  ]
);

export const postingSkills = pgTable(
  "posting_skills",
  {
    postingId: text("posting_id")
      .notNull()
      .references(() => postings.id, { onDelete: "cascade" }),
    skillId: text("skill_id")
      .notNull()
      .references(() => skillsCatalog.id, { onDelete: "cascade" }),
    requirementLevel: text("requirement_level", {
      enum: ["required", "preferred"],
    }).notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.postingId, table.skillId, table.requirementLevel],
    }),
  ]
);

export const savedPostings = pgTable(
  "saved_postings",
  {
    studentId: text("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    postingId: text("posting_id")
      .notNull()
      .references(() => postings.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.studentId, table.postingId] })]
);
