import { mountSuspended } from "@nuxt/test-utils/runtime";
import { expect, it } from "vitest";

import IndexPage from "~/pages/index.vue";

it("見出しを表示する", async () => {
  const page = await mountSuspended(IndexPage);
  expect(page.text()).toContain("案件ボード");
});
