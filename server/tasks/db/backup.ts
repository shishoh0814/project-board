import { createBackup } from "../../db/backup";

export default defineTask({
  meta: { name: "db:backup", description: "DB をバックアップし、古いものを消す" },
  async run() {
    const path = await createBackup(useDatabaseClient(), backupDir(), "daily");
    console.info(`バックアップを作成しました：${path}`);
    return { result: path };
  },
});
