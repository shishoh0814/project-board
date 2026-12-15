import { existsSync } from "node:fs";
import { join } from "node:path";

import { backupName, createBackup } from "../db/backup";
import { backupDir, closeDatabase, useDatabase, useDatabaseClient } from "../utils/database";

// 起動時に接続し、マイグレーションの失敗を最初のアクセスまで持ち越さない
export default defineNitroPlugin((nitro) => {
  useDatabase();
  nitro.hooks.hook("close", closeDatabase);

  // 夜間に止まっていたサーバーでも、その日の分が残るようにする。失敗はヘルスチェックで分かる
  if (!existsSync(join(backupDir(), backupName("daily")))) {
    createBackup(useDatabaseClient(), backupDir(), "daily").catch((error: unknown) => {
      console.error("起動時のバックアップに失敗しました", error);
    });
  }
});
