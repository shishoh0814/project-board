import { eq } from "drizzle-orm";

import { weekQuerySchema } from "#shared/schemas/report";
import type { WeeklyReport } from "#shared/types/board";

import { weeklyReports } from "../../db/schema";

export default defineEventHandler((event): WeeklyReport[] => {
  const { week } = readQueryInput(event, weekQuerySchema);
  return useDatabase().select().from(weeklyReports).where(eq(weeklyReports.weekStart, week)).all();
});
