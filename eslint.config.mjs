// @ts-check
import withNuxt from "./.nuxt/eslint.config.mjs";

export default withNuxt({
  name: "project/rules",
  files: ["**/*.ts", "**/*.vue"],
  rules: {
    // 数値を文字列へ埋め込むのは安全なので許可する
    "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
    // Vue のイベントでは async 関数を渡すのが普通なので、引数・属性の検査だけ外す
    "@typescript-eslint/no-misused-promises": ["error", { checksVoidReturn: false }],
  },
}).override("nuxt/vue/rules", {
  rules: {
    // 整形の担当は Oxfmt
    "vue/html-self-closing": "off",
    "vue/max-attributes-per-line": "off",
    "vue/singleline-html-element-content-newline": "off",
    "vue/html-indent": "off",
    "vue/html-closing-bracket-newline": "off",
    // 任意 props は undefined を許す書き方に統一する
    "vue/require-default-prop": "off",
  },
});
