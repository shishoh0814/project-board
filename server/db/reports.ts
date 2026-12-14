import { and, eq, lt, max } from "drizzle-orm";

import type { ReportInput } from "../../shared/schemas/report";
import type { WeeklyReport, WeeklyReports } from "../../shared/types/board";
import type { Db } from "./connect";
import { projects, weeklyReports } from "./schema";

export type ReportResult =
  | { ok: true; report: WeeklyReport }
  | { ok: false; reason: "not_found" | "conflict" };

export function listReports(db: Db, week: string): WeeklyReports {
  const latest = db
    .select({
      projectId: weeklyReports.projectId,
      weekStart: max(weeklyReports.weekStart).as("latest_week"),
    })
    .from(weeklyReports)
    .where(lt(weeklyReports.weekStart, week))
    .groupBy(weeklyReports.projectId)
    .as("latest");
  return {
    week,
    reports: db.select().from(weeklyReports).where(eq(weeklyReports.weekStart, week)).all(),
    previous: db
      .select()
      .from(weeklyReports)
      .innerJoin(
        latest,
        and(
          eq(weeklyReports.projectId, latest.projectId),
          eq(weeklyReports.weekStart, latest.weekStart),
        ),
      )
      .all()
      .map((row) => row.weekly_reports),
  };
}

/** 週次報告を保存する。読み込んだ後に他の人が保存していれば、何も変更しない */
export function saveReport(
  db: Db,
  { version, ...input }: ReportInput,
  editorId: number,
): ReportResult {
  return db.transaction((tx) => {
    const project = tx
      .select({ id: projects.id })
      .from(projects)
      .where(eq(projects.id, input.projectId))
      .get();
    if (!project) return { ok: false, reason: "not_found" };

    const current = tx
      .select()
      .from(weeklyReports)
      .where(
        and(
          eq(weeklyReports.projectId, input.projectId),
          eq(weeklyReports.weekStart, input.weekStart),
        ),
      )
      .get();
    if ((current?.version ?? null) !== version) return { ok: false, reason: "conflict" };

    const values = {
      ...input,
      version: (version ?? 0) + 1,
      updatedAt: new Date().toISOString(),
      updatedBy: editorId,
    };
    const report = current
      ? tx
          .update(weeklyReports)
          .set(values)
          .where(eq(weeklyReports.id, current.id))
          .returning()
          .get()
      : tx.insert(weeklyReports).values(values).returning().get();
    return { ok: true, report };
  });
}
