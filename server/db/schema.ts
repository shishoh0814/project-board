import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

import { reportStatuses } from "../../shared/schemas/report";

export const members = sqliteTable("members", {
  id: integer().primaryKey({ autoIncrement: true }),
  name: text().notNull(),
  isEditor: integer("is_editor", { mode: "boolean" }).notNull(),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  version: integer().notNull().default(1),
});

export const projects = sqliteTable(
  "projects",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    name: text().notNull(),
    startDate: text("start_date").notNull(),
    endDate: text("end_date").notNull(),
    ownerId: integer("owner_id")
      .notNull()
      .references(() => members.id),
    redmineUrl: text("redmine_url"),
    githubUrl: text("github_url"),
    archivedAt: text("archived_at"),
    version: integer().notNull().default(1),
    updatedAt: text("updated_at").notNull(),
    updatedBy: integer("updated_by").references(() => members.id),
  },
  (table) => [check("projects_period", sql`${table.startDate} <= ${table.endDate}`)],
);

export const assignments = sqliteTable(
  "assignments",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    memberId: integer("member_id")
      .notNull()
      .references(() => members.id),
    startDate: text("start_date").notNull(),
    endDate: text("end_date").notNull(),
    allocationPercent: integer("allocation_percent").notNull(),
  },
  (table) => [
    index("assignments_project").on(table.projectId),
    check("assignments_period", sql`${table.startDate} <= ${table.endDate}`),
    check("assignments_allocation", sql`${table.allocationPercent} between 1 and 100`),
  ],
);

export const milestones = sqliteTable(
  "milestones",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    name: text().notNull(),
    date: text().notNull(),
  },
  (table) => [index("milestones_project").on(table.projectId)],
);

export const weeklyReports = sqliteTable(
  "weekly_reports",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    weekStart: text("week_start").notNull(),
    status: text({ enum: reportStatuses }).notNull(),
    progressPercent: integer("progress_percent").notNull(),
    comment: text().notNull().default(""),
    version: integer().notNull().default(1),
    updatedAt: text("updated_at").notNull(),
    updatedBy: integer("updated_by").references(() => members.id),
  },
  (table) => [
    uniqueIndex("weekly_reports_project_week").on(table.projectId, table.weekStart),
    check("weekly_reports_progress", sql`${table.progressPercent} between 0 and 100`),
  ],
);
