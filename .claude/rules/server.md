---
paths:
  - "server/**/*.ts"
  - "shared/**/*.ts"
  - "test/api/**/*.ts"
---

# サーバーと共有コード

- 入力は必ず `readInput` / `readQueryInput` と `shared/schemas/` の Zod 定義で検証する。画面側も同じ定義を使う
- 書き込み API は最初に `requireEditor(event)` を呼び、更新者と日時を記録する
- 更新 API は `version` を受け取り、トランザクション内で照合する。違えば `conflict()`（409）を投げる
- エラー文は日本語で `message` に入れる。`statusMessage` は ASCII しか使えないので使わない
- 複数テーブルの書き込みは `db.transaction` にまとめる。better-sqlite3 は同期なので、中で `await` しない
- `schema.ts` を変えたら `pnpm db:generate` を実行する。`migrations/` のファイルは手で編集しない
- `server/db/` と `shared/` は見本データ作成とテストからも使うので、Nuxt の自動インポートに頼らず import を書く
