import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { idSchema } from "#shared/schemas/common";

import { members } from "../../db/schema";

const schema = z.object({ memberId: idSchema });

export default defineEventHandler(async (event) => {
  const { memberId } = await readInput(event, schema);
  const editor = useDatabase()
    .select()
    .from(members)
    .where(and(eq(members.id, memberId), eq(members.isEditor, true), eq(members.isActive, true)))
    .get();
  if (!editor) throw notFound();
  setCookie(event, MEMBER_COOKIE, String(editor.id), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return { memberId: editor.id };
});
