import { connectDatabase } from "../db/connect";

let connection: ReturnType<typeof connectDatabase> | undefined;

export function useDatabase() {
  if (!connection) {
    const config = useRuntimeConfig();
    connection = connectDatabase(config.dbPath, config.migrationsDir);
  }
  return connection.db;
}

export function closeDatabase() {
  connection?.client.close();
  connection = undefined;
}
