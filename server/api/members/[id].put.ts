import { and, eq, ne } from "drizzle-orm";

import { memberUpdateSchema } from "#shared/schemas/member";
import type { Member } from "#shared/types/board";

import { members } from "../../db/schema";

export default defineEventHandler(async (event): Promise<Member> => {
  requireEditor(event);
  const id = readId(event);
  const { version, ...input } = await readInput(event, memberUpdateSchema);

  return useDatabase().transaction((tx) => {
    const current = tx.select().from(members).where(eq(members.id, id)).get();
    if (!current) throw notFound();
    if (current.version !== version) throw conflict();

    if (!(input.isEditor && input.isActive)) {
      const otherEditor = tx
        .select({ id: members.id })
        .from(members)
        .where(and(ne(members.id, id), eq(members.isEditor, true), eq(members.isActive, true)))
        .get();
      if (!otherEditor) {
        throw createError({ statusCode: 422, message: "更新者を1人以上残してください" });
      }
    }
    return tx
      .update(members)
      .set({ ...input, version: version + 1 })
      .where(eq(members.id, id))
      .returning()
      .get();
  });
});
