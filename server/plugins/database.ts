import { closeDatabase, useDatabase } from "../utils/database";

// 起動時に接続し、マイグレーションの失敗を最初のアクセスまで持ち越さない
export default defineNitroPlugin((nitro) => {
  useDatabase();
  nitro.hooks.hook("close", closeDatabase);
});
