/**
 * バックアップから DB を復元する。アプリを止めてから実行する。
 * 使い方：node restore.mjs <バックアップのファイル> [DB のパス]
 * DB のパスを省くと、環境変数 NUXT_DB_PATH、なければ .data/board.db を使う
 */
import { restoreBackup } from "../server/db/backup";

const [source, target = process.env.NUXT_DB_PATH ?? ".data/board.db"] = process.argv.slice(2);
if (!source) {
  console.error("使い方：node restore.mjs <バックアップのファイル> [DB のパス]");
  process.exit(1);
}

/**
 * 動いているアプリの裏で置き換えると、その後の保存が消える。
 * Docker では compose の app、手元では開発サーバーに問い合わせ、応答があれば止める
 */
const apps = ["http://app:3000", `http://localhost:${process.env.PORT ?? "3000"}`];
for (const url of apps) {
  const running = await fetch(`${url}/api/health`, { signal: AbortSignal.timeout(2000) }).then(
    () => true,
    () => false,
  );
  if (running) {
    console.error(`アプリが動いています（${url}）。止めてから、もう一度実行してください`);
    process.exit(1);
  }
}

try {
  const { kept } = await restoreBackup(source, target);
  console.log(`${source} から ${target} に復元しました`);
  if (kept) console.log(`置き換える前の DB は ${kept} に残しています`);
} catch (error) {
  console.error(`復元できませんでした：${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
