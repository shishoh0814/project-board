# 案件ボード

週次報告用の社内 Web アプリ（Nuxt 4 + Nuxt UI 4 + SQLite / Drizzle）。
仕様の正は @SPEC.md。仕様を変えるときは、先に SPEC.md を直してから実装する。
人向けの説明は `README.md` と `docs/`（全体像・使い方・仕組み・技術・運用・開発）。画面・API・運用の手順を変えたら、該当する資料も直す。

## コマンド

- `pnpm dev`：開発サーバー（http://localhost:3000）
- `pnpm check`：整形・Lint・型・単体テストの一括確認
- `pnpm test:api`：API テスト。`server/` か `shared/` を変えたら実行する
- `pnpm test:e2e`：ブラウザでの画面テスト
- `pnpm db:generate`：`server/db/schema.ts` を変えた後にマイグレーションを作る
- `pnpm db:seed`：見本データを入れる（既存の開発用データは消える。開発サーバーを止めてから実行する）
- `pnpm db:backup`：開発用の DB を今すぐバックアップする
- `pnpm db:restore <ファイル>`：開発用の DB を復元する（開発サーバーを止めてから実行する）
- 社内サーバーでの起動・更新・復元の手順は `docs/operations.md`。配置は `/release` で行う
- GitHub（`shishoh0814/project-board`、非公開）に push すると、`.github/workflows/ci.yml` が上の検査・API テスト・画面テスト・Docker のビルドを行う。結果は `gh run list` で見る

## 完了の条件

- `pnpm check` が通り、変更した動作にテストがある
- 画面を変えたときは、実際にブラウザで表示を確かめる

## 用語

| 画面の言葉 | コード            |
| ---------- | ----------------- |
| 案件       | project           |
| アサイン   | assignment        |
| 稼働率     | allocationPercent |
| 節目       | milestone         |
| 週次報告   | weeklyReport      |
| 主担当     | owner             |

## 約束ごと

- 画面の文言・コメント・コミットメッセージは日本語で書く
- 日付は `YYYY-MM-DD` の文字列で持つ。計算は `shared/utils/` の関数を使い、`Date` を直接扱わない
- TypeScript は 6 系に固定。vue-tsc が 7 系に対応するまで上げない
- 整形は Oxfmt だけが担当する。ESLint に整形系のルールを足さない
