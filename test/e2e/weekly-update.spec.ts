import { expect, test, type Browser, type Page } from "@playwright/test";

import type { Member, Project } from "../../shared/types/board";
import { addDays, todayInTokyo, weekStartOf } from "../../shared/utils/date";

const week = weekStartOf(todayInTokyo());
const people = ["担当一郎", "担当二郎", "担当三郎", "担当四郎", "担当五郎"];
const projectName = (person: string) => `${person}の案件`;

/** 担当者ごとに別のブラウザとして開き、自分の名前を選ぶ */
async function openAs(browser: Browser, name: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/update", { waitUntil: "networkidle" });
  await page.getByRole("combobox", { name: "更新する人の名前" }).click();
  await page.getByRole("option", { name }).click();
  return page;
}
const card = (page: Page, person: string) =>
  page.getByRole("group", { name: projectName(person), exact: true });

test.beforeAll(async ({ playwright, baseURL }) => {
  const api = await playwright.request.newContext({ baseURL });
  const members = (await (await api.get("/api/members")).json()) as Member[];
  const existing = members.find((member) => member.isEditor && member.isActive);
  if (existing) await api.put("/api/session", { data: { memberId: existing.id } });

  for (const name of people) {
    const response = await api.post("/api/members", {
      data: { name, isEditor: true, isActive: true },
    });
    const member = (await response.json()) as Member;
    await api.put("/api/session", { data: { memberId: member.id } });
    const created = await api.post("/api/projects", {
      data: {
        name: projectName(name),
        startDate: addDays(week, -28),
        endDate: addDays(week, 28),
        ownerId: member.id,
      },
    });
    const project = (await created.json()) as Project;
    const report = await api.put("/api/reports", {
      data: {
        projectId: project.id,
        weekStart: addDays(week, -7),
        status: "at_risk",
        progressPercent: 40,
        comment: `${name}の先週`,
        version: null,
      },
    });
    expect(report.ok()).toBe(true);
  }
  await api.dispose();
});

test("5人がそれぞれ更新し、報告画面に全員分が出る", async ({ browser, page }) => {
  for (const [index, person] of people.entries()) {
    const own = await openAs(browser, person);
    const form = card(own, person);
    await expect(form).toContainText("未更新");
    await expect(own.getByRole("main").getByRole("group", { name: /の案件$/ })).toHaveCount(1);

    // 状態と進捗率は前回の値が入り、コメントは横に出るだけ
    await expect(form.getByRole("radio", { name: "注意" })).toBeChecked();
    await expect(form.getByLabel("進捗率")).toHaveValue("40");
    await expect(form.getByLabel("今週の一言コメント")).toHaveValue("");
    await expect(form).toContainText(`${person}の先週`);

    await form.getByText("順調", { exact: true }).click();
    await form.getByLabel("進捗率").fill(String(50 + index));
    await form.getByLabel("今週の一言コメント").fill(`${person}の今週`);
    await form.getByRole("button", { name: "保存する" }).click();
    await expect(form).toContainText(/更新済み .*担当/);
    await own.context().close();
  }

  await page.goto("/");
  for (const [index, person] of people.entries()) {
    const row = page
      .getByRole("main")
      .getByRole("listitem")
      .filter({ hasText: projectName(person) });
    await expect(row).toContainText("順調");
    await expect(row).toContainText(`${50 + index}%`);
    await expect(row).toContainText(`${person}の今週`);
  }

  // 過去の週には、当時の内容が残っている
  await page.goto(`/?week=${addDays(week, -7)}`);
  await expect(page.getByText("担当一郎の先週")).toBeVisible();
  await expect(page.getByText("担当一郎の今週")).toBeHidden();
});

test("同じ案件を2人が更新すると後の人に知らせ、ほかの案件の入力は残す", async ({ browser }) => {
  const [first, second] = [people[0] ?? "", people[1] ?? ""];
  const early = await openAs(browser, first);
  const late = await openAs(browser, second);
  await late.getByRole("switch", { name: "全員の案件" }).click();
  await expect(card(late, first)).toBeVisible();

  await card(early, first).getByLabel("今週の一言コメント").fill("先に保存");
  await card(early, first).getByRole("button", { name: "保存する" }).click();
  await expect(card(early, first)).toContainText("更新済み");

  await card(late, second).getByLabel("今週の一言コメント").fill("書きかけ");
  await card(late, first).getByLabel("今週の一言コメント").fill("後から保存");
  await card(late, first).getByRole("button", { name: "保存する" }).click();
  await expect(card(late, first)).toContainText("他の人が先に更新したため、保存していません");
  await expect(card(late, first).getByLabel("今週の一言コメント")).toHaveValue("後から保存");

  await card(late, first).getByRole("button", { name: "最新の内容を読み込む" }).click();
  await expect(card(late, first).getByLabel("今週の一言コメント")).toHaveValue("先に保存");
  await expect(card(late, second).getByLabel("今週の一言コメント")).toHaveValue("書きかけ");

  // 書きかけのまま週を切り替えようとすると確認が出て、断れば入力が残る
  let asked = "";
  late.once("dialog", (dialog) => {
    asked = dialog.message();
    void dialog.dismiss();
  });
  await late.getByRole("button", { name: "前の週" }).click();
  await expect.poll(() => asked).toContain("保存していない変更があります");
  await expect(card(late, second).getByLabel("今週の一言コメント")).toHaveValue("書きかけ");
});

test("書きかけのまま翌週になっても入力が残り、離れるときは確認する", async ({ browser }) => {
  const person = people[2] ?? "";
  const page = await openAs(browser, person);
  await page.clock.install({ time: new Date() });
  await page.reload({ waitUntil: "networkidle" });
  const comment = card(page, person).getByLabel("今週の一言コメント");
  await comment.fill("金曜の書きかけ");
  await expect(page).toHaveURL(new RegExp(`week=${week}`));

  await page.clock.fastForward(7 * 24 * 60 * 60 * 1000);
  await expect(page.getByText("過去の週を表示しています")).toBeVisible();
  await expect(comment).toHaveValue("金曜の書きかけ");

  const asked: string[] = [];
  page.on("dialog", (dialog) => {
    asked.push(dialog.type());
    void dialog.dismiss();
  });
  await page.getByRole("link", { name: "人別" }).click();
  await expect.poll(() => asked).toEqual(["confirm"]);
  await page.evaluate(() => {
    location.reload();
  });
  await expect.poll(() => asked).toEqual(["confirm", "beforeunload"]);
  await expect(comment).toHaveValue("金曜の書きかけ");

  // 元の週の報告として保存できる
  await card(page, person).getByRole("button", { name: "保存する" }).click();
  await expect(card(page, person)).toContainText("更新済み");
  await page.goto(`/?week=${week}`);
  await expect(page.getByText("金曜の書きかけ")).toBeVisible();
});
