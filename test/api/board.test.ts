import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { fetch, setup, url } from "@nuxt/test-utils/e2e";
import { beforeAll, describe, expect, it } from "vitest";

import type { Member, Project, WeeklyReports } from "../../shared/types/board";
import { addDays, todayInTokyo, weekStartOf } from "../../shared/utils/date";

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
    expect((await call("GET", "/api/reports?week=2026-12-14")).body).toEqual({
      week: "2026-12-14",
      reports: [],
      previous: [],
    });
    expect((await call("GET", "/api/reports?week=2026-12-15")).status).toBe(422);
  });

  describe("週次報告の保存", () => {
    const week = weekStartOf(todayInTokyo());
    const input = (projectId: number, weekStart = week) => ({
      projectId,
      weekStart,
      status: "on_track",
      progressPercent: 30,
      comment: "順調です",
      version: null as number | null,
    });
    const put = (body: unknown, headers = cookie) => call("PUT", "/api/reports", body, headers);
    const list = async (weekStart: string) =>
      (await call("GET", `/api/reports?week=${weekStart}`)).body as WeeklyReports;
    const addProject = async () =>
      ((await call("POST", "/api/projects", projectInput(), cookie)).body as Project).id;

    it("新しく保存し、続けて直せる", async () => {
      const id = await addProject();
      const created = await put(input(id));
      expect(created.status).toBe(200);
      expect(created.body).toMatchObject({ version: 1, updatedBy: editor.id });
      const updated = await put({ ...input(id), progressPercent: 45, version: 1 });
      expect(updated.body).toMatchObject({ version: 2, progressPercent: 45 });
      expect((await list(week)).reports.filter((item) => item.projectId === id)).toHaveLength(1);
    });

    it("同じ週に2人が保存すると、後の人は 409 になり先の内容が残る", async () => {
      const id = await addProject();
      expect((await put({ ...input(id), comment: "先" })).status).toBe(200);
      expect((await put({ ...input(id), comment: "後" })).status).toBe(409);
      expect((await put({ ...input(id), comment: "先の直し", version: 1 })).status).toBe(200);
      expect((await put({ ...input(id), comment: "後の直し", version: 1 })).status).toBe(409);
      const saved = (await list(week)).reports.find((item) => item.projectId === id);
      expect(saved).toMatchObject({ comment: "先の直し", version: 2 });
    });

    it("前週の報告がなくても、直近の報告を返す", async () => {
      const id = await addProject();
      await put({ ...input(id, addDays(week, -28)), comment: "古い" });
      await put({ ...input(id, addDays(week, -21)), comment: "直近" });
      await put({ ...input(id), comment: "今週" });
      const previous = (await list(week)).previous.filter((item) => item.projectId === id);
      expect(previous).toMatchObject([{ comment: "直近", weekStart: addDays(week, -21) }]);
    });

    it("過去の週の報告を後から直しても、今週の報告は変わらない", async () => {
      const id = await addProject();
      const lastWeek = addDays(week, -7);
      await put({ ...input(id, lastWeek), comment: "先週" });
      await put({ ...input(id), comment: "今週" });
      const fixed = await put({ ...input(id, lastWeek), comment: "先週の訂正", version: 1 });
      expect(fixed.body).toMatchObject({ comment: "先週の訂正", version: 2 });
      const current = (await list(week)).reports.find((item) => item.projectId === id);
      expect(current).toMatchObject({ comment: "今週", version: 1 });
    });

    it("名前の未選択、先の週、範囲外の値、ない案件を拒否する", async () => {
      const id = await addProject();
      expect((await put(input(id), {})).status).toBe(403);
      expect((await put(input(id, addDays(week, 7)))).status).toBe(422);
      expect((await put(input(id, addDays(week, 1)))).status).toBe(422);
      expect((await put({ ...input(id), progressPercent: 101 })).status).toBe(422);
      expect((await put({ ...input(id), status: undefined })).status).toBe(422);
      expect((await put({ ...input(id), comment: "あ".repeat(501) })).status).toBe(422);
      expect((await put(input(9999))).status).toBe(404);
    });
  });
});
