import { z } from "zod";

import { dateSchema, idSchema, nameSchema, versionSchema } from "./common";

const periodError = { message: "終了日は開始日以降にしてください", path: ["endDate"] };

// リンクとして画面に出すため、http / https 以外は受け付けない
const linkSchema = z
  .union([
    z.literal("").transform(() => null),
    z.url({ protocol: /^https?$/, error: "http(s):// で始まる URL を入力してください" }).max(500),
  ])
  .nullable();

export const assignmentInputSchema = z
  .object({
    memberId: idSchema,
    startDate: dateSchema,
    endDate: dateSchema,
    allocationPercent: z
      .number("稼働率を入力してください")
      .int("稼働率は整数で入力してください")
      .min(1, "稼働率は1〜100%で入力してください")
      .max(100, "稼働率は1〜100%で入力してください"),
  })
  .refine((value) => value.startDate <= value.endDate, periodError);

export const milestoneInputSchema = z.object({
  name: nameSchema("節目の名前", 50),
  date: dateSchema,
});

const projectFields = z.object({
  name: nameSchema("案件名"),
  startDate: dateSchema,
  endDate: dateSchema,
  ownerId: idSchema,
  redmineUrl: linkSchema.default(null),
  githubUrl: linkSchema.default(null),
  isArchived: z.boolean().default(false),
  assignments: z.array(assignmentInputSchema).max(100).default([]),
  milestones: z.array(milestoneInputSchema).max(50).default([]),
});

export const projectInputSchema = projectFields.refine(
  (value) => value.startDate <= value.endDate,
  periodError,
);

export const projectUpdateSchema = projectFields
  .extend({ version: versionSchema })
  .refine((value) => value.startDate <= value.endDate, periodError);

export type ProjectInput = z.output<typeof projectInputSchema>;
