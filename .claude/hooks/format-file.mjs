/** PostToolUse：編集したファイルだけを自動修正して整形する。直せない違反は Stop でまとめて伝える */
import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { projectPath, readHookInput, root, runBin } from "./lib.mjs";

const path = projectPath(readHookInput().tool_input?.file_path);
if (path && existsSync(resolve(root, path))) {
  if (/\.(ts|mts|js|mjs|vue)$/.test(path)) {
    runBin("eslint/bin/eslint.js", ["--fix", "--no-warn-ignored", path]);
  }
  if (/\.(ts|mts|js|mjs|vue|css|json|md|ya?ml)$/.test(path)) {
    runBin("oxfmt/bin/oxfmt", ["--no-error-on-unmatched-pattern", path]);
  }
}
