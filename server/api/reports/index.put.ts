import { reportInputSchema } from "#shared/schemas/report";
import type { WeeklyReport } from "#shared/types/board";

import { saveReport } from "../../db/reports";

export default defineEventHandler(async (event): Promise<WeeklyReport> => {
  const editor = requireEditor(event);
  const input = await readInput(event, reportInputSchema);
  if (input.weekStart > weekStartOf(todayInTokyo())) {
    throw createError({ statusCode: 422, message: "先の週はまだ更新できません" });
  }
  const result = saveReport(useDatabase(), input, editor.id);
  if (result.ok) return result.report;
  throw result.reason === "conflict" ? conflict() : notFound();
});
