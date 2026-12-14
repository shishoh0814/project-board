import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { expect, it } from "vitest";

import { connectDatabase } from "../../server/db/connect";
import { createProject, listProjects } from "../../server/db/projects";
import { members } from "../../server/db/schema";
import { projectInputSchema } from "../../shared/schemas/project";

it("合計100%を超えるアサインも保存でき、DB を開き直しても残る", () => {
  const path = join(mkdtempSync(join(tmpdir(), "board-unit-")), "board.db");
  const first = connectDatabase(path, "server/db/migrations");
  const member = first.db
    .insert(members)
    .values({ name: "佐藤", isEditor: true })
    .returning()
    .get();
  const period = { startDate: "2026-12-01", endDate: "2026-12-31" };
  for (const name of ["案件A", "案件B"]) {
    const assignments = [{ ...period, memberId: member.id, allocationPercent: 60 }];
    const input = projectInputSchema.parse({ ...period, name, ownerId: member.id, assignments });
    expect(createProject(first.db, input, member.id).ok).toBe(true);
  }
  first.client.close();

  const second = connectDatabase(path, "server/db/migrations");
  expect(listProjects(second.db).map(({ name }) => name)).toEqual(["案件A", "案件B"]);
  second.client.close();
});
