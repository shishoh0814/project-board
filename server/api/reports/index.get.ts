import { weekQuerySchema } from "#shared/schemas/report";
import type { WeeklyReports } from "#shared/types/board";

import { listReports } from "../../db/reports";

export default defineEventHandler((event): WeeklyReports => {
  const { week } = readQueryInput(event, weekQuerySchema);
  return listReports(useDatabase(), week);
});
