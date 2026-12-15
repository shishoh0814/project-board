export default defineNuxtConfig({
  modules: ["@nuxt/ui", "@nuxt/eslint"],
  components: [{ path: "~/components", pathPrefix: false }],
  css: ["~/assets/css/main.css"],
  compatibilityDate: "2026-12-14",
  devtools: { enabled: true },
  app: { head: { htmlAttrs: { lang: "ja" }, title: "案件ボード" } },
  // 社内ネットワークで完結させるため、外部のフォント配信は使わない
  ui: { fonts: false, colorMode: false },
  icon: { clientBundle: { scan: true } },
  typescript: {
    strict: true,
    tsConfig: { compilerOptions: { noUncheckedIndexedAccess: true } },
    // アプリ本体に含まれない設定ファイルとテストも型チェックの対象にする
    nodeTsConfig: {
      include: [
        "../*.config.ts",
        "../scripts/**/*",
        "../test/unit/**/*",
        "../test/api/**/*",
        "../test/e2e/**/*",
      ],
    },
  },
  runtimeConfig: {
    // 本番では NUXT_DB_PATH、NUXT_MIGRATIONS_DIR、NUXT_BACKUP_DIR で上書きする
    dbPath: ".data/board.db",
    migrationsDir: "server/db/migrations",
    // 空なら DB と同じフォルダの backups
    backupDir: "",
  },
  nitro: {
    experimental: { tasks: true },
    // 時刻はサーバーの時間帯で決まる。コンテナでは TZ=Asia/Tokyo にしている
    scheduledTasks: { "0 3 * * *": ["db:backup"] },
  },
  eslint: {
    config: {
      // 型情報を使うルールを有効にする。整形は Oxfmt に任せる
      typescript: { tsconfigPath: "./tsconfig.json" },
      stylistic: false,
    },
  },
});
