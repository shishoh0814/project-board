# 運用手順書

社内サーバー（Linux、Docker が使えるもの）で案件ボードを動かすための手順です。
コマンドは、特に書いていなければ、サーバー上でこのリポジトリを置いたフォルダで実行します。

仕組みの説明は [仕組み（アーキテクチャ）](architecture.md) にあります。

## 目次

| やりたいこと                 | 見るところ                                        |
| ---------------------------- | ------------------------------------------------- |
| 初めて動かす                 | [初回の起動](#初回の起動)                         |
| 正常に動いているか見る       | [ふだんの確認](#ふだんの確認)                     |
| 新しい版を入れる             | [更新（新しい版を入れる）](#更新新しい版を入れる) |
| 新しい版をやめて前に戻す     | [更新を取り消す](#更新を取り消す)                 |
| データを今すぐ保存する       | [バックアップ](#バックアップ)                     |
| データを過去の状態に戻す     | [復元](#復元)                                     |
| エラーが出た・様子がおかしい | [困ったとき](#困ったとき)                         |

## 配置先（決まったら書く）

| 項目               | 値   |
| ------------------ | ---- |
| サーバー           | 未定 |
| URL とポート       | 未定 |
| 接続元の制限方法   | 未定 |
| バックアップ保存先 | 未定 |
| 運用する人         | 未定 |

この表に「未定」が残っているうちは、配置しません。

## サーバーの中の配置

```mermaid
flowchart TB
    subgraph server["社内サーバー"]
        fw["ファイアウォール<br/>社内からの接続だけ通す"]
        subgraph repo["リポジトリのフォルダ"]
            compose["compose.yaml<br/>.env（任意）"]
            bk[("backups/<br/>または BOARD_BACKUP_DIR")]
        end
        subgraph docker["Docker"]
            app["コンテナ app<br/>案件ボード（ポート 3000）"]
            vol[("ボリューム board-data<br/>/data/board.db")]
        end
    end
    users["社内のパソコン"] --> fw --> app
    app --> vol
    app -->|"/backups"| bk
    bk -.->|"別のディスクか別のサーバーにも置く"| other[("別の保存先")]
```

| 置き場所                   | 中身                        | 消えるとき                                              |
| -------------------------- | --------------------------- | ------------------------------------------------------- |
| ボリューム `board-data`    | DB 本体（`/data/board.db`） | `docker compose down -v` を実行したとき。普段は使わない |
| `backups/`（または指定先） | 毎日と手動のバックアップ    | 新しい14個を超えた古いものが自動で消える                |
| コンテナ                   | アプリそのもの              | 更新のたびに作り直す。データは入っていない              |

## 公開の条件

- 名前を選ぶだけで更新できるので、**社内ネットワークからだけ**届くようにします。サーバーのファイアウォールで、ポートへの接続元を社内の範囲に絞ってください
- インターネットに公開しません
- 前に別のサーバー（リバースプロキシ）を置く場合は、`Host` ヘッダーをそのまま渡してください。書き換えると、他サイトからの書き込みを止める確認で、すべての保存が拒否されます

## 初回の起動

必要なもの：Docker（Compose を含む）、Git、このリポジトリを取得できる権限。

```sh
git clone https://github.com/shishoh0814/project-board.git
cd project-board
mkdir -p backups
# コンテナは uid 1000 で動くので、バックアップのフォルダに書き込めるようにする
sudo chown 1000:1000 backups
docker compose up -d --build
docker compose ps   # STATUS が healthy になるまで、1分ほど待つ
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

起動したら、ブラウザで開き、メンバー管理の画面で最初の1人を登録します。最初の1人は自動的に更新する人になります。そのあとの使い方は [使い方](user-guide.md) を見てください。

## ふだんの確認

| いつ                | 何を確かめるか                           | コマンド・方法             |
| ------------------- | ---------------------------------------- | -------------------------- |
| 週に1回（会議の前） | 状態が healthy か                        | `docker compose ps`        |
| 週に1回             | 昨日の日付のバックアップがあるか         | `ls -l backups/`           |
| 月に1回             | ディスクの空き                           | `df -h`                    |
| 月に1回             | バックアップを別の保存先にも置けているか | 別の保存先を見る           |
| 半年に1回           | 復元の練習（[復元の練習](#復元の練習)）  | 本番とは別のフォルダで試す |

```sh
docker compose ps        # STATUS が healthy なら正常。昨日以降のバックアップがないと unhealthy になる
docker compose logs app  # エラーの確認
docker compose logs --since 24h app   # 直近1日分だけ見る
```

ブラウザで `http://サーバー:ポート/api/health` を開いても確かめられます。`{"ok":true}` なら正常です。

## 更新（新しい版を入れる）

GitHub で、入れる版の検査（GitHub Actions）が成功していることを先に確かめます。会議の最中など、使われている時間は避けます。

```mermaid
flowchart LR
    a["1. 今のデータを<br/>手動でバックアップ"] --> b["2. git pull で<br/>新しい版を取得"] --> c["3. 作り直して起動"] --> d["4. healthy と<br/>画面を確かめる"]
    d -->|"おかしい"| r["更新を取り消す"]
```

```sh
docker compose exec app node .output/server/backup.mjs   # 1. 念のため今のデータを保存する
git log -1 --oneline                                      #    戻すときのため、今の版を控えておく
git pull                                                  # 2.
docker compose up -d --build                              # 3.
docker compose ps                                         # 4. healthy になるまで待つ
docker compose logs --since 10m app
```

最後にブラウザで週次報告の画面を開き、今週の報告が表示されることを確かめます。

DB の形の変更（マイグレーション）は、起動時に自動で当たります。新しい版にマイグレーションがあるかは、`git diff 控えた版 HEAD --stat -- server/db/migrations` で分かります。

Claude Code を使う場合は、`/release` でこの手順を順に進められます。push と配置の前には、毎回確認を求めます。

## 更新を取り消す

新しい版で問題が出たときに、前の版に戻す手順です。**DB の形が変わった版から戻すときは、必ず先に DB を復元します**。古い版を新しい形の DB の上で動かすと、正しく動かないことがあります。

```mermaid
flowchart TB
    s["問題が出た"] --> stop["アプリを止める"]
    stop --> q{"新しい版に<br/>マイグレーションが<br/>あった？"}
    q -->|"あった"| rs["更新の前に取った<br/>manual-日時.db から復元"]
    q -->|"なかった"| co
    rs --> co["前の版に切り替える"]
    co --> up["作り直して起動"]
    up --> chk["healthy と画面を確かめる"]
```

```sh
docker compose stop app
# マイグレーションがあった場合だけ：更新の前に取ったバックアップから戻す
docker compose run --rm app node .output/server/restore.mjs /backups/manual-日時.db
git checkout 控えた版
docker compose up -d --build
docker compose ps
```

復元してから更新までの間に入力された内容は、消えます。入力した人に伝えてください。
原因を直した版ができたら、`git checkout main` で元のブランチに戻してから、[更新](#更新新しい版を入れる) の手順で入れ直します。

## バックアップ

- 毎日3時（日本時間）に `backups/board-YYYY-MM-DD.db` を作ります。起動したときにその日の分がなければ、その場で作ります
- 新しい順に14個を残し、古いものは自動で消します
- DB 本体は Docker のボリューム `board-data` にあります。**バックアップは別のディスクか別のサーバーに置いてください**。同じディスクだと、ディスクの故障で両方なくなります
- 今すぐ取る場合：`docker compose exec app node .output/server/backup.mjs`。`manual-日時.db` という別の名前で保存し、毎日の分は上書きしません。手動の分も新しい14個を残します
- 状態が unhealthy になったら、`docker compose logs app` でバックアップの失敗を確かめ、保存先のフォルダに書き込めるか見直してください

別のサーバーにも置く場合の例です（サーバーの cron などで、3時より後に毎日実行します）。送り先は、配置先の表の「バックアップ保存先」に合わせて書き換えます。

```sh
rsync -a backups/ 送り先のサーバー:/保存先/project-board/
```

## 復元

DB を、バックアップを取った時点の状態に戻します。**その時点より後に入力された内容は消えます**。

```mermaid
flowchart LR
    a["1. アプリを止める"] --> b["2. 戻したい日の<br/>ファイルを指定して復元"] --> c["3. アプリを起動して<br/>画面で確かめる"]
    b -.->|"自動で"| keep["置き換える前の DB を<br/>before-restore-日時 として残す"]
```

1. アプリを止めます。動いたままだと、復元のコマンドは何もせずに終わります

   ```sh
   docker compose stop app
   ls -l backups/   # 戻したい日のファイル名を確かめる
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
docker compose run --rm app ls /data          # before-restore のファイル名を確かめる
docker compose run --rm app node .output/server/restore.mjs /data/board.db.before-restore-日時
docker compose start app
```

`before-restore` のファイルは自動では消えません。復元がうまくいったことを確かめたら、消してください。

```sh
docker compose run --rm app rm /data/board.db.before-restore-日時
```

### 復元の練習

本番のデータに触れずに、バックアップから戻せることを確かめる手順です。別のフォルダに、もう1つ案件ボードを起動します。

```sh
git clone https://github.com/shishoh0814/project-board.git ~/board-trial
cd ~/board-trial
mkdir -p backups && sudo chown 1000:1000 backups
cp 本番のフォルダ/backups/board-最新の日付.db backups/
# 本番と同じイメージを使う。--build を付けると本番のイメージが上書きされるので付けない
BOARD_PORT=3200 docker compose -p board-trial up -d
docker compose -p board-trial stop app
docker compose -p board-trial run --rm app node .output/server/restore.mjs /backups/board-最新の日付.db
docker compose -p board-trial start app
```

`http://サーバー:3200` を開き、本番と同じ案件が見えれば成功です。終わったら片付けます。

```sh
docker compose -p board-trial down -v
cd ~ && rm -rf ~/board-trial
```

## 困ったとき

| 症状                                                       | 考えられる原因                                       | どうするか                                                                                                                    |
| ---------------------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `docker compose ps` が unhealthy                           | 昨日以降のバックアップがない                         | `docker compose logs app` でバックアップのエラー（`EACCES` など）を探す。保存先の持ち主が 1000 か確かめる（`ls -ld backups`） |
| ログに `EACCES` と出る                                     | バックアップの保存先に書き込めない                   | `sudo chown 1000:1000 保存先` を実行し、`docker compose restart app`                                                          |
| 画面が開かない                                             | コンテナが止まっている、ファイアウォール             | `docker compose ps` で動いているか見る。止まっていれば `docker compose up -d`。社内から届くかも確かめる                       |
| すべての保存が「別のサイトからの更新は受け付けていません」 | 前に置いたサーバーが `Host` ヘッダーを書き換えている | リバースプロキシの設定で `Host` をそのまま渡す（[公開の条件](#公開の条件)）                                                   |
| 復元が「アプリが動いています」で止まる                     | アプリを止めていない                                 | `docker compose stop app` を実行してから、もう一度復元する                                                                    |
| 復元が「ファイルが見つかりません」で止まる                 | ファイル名やパスの誤り                               | コンテナの中から見たパス（`/backups/...`）で指定しているか確かめる                                                            |
| 起動しない（ログにマイグレーションの失敗）                 | DB の形の変更に失敗した                              | 前の版に戻し、更新の前のバックアップから復元する（[更新を取り消す](#更新を取り消す)）。ログを開発する人に渡す                 |
| ディスクがいっぱい                                         | ログやイメージがたまった                             | `docker system df` で確かめ、`docker image prune` で使っていない古いイメージを消す                                            |

どうしても直らないときは、`docker compose logs app` の出力と、いつ・何をしたかを開発する人に伝えてください。

## 止める・消す

```sh
docker compose stop        # 一時的に止める。docker compose start で再開できる
docker compose down        # 止めてコンテナを消す。データは残る
docker compose down -v     # データも消える。元に戻せないので、普段は使わない
```
