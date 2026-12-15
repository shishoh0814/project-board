/**
 * DB を今すぐバックアップする。アプリが動いたままでも実行できる。
 * 毎日の分を上書きしないよう、manual-日時.db という別の名前で保存する。
 * 使い方：node backup.mjs [DB のパス] [保存先のフォルダ]
 * 省くと、環境変数 NUXT_DB_PATH と NUXT_BACKUP_DIR、なければ .data/board.db と .data/backups を使う
 */
import { dirname, join } from "node:path";

import Database from "better-sqlite3";

import { createBackup } from "../server/db/backup";

const [dbPath = process.env.NUXT_DB_PATH ?? ".data/board.db", dir] = process.argv.slice(2);
const target = dir ?? (process.env.NUXT_BACKUP_DIR || join(dirname(dbPath), "backups"));
const client = new Database(dbPath, { fileMustExist: true });
try {
  console.log(`バックアップを作成しました：${await createBackup(client, target, "manual")}`);
} finally {
  client.close();
}
