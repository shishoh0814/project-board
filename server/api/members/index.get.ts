import type { Member } from "#shared/types/board";

import { members } from "../../db/schema";

export default defineEventHandler((): Member[] =>
  useDatabase().select().from(members).orderBy(members.id).all(),
);
