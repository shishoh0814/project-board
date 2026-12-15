# 案件ボード。ビルド用と実行用の2段に分け、実行用にはビルド結果だけを入れる
FROM node:26-bookworm-slim AS build
WORKDIR /app
# コンテナ内では Git のコミット時検査を入れない
ENV LEFTHOOK=0 NUXT_TELEMETRY_DISABLED=1
RUN npm install --global pnpm@12.18.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .nuxtrc ./
RUN pnpm install --frozen-lockfile --ignore-scripts
COPY . .
RUN pnpm exec nuxt prepare \
  && pnpm build \
  && pnpm exec esbuild scripts/backup.ts scripts/restore.ts --bundle --platform=node \
    --format=esm --external:better-sqlite3 --out-extension:.js=.mjs --outdir=.output/server

FROM node:26-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production \
    TZ=Asia/Tokyo \
    PORT=3000 \
    NUXT_DB_PATH=/data/board.db \
    NUXT_MIGRATIONS_DIR=/app/migrations \
    NUXT_BACKUP_DIR=/backups \
    NUXT_TELEMETRY_DISABLED=1
COPY --from=build /app/.output ./.output
COPY --from=build /app/server/db/migrations ./migrations
RUN mkdir -p /data /backups && chown node:node /data /backups
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD ["node", "-e", "fetch('http://localhost:3000/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", ".output/server/index.mjs"]
