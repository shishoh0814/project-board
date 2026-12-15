import { existsSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  backupName,
  createBackup,
  hasRecentBackup,
  listBackups,
  restoreBackup,
  tokyoStamp,
} from "../../server/db/backup";
import { connectDatabase } from "../../server/db/connect";
import { members } from "../../server/db/schema";

const migrations = "server/db/migrations";
/** 日本時間の 2026-12-15 08:00 */
const morning = new Date("2026-12-14T23:00:00Z");
const day = (offset: number) => new Date(morning.getTime() + offset * 86_400_000);

function setup() {
  const dir = mkdtempSync(join(tmpdir(), "board-backup-"));
  const dbPath = join(dir, "board.db");
  return { dir, dbPath, backups: join(dir, "backups"), ...connectDatabase(dbPath, migrations) };
}
const namesIn = (path: string) => {
  const opened = connectDatabase(path, migrations);
  const names = opened.db
    .select()
    .from(members)
    .all()
    .map((row) => row.name);
  opened.client.close();
  return names;
};

describe("バックアップ", () => {
  it("ファイル名の日付と時刻は日本時間にする", () => {
    expect(backupName("daily", morning)).toBe("board-2026-12-15.db");
    expect(backupName("manual", morning)).toBe("manual-2026-12-15T08-00-00.db");
    expect(tokyoStamp(morning)).toBe("2026-12-15T08-00-00");
  });

  it("毎日の分は新しい14個だけを残し、手動の分では上書きも押し出しもしない", async () => {
    const { db, client, backups } = setup();
    db.insert(members).values({ name: "佐藤", isEditor: true }).run();
    for (let offset = 0; offset < 16; offset++) {
      await createBackup(client, backups, "daily", day(offset));
    }
    await createBackup(client, backups, "manual", day(15));
    const daily = listBackups(backups, "daily");
    expect(daily).toHaveLength(14);
    expect(daily[0]).toBe("board-2026-12-30.db");
    expect(daily.at(-1)).toBe("board-2026-12-17.db");
    expect(listBackups(backups, "manual")).toHaveLength(1);
    // 一時ファイルや -wal を残さない
    expect(readdirSync(backups)).toHaveLength(15);
    client.close();
  });

  it("書き込みが続いている最中でも、壊れていないバックアップを取れる", async () => {
    const { db, client, backups } = setup();
    let written = 0;
    const timer = setInterval(() => {
      for (let i = 0; i < 50; i++) {
        db.insert(members)
          .values({ name: `書き込み${written++}`, isEditor: false })
          .run();
      }
    }, 0);
    const saved = await Promise.all([
      createBackup(client, backups, "daily", morning),
      createBackup(client, backups, "daily", morning),
    ]);
    clearInterval(timer);
    expect(written).toBeGreaterThan(0);
    const restoredTo = join(mkdtempSync(join(tmpdir(), "board-restore-")), "board.db");
    await restoreBackup(saved[0], restoredTo);
    expect(namesIn(restoredTo).length).toBeLessThanOrEqual(written);
    expect(readdirSync(backups)).toEqual(["board-2026-12-15.db"]);
    client.close();
  });

  it("昨日か今日の分がなければ、止まっていると判断する", async () => {
    const { client, backups } = setup();
    expect(hasRecentBackup(backups, morning)).toBe(false);
    await createBackup(client, backups, "daily", day(-2));
    expect(hasRecentBackup(backups, morning)).toBe(false);
    await createBackup(client, backups, "daily", day(-1));
    expect(hasRecentBackup(backups, morning)).toBe(true);
    client.close();
  });

  it("復元すると当時の内容に戻り、置き換える前の DB からも戻せる", async () => {
    const { db, client, dbPath, backups } = setup();
    db.insert(members).values({ name: "佐藤", isEditor: true }).run();
    const saved = await createBackup(client, backups, "daily", morning);
    // 後から入れたデータは、WAL に残ったまま閉じる
    db.insert(members).values({ name: "鈴木", isEditor: false }).run();
    client.close();

    const { kept } = await restoreBackup(saved, dbPath, morning);
    expect(kept).toBe(`${dbPath}.before-restore-2026-12-15T08-00-00`);
    expect(existsSync(`${saved}-wal`)).toBe(false);
    expect(namesIn(dbPath)).toEqual(["佐藤"]);

    // 手順書の「復元前に戻す」
    await restoreBackup(kept ?? "", dbPath, day(1));
    expect(namesIn(dbPath)).toEqual(["佐藤", "鈴木"]);
  });

  it("ない・壊れた・別のファイルでは、元の DB を置き換えない", async () => {
    const { db, client, dir, dbPath } = setup();
    db.insert(members).values({ name: "佐藤", isEditor: true }).run();
    client.close();
    await expect(restoreBackup(join(dir, "none.db"), dbPath)).rejects.toThrow(
      "ファイルが見つかりません",
    );
    const broken = join(dir, "broken.db");
    writeFileSync(broken, "SQLite ではない");
    await expect(restoreBackup(broken, dbPath)).rejects.toThrow();
    const other = join(dir, "other.db");
    const opened = connectDatabase(other, migrations);
    opened.client.exec("drop table weekly_reports; drop table projects");
    opened.client.close();
    await expect(restoreBackup(other, dbPath)).rejects.toThrow(
      "案件ボードのバックアップではありません",
    );
    expect(namesIn(dbPath)).toEqual(["佐藤"]);
  });
});
