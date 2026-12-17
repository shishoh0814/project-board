# 開発の手引き

自分のパソコンで案件ボードを動かし、直すための手引きです。
使っている技術は [使っている技術](tech-stack.md)、部品のつながりは [仕組み](architecture.md) を見てください。

## 準備

必要なもの：Node.js 26、pnpm 12、Git。画面テストには、Windows では Edge、ほかでは Playwright の Chromium を使います。

```sh
git clone https://github.com/shishoh0814/project-board.git
cd project-board
pnpm install
pnpm db:seed   # 見本の10案件・10人を入れる
pnpm dev       # http://localhost:3000
```

## コマンド

| コマンド                     | 内容                                                                               |
| ---------------------------- | ---------------------------------------------------------------------------------- |
| `pnpm dev`                   | 開発用に起動する。ファイルを直すとすぐ画面に反映される                             |
| `pnpm check`                 | 整形・Lint・型・単体テストをまとめて確かめる                                       |
| `pnpm test:api`              | API テスト。`server/` か `shared/` を変えたら実行する                              |
| `pnpm test:e2e`              | ブラウザでの画面テスト。本番用にビルドしてから動かすので数分かかる                 |
| `pnpm format`                | 整形をかける                                                                       |
| `pnpm lint:fix`              | Lint の自動で直せるものを直す                                                      |
| `pnpm db:generate`           | `server/db/schema.ts` を変えたあと、マイグレーションを作る                         |
| `pnpm db:seed`               | 見本データを入れる。**今の開発用データは消える**。開発サーバーを止めてから実行する |
| `pnpm db:backup`             | 開発用の DB を今すぐバックアップする                                               |
| `pnpm db:restore <ファイル>` | 開発用の DB を復元する。開発サーバーを止めてから実行する                           |

## 変更の進め方

```mermaid
flowchart TB
    a["1. SPEC.md を直す"] --> b["2. DB・API・画面を直す<br/>テストを足す"] --> c["3. pnpm check と各テスト<br/>ブラウザで見た目を確かめる"] --> d["4. コミット・push"] --> e["GitHub Actions が自動で検査"]
```

- **仕様の正は [SPEC.md](../SPEC.md)** です。仕様を変えるときは、先に SPEC.md を直してから実装します
- 完了の条件は、`pnpm check` が通り、変えた動作にテストがあることです。画面を変えたら、実際にブラウザで確かめます
- 画面の文言・コメント・コミットメッセージは日本語で書きます
- 日付は `YYYY-MM-DD` の文字列で持ち、計算は `shared/utils/` の関数で行います。`Date` を直接使いません

## Claude Code の設定

このリポジトリは、Claude Code（AI のコーディング支援）で開発しやすいよう設定してあります。
人だけで開発する場合も、ここに書いた決まりはそのまま当てはまります。

```mermaid
flowchart TB
    subgraph always["いつも読み込む"]
        direction LR
        claude["CLAUDE.md<br/>コマンド・用語・完了の条件"]
        spec["SPEC.md<br/>仕様の正"]
    end
    subgraph when["関係するファイルを触るときだけ読み込む"]
        direction LR
        rs["rules/server.md<br/>サーバーの決まり"]
        ru["rules/ui.md<br/>画面の決まり"]
    end
    subgraph auto["自動で動く（フック）"]
        direction LR
        h1["保護<br/>.env・DB・マイグレーションの編集を止める"]
        h2["整形<br/>編集したファイルをすぐ整える"]
        h3["確認<br/>終える前に Lint と型を確かめる"]
    end
    subgraph call["呼んで使う"]
        direction LR
        sk["スキル<br/>/add-feature・/release"]
        ag["エージェント<br/>spec-reviewer"]
        mcp["MCP<br/>Nuxt 公式資料"]
    end
    always ~~~ when ~~~ auto ~~~ call
```

| 種類         | ファイル                                                                | 役割                                                                               |
| ------------ | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| 案内         | [`CLAUDE.md`](../CLAUDE.md)                                             | コマンド、用語、完了の条件、約束ごと。毎回読み込まれるので短く保つ                 |
| ルール       | [`.claude/rules/`](../.claude/rules/)                                   | サーバーと画面それぞれの決まり。該当するファイルを触るときだけ読み込まれる         |
| フック       | [`.claude/hooks/`](../.claude/hooks/)                                   | 必ず行いたいことを自動にする。Windows でも動くよう Node.js で書いている            |
| スキル       | [`.claude/skills/`](../.claude/skills/)                                 | 決まった手順。`add-feature` は機能追加、`release` は配置（人が呼んだときだけ動く） |
| エージェント | [`.claude/agents/spec-reviewer.md`](../.claude/agents/spec-reviewer.md) | 実装に関わっていない立場で、SPEC.md と実装の食い違いを探す                         |
| 権限         | [`.claude/settings.json`](../.claude/settings.json)                     | テストなど安全なコマンドは確認なしで実行できる。`.env` は読めない                  |
| MCP          | [`.mcp.json`](../.mcp.json)                                             | Nuxt 公式の最新資料を調べる                                                        |

## GitHub Actions

GitHub に push するか pull request を作ると、[`.github/workflows/ci.yml`](../.github/workflows/ci.yml) が次の3つを同時に行います。

| 作業                                   | 内容                                                          |
| -------------------------------------- | ------------------------------------------------------------- |
| 整形・Lint・型・単体テスト・API テスト | `pnpm check` と `pnpm test:api`                               |
| 画面テスト                             | Linux の Chromium で `pnpm test:e2e`。失敗したら記録を7日残す |
| Docker イメージのビルド                | 確かめるだけで、どこにも公開しない                            |

結果は GitHub の Actions の画面か、`gh run list` で見られます。失敗した版は配置しません。
