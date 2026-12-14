import { and, eq } from "drizzle-orm";
import type { H3Event } from "h3";
import type { z } from "zod";

import { members } from "../db/schema";
import { useDatabase } from "./database";

export const MEMBER_COOKIE = "board_member";

function parseOrThrow<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw createError({
      statusCode: 422,
      message: result.error.issues[0]?.message ?? "入力内容を確認してください",
      data: { issues: result.error.issues.map(({ path, message }) => ({ path, message })) },
    });
  }
  return result.data;
}

export async function readInput<T extends z.ZodType>(event: H3Event, schema: T) {
  return parseOrThrow(schema, await readBody<unknown>(event));
}

export function readQueryInput<T extends z.ZodType>(event: H3Event, schema: T) {
  return parseOrThrow(schema, getQuery(event));
}

export function readId(event: H3Event): number {
  const id = Number(getRouterParam(event, "id"));
  if (!Number.isSafeInteger(id) || id <= 0) throw notFound();
  return id;
}

export function notFound() {
  return createError({ statusCode: 404, message: "データが見つかりません" });
}

export function conflict() {
  return createError({
    statusCode: 409,
    message: "他の人が先に更新しました。最新の内容を読み込んでから、もう一度入力してください",
  });
}

/** 画面で選ばれている更新者。本人確認ではなく、記録のための自己申告 */
export function currentEditor(event: H3Event) {
  const id = Number(getCookie(event, MEMBER_COOKIE));
  if (!Number.isSafeInteger(id)) return undefined;
  return useDatabase()
    .select()
    .from(members)
    .where(and(eq(members.id, id), eq(members.isEditor, true), eq(members.isActive, true)))
    .get();
}

export function requireEditor(event: H3Event) {
  const editor = currentEditor(event);
  if (!editor) {
    throw createError({ statusCode: 403, message: "画面右上で自分の名前を選んでください" });
  }
  return editor;
}
