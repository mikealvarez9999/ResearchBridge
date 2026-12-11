import { boolean, jsonb, pgTable, primaryKey, text } from "drizzle-orm/pg-core";
import { users } from "@/db/schema/users";

export const skillsCatalog = pgTable("skills_catalog", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  label: text("label").notNull(),
  category: text("category", {
    enum: [
      "AI/ML",
      "Systems",
      "HCI",
      "Web/Mobile",
      "IoT/Hardware",
      "Theory",
      "Tools",
    ],
  }).notNull(),
  aliases: jsonb("aliases").$type<string[]>().notNull().default([]),
  isCurated: boolean("is_curated").notNull().default(true),
});

export const coursesCatalog = pgTable("courses_catalog", {
  code: text("code").primaryKey(),
  title: text("title").notNull(),
});

export const studentSkills = pgTable(
  "student_skills",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    skillId: text("skill_id")
      .notNull()
      .references(() => skillsCatalog.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.userId, table.skillId] })]
);

export const studentCourses = pgTable(
  "student_courses",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseCode: text("course_code")
      .notNull()
      .references(() => coursesCatalog.code, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.userId, table.courseCode] })]
);
