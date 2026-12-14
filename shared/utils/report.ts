import type { Project, WeeklyReport } from "../types/board";

/** その週に出す案件かどうか。アーカイブ済みの案件も、当時の報告がある過去の週には残す */
export function isShownInWeek(
  project: Project,
  report: WeeklyReport | undefined,
  week: string,
  currentWeek: string,
): boolean {
  return !project.isArchived || (report !== undefined && week < currentWeek);
}
