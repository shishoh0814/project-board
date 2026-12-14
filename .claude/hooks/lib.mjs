import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";

export const root = resolve(import.meta.dirname, "../..");

/** Claude Code が標準入力で渡す JSON を読む */
export function readHookInput() {
  return JSON.parse(readFileSync(0, "utf8"));
}

/** プロジェクトからの相対パス。外のファイルなら undefined */
export function projectPath(filePath) {
  if (!filePath) return undefined;
  const path = relative(root, resolve(root, filePath)).replaceAll("\\", "/");
  return path === "" || path.startsWith("../") || /^[a-z]:/i.test(path) ? undefined : path;
}

/** シェルを介さず node_modules のコマンドを実行する */
export function runBin(script, args) {
  const result = spawnSync(process.execPath, [resolve(root, "node_modules", script), ...args], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, NUXT_TELEMETRY_DISABLED: "1" },
  });
  return { ok: result.status === 0, output: `${result.stdout ?? ""}${result.stderr ?? ""}`.trim() };
}
