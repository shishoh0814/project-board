/** Stop：コードに未コミットの変更があれば Lint と型を確認し、失敗なら作業を続けさせる */
import { spawnSync } from "node:child_process";

import { readHookInput, root, runBin } from "./lib.mjs";

// このフックで一度続行した後なら終える。直せない問題で無限に繰り返さないため
if (readHookInput().stop_hook_active) process.exit(0);

const changed = spawnSync("git", ["status", "--porcelain", "--untracked-files=all"], {
  cwd: root,
  encoding: "utf8",
}).stdout;
if (!/\.(ts|mts|js|mjs|vue)"?$/m.test(changed ?? "")) process.exit(0);

const checks = [
  ["Lint", "eslint/bin/eslint.js", [".", "--max-warnings", "0"]],
  ["型チェック", "nuxt/bin/nuxt.mjs", ["typecheck"]],
];
const failures = checks.flatMap(([name, script, args]) => {
  const { ok, output } = runBin(script, args);
  return ok ? [] : [`## ${name}に失敗しました\n${output.slice(-4000)}`];
});
if (failures.length > 0) {
  console.error(failures.join("\n\n"));
  process.exit(2);
}
