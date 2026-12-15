# 運用手順

社内サーバー（Linux、Docker が使えるもの）で案件ボードを動かす手順です。
コマンドは、このリポジトリを置いたフォルダで実行します。

## 配置先（決まったら書く）

| 項目               | 値   |
| ------------------ | ---- |
| サーバー           | 未定 |
| URL とポート       | 未定 |
| 接続元の制限方法   | 未定 |
| バックアップ保存先 | 未定 |

この表に「未定」が残っているうちは、配置しません。

## 公開の条件

- 名前を選ぶだけで更新できるので、**社内ネットワークからだけ**届くようにします。サーバーのファイアウォールで、ポートへの接続元を社内の範囲に絞ってください
- インターネットに公開しません
- 前に別のサーバー（リバースプロキシ）を置く場合は、`Host` ヘッダーをそのまま渡してください。書き換えると、他サイトからの書き込みを止める確認で、すべての保存が拒否されます

## 初回の起動

```sh
mkdir -p backups
# コンテナは uid 1000 で動くので、バックアップのフォルダに書き込めるようにする
sudo chown 1000:1000 backups
docker compose up -d --build
```

ポートやバックアップ先を変える場合は、同じフォルダに `.env` を置きます。

```sh
BOARD_PORT=8080
BOARD_BACKUP_DIR=/mnt/backup/project-board
```

バックアップ先を変えた場合も、起動する前にそのフォルダを作り、書き込めるようにします。ないまま起動すると Docker が root の持ち物として作り、バックアップを保存できません。

```sh
sudo mkdir -p /mnt/backup/project-board
sudo chown 1000:1000 /mnt/backup/project-board
```

起動したら、ブラウザで開き、メンバー管理の画面で最初の1人を登録します。最初の1人は自動的に更新者になります。

## 状態の確認

```sh
docker compose ps        # STATUS が healthy なら正常。昨日以降のバックアップがないと unhealthy になる
docker compose logs app  # エラーの確認
```

## 更新（新しい版を入れる）

```sh
docker compose exec app node .output/server/backup.mjs   # 念のため今のデータを保存する
git pull
docker compose up -d --build
docker compose ps
```

DB の変更（マイグレーション）は、起動時に自動で当たります。

## バックアップ

- 毎日3時（日本時間）に `backups/board-YYYY-MM-DD.db` を作ります。起動したときにその日の分がなければ、その場で作ります
- 新しい順に14個を残し、古いものは自動で消します
- DB 本体は Docker のボリューム `board-data` にあります。**バックアップは別のディスクか別のサーバーに置いてください**。同じディスクだと、ディスクの故障で両方なくなります
- 今すぐ取る場合：`docker compose exec app node .output/server/backup.mjs`。`manual-日時.db` という別の名前で保存し、毎日の分は上書きしません。手動の分も新しい14個を残します
- 状態が unhealthy になったら、`docker compose logs app` でバックアップの失敗を確かめ、保存先のフォルダに書き込めるか見直してください

## 復元

1. アプリを止めます。動いたままだと、復元のコマンドは何もせずに終わります

   ```sh
   docker compose stop app
   ```

2. 戻したい日のファイルを指定して復元します。ファイルを確かめてから置き換え、置き換える前の DB は `/data/board.db.before-restore-日時`（日本時間）として残します

   ```sh
   docker compose run --rm app node .output/server/restore.mjs /backups/board-2026-12-15.db
   ```

3. アプリを起動し、画面で内容を確かめます

   ```sh
   docker compose start app
   ```

うまくいかなかった場合は、残しておいた DB を同じ手順で指定すれば、復元前に戻せます。

```sh
docker compose stop app
docker compose run --rm app node .output/server/restore.mjs /data/board.db.before-restore-日時
docker compose start app
```

`before-restore` のファイルは自動では消えません。復元がうまくいったことを確かめたら、消してください。

## 止める・消す

```sh
docker compose down        # 止める。データは残る
docker compose down -v     # データも消える。元に戻せないので、普段は使わない
```
