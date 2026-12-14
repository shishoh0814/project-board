import { z } from "zod";

import { weekStartOf } from "../utils/date";
import { dateSchema } from "./common";

export const reportStatuses = ["on_track", "at_risk", "delayed"] as const;
export type ReportStatus = (typeof reportStatuses)[number];

export const weekSchema = dateSchema.refine(
  (value) => weekStartOf(value) === value,
  "週は月曜日の日付で指定してください",
);

export const weekQuerySchema = z.object({ week: weekSchema });
