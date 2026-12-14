import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { defineConfig } from "@playwright/test";

const port = 3100;

/** 本番用にビルドしたアプリを、空の一時 DB で起動して確かめる */
export default defineConfig({
  testDir: "test/e2e",
  workers: 1,
  use: {
    baseURL: `http://localhost:${port}`,
    // 追加のダウンロードが要らないよう、Windows では標準の Edge を使う
    channel: process.platform === "win32" ? "msedge" : undefined,
    locale: "ja-JP",
    timezoneId: "Asia/Tokyo",
    viewport: { width: 1366, height: 768 },
    trace: "retain-on-failure",
  },
  webServer: {
    command: "pnpm build && node .output/server/index.mjs",
    port,
    timeout: 240_000,
    env: {
      PORT: String(port),
      NUXT_DB_PATH: join(mkdtempSync(join(tmpdir(), "board-e2e-")), "board.db"),
      NUXT_TELEMETRY_DISABLED: "1",
    },
  },
});
