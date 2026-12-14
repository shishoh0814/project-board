import { expect, test } from "@playwright/test";

import { addDays, todayInTokyo } from "../../shared/utils/date";

test("最初のメンバー登録から、案件が報告画面と人別画面に出るまで", async ({ page, context }) => {
  const today = todayInTokyo();
  const endDate = addDays(today, 60);

  await page.goto("/settings", { waitUntil: "networkidle" });
  await page.getByLabel("追加する人の名前").fill("佐藤");
  await page.getByRole("button", { name: "メンバーを追加" }).click();
  await expect(page.getByText("（自分）")).toBeVisible();

  await page.getByRole("link", { name: "案件を追加" }).click();
  await page.getByLabel("案件名").fill("販売管理");
  await page.getByRole("button", { name: "保存する" }).click();
  await expect(page.getByText("日付を正しく入力してください")).toBeVisible();

  await page.getByLabel("終了日").fill(endDate);
  await page.getByRole("button", { name: "人を追加" }).click();
  await page.getByRole("combobox", { name: "名前", exact: true }).click();
  await page.getByRole("option", { name: "佐藤" }).click();
  await page.getByLabel("稼働率").fill("60");
  await page.getByLabel("アサインの終了日").fill(addDays(endDate, 1));
  await expect(page.getByText("案件の期間からはみ出しています")).toBeVisible();
  await page.getByRole("button", { name: "節目を追加" }).click();
  await page.getByLabel("節目の名前").fill("リリース");
  await page.getByRole("button", { name: "保存する" }).click();

  await expect(page.getByRole("heading", { name: "週次報告" })).toBeVisible();
  const row = page.getByRole("main").getByRole("listitem").filter({ hasText: "販売管理" });
  await expect(row).toContainText("佐藤 60%");
  await expect(row).toContainText("リリース");
  await expect(row).toContainText("未更新");

  await page.getByRole("link", { name: "人別" }).click();
  await expect(page.getByRole("link", { name: "60% 販売管理" })).toBeVisible();

  // 2つの画面で同じ案件を開き、後から保存した側に知らせる
  await page.getByRole("link", { name: "60% 販売管理" }).click();
  await expect(page.getByLabel("案件名")).toHaveValue("販売管理");
  const other = await context.newPage();
  await other.goto(page.url(), { waitUntil: "networkidle" });
  await other.getByLabel("案件名").fill("販売管理 刷新");
  await other.getByRole("button", { name: "保存する" }).click();
  await expect(other.getByRole("heading", { name: "販売管理 刷新" })).toBeVisible();

  await page.getByLabel("案件名").fill("別の名前");
  await page.getByRole("button", { name: "保存する" }).click();
  await expect(page.getByText("他の人が先に更新したため、保存していません")).toBeVisible();
  await expect(page.getByLabel("案件名")).toHaveValue("別の名前");
  await page.getByRole("button", { name: "最新の内容を読み込む" }).click();
  await expect(page.getByLabel("案件名")).toHaveValue("販売管理 刷新");

  // アーカイブすると報告画面から消え、メンバー管理の画面から戻せる
  await page.getByRole("switch", { name: /アーカイブする/ }).click();
  await page.getByRole("button", { name: "保存する" }).click();
  await expect(page.getByText("保存しました", { exact: true }).first()).toBeVisible();
  await page.getByRole("link", { name: "週次報告", exact: true }).click();
  await expect(page.getByText("案件がまだありません")).toBeVisible();
  await page.getByRole("link", { name: "メンバー管理" }).click();
  await expect(page.getByRole("link", { name: "販売管理 刷新" })).toBeVisible();
});
