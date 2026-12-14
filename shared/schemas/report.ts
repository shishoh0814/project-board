import { z } from "zod";

import { weekStartOf } from "../utils/date";
import { dateSchema, idSchema, versionSchema } from "./common";

export const reportStatuses = ["on_track", "at_risk", "delayed"] as const;
export type ReportStatus = (typeof reportStatuses)[number];

export const weekSchema = dateSchema.refine(
  (value) => weekStartOf(value) === value,
  "週は月曜日の日付で指定してください",
);

export const weekQuerySchema = z.object({ week: weekSchema });

/** 画面の入力欄で確かめる範囲 */
export const reportFormSchema = z.object({
  status: z.enum(reportStatuses, "状態を選んでください"),
  progressPercent: z
    .number("進捗率を入力してください")
    .int("進捗率は整数で入力してください")
    .min(0, "進捗率は0〜100%で入力してください")
    .max(100, "進捗率は0〜100%で入力してください"),
  comment: z.string().trim().max(500, "コメントは500文字以内で入力してください"),
});

export const reportInputSchema = reportFormSchema.extend({
  projectId: idSchema,
  weekStart: weekSchema,
  /** その週の報告がまだない状態から入力した場合は null */
  version: versionSchema.nullable(),
});

export type ReportForm = z.output<typeof reportFormSchema>;
export type ReportInput = z.output<typeof reportInputSchema>;
