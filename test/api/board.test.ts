import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { fetch, setup, url } from "@nuxt/test-utils/e2e";
import { beforeAll, describe, expect, it } from "vitest";

import type { Member, Project } from "../../shared/types/board";

const dbPath = join(mkdtempSync(join(tmpdir(), "board-test-")), "board.db");

async function call(method: string, path: string, body?: unknown, headers = {}) {
  const response = await fetch(path, {
    method,
    headers: { "content-type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result: unknown = await response.json();
  return { status: response.status, headers: response.headers, body: result };
}

describe("案件ボード API", async () => {
  await setup({
    rootDir: resolve(import.meta.dirname, "../.."),
    browser: false,
    env: { NUXT_DB_PATH: dbPath, NUXT_MIGRATIONS_DIR: resolve("server/db/migrations") },
  });

  let editor: Member;
  let viewer: Member;
  let cookie: Record<string, string>;
  const projectInput = () => ({
    name: "販売管理",
    startDate: "2026-12-01",
    endDate: "2027-03-31",
    ownerId: editor.id,
    assignments: [
      {
        memberId: viewer.id,
        startDate: "2026-12-01",
        endDate: "2026-12-31",
        allocationPercent: 50,
      },
    ],
    milestones: [{ name: "リリース", date: "2027-03-20" }],
  });

  beforeAll(async () => {
    // 最初の1人だけは更新者を選ばずに登録できる
    const first = await call("POST", "/api/members", {
      name: "佐藤",
      isEditor: true,
      isActive: true,
    });
    expect(first.status).toBe(201);
    editor = first.body as Member;

    const session = await call("PUT", "/api/session", { memberId: editor.id });
    cookie = { cookie: (session.headers.get("set-cookie") ?? "").split(";")[0] ?? "" };

    const second = await call(
      "POST",
      "/api/members",
      { name: "鈴木", isEditor: false, isActive: true },
      cookie,
    );
    viewer = second.body as Member;
  });

  it("名前を選ばない更新と、更新者ではない人の選択を拒否する", async () => {
    expect((await call("POST", "/api/projects", projectInput())).status).toBe(403);
    expect((await call("PUT", "/api/session", { memberId: viewer.id })).status).toBe(404);
    const member = { name: "田中", isEditor: true, isActive: true };
    expect((await call("POST", "/api/members", member)).status).toBe(403);
  });

  it("案件をアサイン・節目ごと登録し、更新できる", async () => {
    const created = await call("POST", "/api/projects", projectInput(), cookie);
    expect(created.status).toBe(201);
    const project = created.body as Project;
    expect(project).toMatchObject({ version: 1, updatedBy: editor.id });
    expect(project.assignments).toHaveLength(1);
    expect(project.milestones).toHaveLength(1);

    const path = `/api/projects/${project.id}`;
    const update = { ...projectInput(), name: "販売管理 v2", assignments: [], version: 1 };
    const updated = await call("PUT", path, update, cookie);
    expect(updated.body).toMatchObject({ name: "販売管理 v2", version: 2, assignments: [] });
  });

  it("古い内容での保存は 409 になり、先の更新を消さない", async () => {
    const { body } = await call("POST", "/api/projects", projectInput(), cookie);
    const path = `/api/projects/${(body as Project).id}`;
    const first = { ...projectInput(), name: "先の更新", version: 1 };
    const second = { ...projectInput(), name: "後の更新", version: 1 };
    expect((await call("PUT", path, first, cookie)).status).toBe(200);
    expect((await call("PUT", path, second, cookie)).status).toBe(409);
    expect((await call("GET", path)).body).toMatchObject({ name: "先の更新", version: 2 });
  });

  it("日付の逆転と存在しないメンバーを 422 で拒否する", async () => {
    const reversed = { ...projectInput(), endDate: "2026-11-30" };
    const response = await call("POST", "/api/projects", reversed, cookie);
    expect(response.status).toBe(422);
    expect(response.body).toMatchObject({ message: "終了日は開始日以降にしてください" });
    const unknown = { ...projectInput(), ownerId: 9999 };
    expect((await call("POST", "/api/projects", unknown, cookie)).status).toBe(422);
  });

  it("他サイトからの書き込みを拒否し、同じサイトからは受け付ける", async () => {
    const evil = { ...cookie, origin: "http://evil.example" };
    expect((await call("POST", "/api/projects", projectInput(), evil)).status).toBe(403);
    const same = { ...cookie, origin: new URL(url("/")).origin };
    expect((await call("POST", "/api/projects", projectInput(), same)).status).toBe(201);
  });

  it("最後の更新者は外せない", async () => {
    const input = { name: editor.name, isEditor: false, isActive: true, version: editor.version };
    expect((await call("PUT", `/api/members/${editor.id}`, input, cookie)).status).toBe(422);
  });

  it("週次報告は月曜日の日付だけで取得できる", async () => {
    expect((await call("GET", "/api/reports?week=2026-12-14")).body).toEqual([]);
    expect((await call("GET", "/api/reports?week=2026-12-15")).status).toBe(422);
  });
});
