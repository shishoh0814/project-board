import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";

import Database from "better-sqlite3";

import { addDays, todayInTokyo } from "../../shared/utils/date";

export const KEEP_BACKUPS = 14;

/** daily：毎日の分（1日1つ）。manual：手動の分。毎日の分を上書きしないよう別に数える */
export type BackupKind = "daily" | "manual";
const patterns: Record<BackupKind, RegExp> = {
  daily: /^board-\d{4}-\d{2}-\d{2}\.db$/,
  manual: /^manual-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.db$/,
};

/** 日本時間の「2026-12-15T13-05-09」。ファイル名に使う */
export function tokyoStamp(now = new Date()): string {
  return new Date(now.getTime() + 9 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 19)
    .replaceAll(":", "-");
}

export function backupName(kind: BackupKind, now = new Date()): string {
  return kind === "daily" ? `board-${todayInTokyo(now)}.db` : `manual-${tokyoStamp(now)}.db`;
}

/** 新しい順のバックアップのファイル名 */
export function listBackups(dir: string, kind: BackupKind): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => patterns[kind].test(name))
    .toSorted()
    .toReversed();
}

/** 昨日か今日の、毎日の分があるか。3時の実行が止まっていないかの確認に使う */
export function hasRecentBackup(dir: string, now = new Date()): boolean {
  const latest = listBackups(dir, "daily")[0];
  const yesterday = addDays(todayInTokyo(now), -1);
  return latest !== undefined && latest.slice(6, 16) >= yesterday;
}

/**
 * アプリが動いたままでも壊れないよう、SQLite のオンラインバックアップで保存する。
 * 途中で止まっても前の分を壊さないよう、一時ファイルに書いてから名前を変える
 */
export async function createBackup(
  client: Database.Database,
  dir: string,
  kind: BackupKind,
  now = new Date(),
) {
  mkdirSync(dir, { recursive: true });
  const path = join(dir, backupName(kind, now));
  // 同時に2つ走っても混ざらないよう、一時ファイルは実行ごとに分ける
  const temporary = `${path}.${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.tmp`;
  try {
    await client.backup(temporary);
    // 1ファイルで完結させる。WAL のままだと、開いたときに -wal と -shm ができる
    const copy = new Database(temporary);
    try {
      copy.pragma("journal_mode = DELETE");
    } finally {
      copy.close();
    }
    renameSync(temporary, path);
  } finally {
    rmSync(temporary, { force: true });
  }
  for (const name of listBackups(dir, kind).slice(KEEP_BACKUPS)) rmSync(join(dir, name));
  return path;
}

/** 復元に使えるファイルかどうかを、開いて確かめる */
export function verifyBackup(path: string): void {
  if (!existsSync(path)) throw new Error(`ファイルが見つかりません：${path}`);
  const db = new Database(path, { readonly: true, fileMustExist: true });
  try {
    const result = db.pragma("integrity_check", { simple: true });
    if (result !== "ok") throw new Error(`バックアップが壊れています：${String(result)}`);
    const table = db
      .prepare("select name from sqlite_master where type = 'table' and name = 'projects'")
      .get();
    if (!table) throw new Error("案件ボードのバックアップではありません");
  } finally {
    db.close();
  }
}

/**
 * バックアップで DB を置き換える。アプリを止めてから実行する。
 * 置き換える前の DB は、同じフォルダに別名で残す
 */
export async function restoreBackup(source: string, dbPath: string, now = new Date()) {
  verifyBackup(source);
  let kept: string | undefined;
  if (existsSync(dbPath)) {
    kept = `${dbPath}.before-restore-${tokyoStamp(now)}`;
    // WAL に残っている書き込みも含めて残すため、ファイルのコピーではなくバックアップで取る
    const current = new Database(dbPath, { fileMustExist: true });
    try {
      await current.backup(kept);
    } finally {
      current.close();
    }
  }
  const temporary = `${dbPath}.restoring`;
  copyFileSync(source, temporary);
  for (const suffix of ["-wal", "-shm"]) rmSync(dbPath + suffix, { force: true });
  renameSync(temporary, dbPath);
  return { kept };
}
