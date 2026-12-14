import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime";
import { getQuery } from "h3";
import { describe, expect, it } from "vitest";
import { ref } from "vue";

import type { Project, WeeklyReport } from "#shared/types/board";
import App from "~/app.vue";

mockNuxtImport("useToday", () => () => ref("2026-12-14"));
mockNuxtImport("useTodayClock", () => () => undefined);

const period = { startDate: "2026-12-01", endDate: "2026-12-31" };
const project = (id: number, name: string, isArchived = false): Project => ({
  ...period,
  id,
  name,
  ownerId: 1,
  redmineUrl: null,
  githubUrl: null,
  isArchived,
  version: 1,
  updatedAt: "2026-12-14T00:00:00Z",
  updatedBy: 1,
  assignments: [{ ...period, id, memberId: 1, allocationPercent: 60 }],
  milestones: [],
});
const report = (
  projectId: number,
  weekStart: string,
  status: WeeklyReport["status"],
  comment: string,
): WeeklyReport => ({
  id: projectId,
  projectId,
  weekStart,
  status,
  progressPercent: 40,
  comment,
  version: 1,
  updatedAt: "2026-12-14T00:00:00Z",
  updatedBy: 1,
});
const reports = [
  report(1, "2026-12-14", "delayed", "今週の状況"),
  report(1, "2026-12-07", "on_track", "先週の状況"),
  report(3, "2026-12-07", "at_risk", "終了前の状況"),
];

registerEndpoint("/api/members", () => [
  { id: 1, name: "佐藤", isEditor: true, isActive: true, version: 1 },
]);
registerEndpoint("/api/session", () => ({ memberId: 1 }));
registerEndpoint("/api/projects", () => [
  project(1, "案件A"),
  project(2, "案件B"),
  project(3, "終わった案件", true),
]);
registerEndpoint("/api/reports", (event) => {
  const { week } = getQuery<{ week: string }>(event);
  return {
    week,
    reports: reports.filter((item) => item.weekStart === week),
    previous: reports.filter((item) => item.weekStart < week),
  };
});

async function textOf(route: string, expected: string) {
  const app = await mountSuspended(App, { route });
  await expect.poll(() => app.text()).toContain(expected);
  return app.text();
}

describe("週次報告", () => {
  it("今週の状態・進捗・コメントを文字で表示する", async () => {
    const text = await textOf("/", "今週の状況");
    expect(text).toContain("遅延1");
    expect(text).toContain("未更新1");
    expect(text).toContain("40%");
    expect(text).toContain("佐藤 60%");
    expect(text).not.toContain("先週の状況");
    expect(text).not.toContain("終わった案件");
  });

  it("過去の週は当時の報告を表示し、アーカイブ済みの案件も残す", async () => {
    const text = await textOf("/?week=2026-12-07", "先週の状況");
    expect(text).not.toContain("今週の状況");
    expect(text).toContain("終わった案件");
  });
});

it("人別の画面で合計100%の超過を知らせる", async () => {
  const text = await textOf("/members", "120%");
  expect(text).toContain("超過");
});

describe("週次更新", () => {
  it("主担当の案件だけを出し、前回のコメントは横に表示するだけにする", async () => {
    const text = await textOf("/update", "案件A");
    expect(text).toContain("前回の報告（12/7 の週）");
    expect(text).toContain("先週の状況");
    expect(text).toContain("2件中 1件 更新済み");
    expect(text).not.toContain("終わった案件");
  });

  it("一度も報告がない案件は、状態を未選択、進捗率を0にする", async () => {
    const app = await mountSuspended(App, { route: "/update" });
    await expect.poll(() => app.text()).toContain("案件B");
    const card = app.get('[aria-label="案件B"]');
    expect(card.get<HTMLInputElement>('input[type="number"]').element.value).toBe("0");
    expect(card.findAll('[role="radio"]')).toHaveLength(3);
    expect(card.findAll('[role="radio"][aria-checked="true"]')).toHaveLength(0);
  });

  it("先の週は入力欄を出さない", async () => {
    const text = await textOf("/update?week=2026-12-21", "先の週はまだ更新できません");
    expect(text).not.toContain("案件A");
  });
});
