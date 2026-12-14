import { describe, expect, it } from "vitest";

import { projectInputSchema } from "../../shared/schemas/project";

const valid = {
  name: "販売管理",
  startDate: "2026-12-01",
  endDate: "2027-03-31",
  ownerId: 1,
};

describe("案件の入力検証", () => {
  it("名前・期間・主担当だけで登録できる", () => {
    expect(projectInputSchema.parse(valid)).toMatchObject({ assignments: [], redmineUrl: null });
  });

  it("開始日と終了日の逆転を拒否する", () => {
    expect(projectInputSchema.safeParse({ ...valid, endDate: "2026-11-30" }).success).toBe(false);
    const assignment = {
      memberId: 1,
      startDate: "2026-12-10",
      endDate: "2026-12-09",
      allocationPercent: 50,
    };
    expect(projectInputSchema.safeParse({ ...valid, assignments: [assignment] }).success).toBe(
      false,
    );
  });

  it.each([0, 101, 50.5])("稼働率 %s を拒否する", (allocationPercent) => {
    const assignment = { memberId: 1, startDate: "2026-12-01", endDate: "2026-12-02" };
    expect(
      projectInputSchema.safeParse({
        ...valid,
        assignments: [{ ...assignment, allocationPercent }],
      }).success,
    ).toBe(false);
  });

  it("リンクは http / https だけを受け付け、空欄は未設定にする", () => {
    expect(
      projectInputSchema.safeParse({ ...valid, githubUrl: "javascript:alert(1)" }).success,
    ).toBe(false);
    expect(projectInputSchema.parse({ ...valid, githubUrl: "" }).githubUrl).toBeNull();
    expect(
      projectInputSchema.parse({ ...valid, redmineUrl: "http://redmine.local/projects/a" })
        .redmineUrl,
    ).toBe("http://redmine.local/projects/a");
  });
});

it("人を選んでいないときは日本語で伝える", () => {
  const result = projectInputSchema.safeParse({ ...valid, ownerId: undefined });
  expect(result.error?.issues[0]?.message).toBe("選んでください");
});
