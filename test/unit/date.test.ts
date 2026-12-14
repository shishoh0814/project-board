import { describe, expect, it } from "vitest";

import {
  addDays,
  addMonths,
  diffDays,
  formatMonthDay,
  isValidDate,
  monthStartOf,
  todayInTokyo,
  weekStartOf,
} from "../../shared/utils/date";

describe("日付の計算", () => {
  it("実在しない日付を見分ける", () => {
    expect(isValidDate("2028-02-29")).toBe(true);
    expect(isValidDate("2026-02-29")).toBe(false);
    expect(isValidDate("2026-2-1")).toBe(false);
  });

  it("日本時間で今日を求める", () => {
    expect(todayInTokyo(new Date("2026-12-14T14:59:59Z"))).toBe("2026-12-14");
    expect(todayInTokyo(new Date("2026-12-14T15:00:00Z"))).toBe("2026-12-15");
  });

  it("週は月曜始まりで、年をまたいでも正しい", () => {
    expect(weekStartOf("2026-12-14")).toBe("2026-12-14");
    expect(weekStartOf("2026-12-20")).toBe("2026-12-14");
    expect(weekStartOf("2027-01-01")).toBe("2026-12-28");
  });

  it("日と月を足し引きする", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(diffDays("2026-12-28", "2027-01-04")).toBe(7);
    expect(monthStartOf("2026-12-14")).toBe("2026-12-01");
    expect(addMonths("2026-12-01", 1)).toBe("2027-01-01");
    expect(addMonths("2026-01-01", -1)).toBe("2025-12-01");
  });

  it("月日を短く表示する", () => {
    expect(formatMonthDay("2026-01-05")).toBe("1/5");
  });
});
