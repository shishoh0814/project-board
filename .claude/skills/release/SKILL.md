---
name: release
description: 案件ボードの新しい版を社内サーバーに配置する。検査、バックアップ、配置、配置後の確認までを決まった順で行う。
disable-model-invocation: true
argument-hint: "[配置する版の説明]"
---

# 配置

対象：$ARGUMENTS

サーバーに影響するので、利用者が `/release` で呼んだときだけ実行する。手順の詳細は `docs/operations.md` に従う。

## 1. 配置してよい状態か確かめる

- `docs/operations.md` の「配置先」に「未定」が残っていれば、ここで止めて利用者に伝える
- `git status` で、コミットしていない変更がないこと
- `pnpm check`、`pnpm test:api`、`pnpm test:e2e` がすべて通ること
- `docker compose build` が通ること
- 配置する版の GitHub Actions（CI）が成功していること。`gh run list --commit <コミット>` で確かめる。push 前の版なら、push した後に確かめる

1つでも満たさなければ、配置せずに理由を伝える。

## 2. 利用者に確認する

次の内容を示し、はっきり了承を得てから進める。了承は配置のたびに取り直す。

- 前回の配置から入る変更（`git log` の要約）
- DB の変更（`server/db/migrations/` に新しいファイルがあるか）。あれば、起動時に自動で当たり、戻すにはバックアップからの復元が必要になること
- 配置先と、会議の最中など使われている時間帯でないか

## 3. 配置する

1. 利用者の了承を得たうえで、配置する版をリモートに push する。push してよいか、どのリモートかは毎回確認する
2. サーバーで、今のデータをバックアップする
3. サーバーで `git pull` と `docker compose up -d --build` を実行する

サーバーにログインできない場合は、実行するコマンドを示し、利用者に実行してもらう。

## 4. 配置後に確かめる

- `docker compose ps` で healthy になっていること
- 週次報告の画面が開き、今週の報告が表示されること
- `docker compose logs app` にエラーがないこと

問題があれば、すぐに直そうとせず利用者に伝える。戻すかどうかは利用者が決める。戻す場合は次の順で行う。

1. `docker compose stop app` でアプリを止める
2. DB が変わっていた場合は、「3. 配置する」の手順2で取ったバックアップ（`manual-日時.db`）から、`docs/operations.md` の手順で復元する。古い版を新しい形の DB の上で起動しないよう、起動より先に行う
3. 前の版を `git checkout` し、`docker compose up -d --build` で起動する

## 5. 報告する

配置した版、DB の変更の有無、確認した結果、確かめられなかったことを伝える。
