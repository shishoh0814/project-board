import { dirname, join } from "node:path";

import { connectDatabase } from "../db/connect";

let connection: ReturnType<typeof connectDatabase> | undefined;

function connect() {
  if (!connection) {
    const config = useRuntimeConfig();
    connection = connectDatabase(config.dbPath, config.migrationsDir);
  }
  return connection;
}

export function useDatabase() {
  return connect().db;
}

/** バックアップに使う、better-sqlite3 の接続 */
export function useDatabaseClient() {
  return connect().client;
}

/** 指定がなければ、DB と同じフォルダの backups に置く */
export function backupDir() {
  const config = useRuntimeConfig();
  return config.backupDir || join(dirname(config.dbPath), "backups");
}

export function closeDatabase() {
  connection?.client.close();
  connection = undefined;
}
