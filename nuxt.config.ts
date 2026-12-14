export default defineNuxtConfig({
  modules: ["@nuxt/ui", "@nuxt/eslint"],
  css: ["~/assets/css/main.css"],
  compatibilityDate: "2026-12-14",
  devtools: { enabled: true },
  app: { head: { htmlAttrs: { lang: "ja" }, title: "案件ボード" } },
  // 社内ネットワークで完結させるため、外部のフォント配信は使わない
  ui: { fonts: false },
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
  eslint: {
    config: {
      // 型情報を使うルールを有効にする。整形は Oxfmt に任せる
      typescript: { tsconfigPath: "./tsconfig.json" },
      stylistic: false,
    },
  },
});
