/** PreToolUse：手で編集してはいけないファイルを守る */
import { projectPath, readHookInput } from "./lib.mjs";

const rules = [
  [
    /(^|\/)\.env(?!\.example$)(\..+)?$/,
    "秘密情報のファイルです。変更が必要なら利用者に依頼してください。",
  ],
  [/(^|\/)\.data\/|\.db(-wal|-shm)?$/, "DB のファイルです。API か pnpm db:seed を使ってください。"],
  [
    /^server\/db\/migrations\//,
    "マイグレーションは自動生成です。schema.ts を直して pnpm db:generate を実行してください。",
  ],
];

const path = projectPath(readHookInput().tool_input?.file_path);
const matched = path && rules.find(([pattern]) => pattern.test(path));
if (matched) {
  console.error(`${path} は編集できません。${matched[1]}`);
  process.exit(2);
}
