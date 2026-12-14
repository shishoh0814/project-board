import { z } from "zod";

import { isValidDate } from "../utils/date";

export const dateSchema = z.string().refine(isValidDate, "日付を正しく入力してください");

export const idSchema = z.number("選んでください").int().positive("選んでください");

/** 保存時に「自分が読み込んだ後に他の人が更新していないか」を確かめるための番号 */
export const versionSchema = z.number().int().positive();

export function nameSchema(label: string, max = 100) {
  return z
    .string()
    .trim()
    .min(1, `${label}を入力してください`)
    .max(max, `${label}は${max}文字以内で入力してください`);
}
