import { describe, expect, it } from "vitest";

import { isWithin, overlaps, peakAllocationInWeek } from "../../shared/utils/allocation";

const period = (startDate: string, endDate: string) => ({ startDate, endDate });

describe("期間", () => {
  it("終了日を含めて重なりを判定する", () => {
    expect(overlaps(period("2026-12-01", "2026-12-14"), period("2026-12-14", "2026-12-20"))).toBe(
      true,
    );
    expect(overlaps(period("2026-12-01", "2026-12-13"), period("2026-12-14", "2026-12-20"))).toBe(
      false,
    );
  });

  it("案件の期間に収まるか判定する", () => {
    const project = period("2026-12-01", "2026-12-31");
    expect(isWithin(period("2026-12-01", "2026-12-31"), project)).toBe(true);
    expect(isWithin(period("2026-11-30", "2026-12-31"), project)).toBe(false);
  });
});

describe("週の稼働率", () => {
  it("同じ日に重なる分を合計する", () => {
    const items = [
      { ...period("2026-12-01", "2026-12-31"), allocationPercent: 60 },
      { ...period("2026-12-16", "2027-01-31"), allocationPercent: 50 },
    ];
    expect(peakAllocationInWeek(items, "2026-12-07")).toBe(60);
    expect(peakAllocationInWeek(items, "2026-12-14")).toBe(110);
  });

  it("週の途中で交代した分は二重に数えない", () => {
    const items = [
      { ...period("2026-12-01", "2026-12-16"), allocationPercent: 100 },
      { ...period("2026-12-17", "2026-12-31"), allocationPercent: 100 },
    ];
    expect(peakAllocationInWeek(items, "2026-12-14")).toBe(100);
  });
});
