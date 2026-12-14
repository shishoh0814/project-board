import { describe, expect, it } from "vitest";

import {
  arrangeLabels,
  monthsIn,
  packLanes,
  placePeriod,
  progressWithinRange,
  rangeAround,
  weeksIn,
} from "../../shared/utils/timeline";

const period = (startDate: string, endDate: string) => ({ startDate, endDate });
const range = period("2026-12-01", "2026-12-10");

describe("タイムライン", () => {
  it("選んだ週を含む6か月を表示する", () => {
    expect(rangeAround("2026-12-14")).toEqual(period("2026-10-01", "2027-03-31"));
    expect(monthsIn(rangeAround("2026-12-14"))).toHaveLength(6);
  });

  it("期間を位置に変換し、終了日を含める", () => {
    expect(placePeriod(period("2026-12-03", "2026-12-04"), range)).toMatchObject({
      leftPercent: 20,
      widthPercent: 20,
    });
    expect(placePeriod(period("2026-12-11", "2026-12-12"), range)).toBeUndefined();
  });

  it("範囲からはみ出す期間は切り詰めて、続きがあることを示す", () => {
    expect(placePeriod(period("2026-11-01", "2027-01-01"), range)).toEqual({
      leftPercent: 0,
      widthPercent: 100,
      continuesBefore: true,
      continuesAfter: true,
    });
  });

  it("進捗は、隠れている期間を差し引いて表示する", () => {
    expect(progressWithinRange(range, range, 50)).toBe(50);
    const longer = period("2026-11-21", "2026-12-10");
    expect(progressWithinRange(longer, range, 50)).toBe(0);
    expect(progressWithinRange(longer, range, 75)).toBe(50);
    expect(progressWithinRange(longer, range, 100)).toBe(100);
  });

  it("範囲の途中から始まる週も含める", () => {
    expect(weeksIn(range).map((week) => week.startDate)).toEqual(["2026-11-30", "2026-12-07"]);
  });

  it("重なる期間だけ段を分ける", () => {
    const a = period("2026-12-01", "2026-12-05");
    const b = period("2026-12-05", "2026-12-08");
    const c = period("2026-12-06", "2026-12-09");
    expect(packLanes([c, b, a])).toEqual([[a, c], [b]]);
  });
});

describe("節目の名前の配置", () => {
  it("近い節目は段を分け、離れていれば同じ段に置く", () => {
    const rows = arrangeLabels([
      { leftPercent: 40, text: "12/17 設計完了" },
      { leftPercent: 44, text: "12/24 検収" },
      { leftPercent: 80, text: "2/18 公開" },
    ]).map((item) => item.row);
    expect(rows).toEqual([0, 1, 0]);
  });

  it("右端からはみ出す名前は右ぞろえにする", () => {
    const [item] = arrangeLabels([{ leftPercent: 82, text: `2/28 ${"長".repeat(50)}` }]);
    expect(item?.isRight).toBe(true);
  });
});
