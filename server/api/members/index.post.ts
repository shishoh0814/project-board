import { and, eq } from "drizzle-orm";

import { memberInputSchema } from "#shared/schemas/member";
import type { Member } from "#shared/types/board";

import { members } from "../../db/schema";

export default defineEventHandler(async (event): Promise<Member> => {
  const input = await readInput(event, memberInputSchema);
  const db = useDatabase();
  const hasEditor = db
    .select({ id: members.id })
    .from(members)
    .where(and(eq(members.isEditor, true), eq(members.isActive, true)))
    .get();
  // 最初の1人だけは、更新者を選ばずに登録できる
  if (hasEditor) requireEditor(event);
  setResponseStatus(event, 201);
  return db.insert(members).values(input).returning().get();
});
