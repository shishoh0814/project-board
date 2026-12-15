import { sql } from "drizzle-orm";

import { hasRecentBackup } from "../db/backup";

/** コンテナの死活確認用。DB を読めることと、毎日のバックアップが止まっていないことを確かめる */
export default defineEventHandler((event) => {
  useDatabase().get(sql`select 1`);
  if (!hasRecentBackup(backupDir())) {
    setResponseStatus(event, 503);
    return {
      ok: false,
      message: "昨日以降のバックアップがありません。保存先に書き込めるか確認してください",
    };
  }
  return { ok: true };
});
