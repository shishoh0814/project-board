import { addDays } from "./date";

export interface Period {
  startDate: string;
  endDate: string;
}

export interface Allocation extends Period {
  allocationPercent: number;
}

/** 期間が1日でも重なるか。終了日は当日を含む */
export function overlaps(a: Period, b: Period): boolean {
  return a.startDate <= b.endDate && b.startDate <= a.endDate;
}

/** inner が outer に収まっているか */
export function isWithin(inner: Period, outer: Period): boolean {
  return inner.startDate >= outer.startDate && inner.endDate <= outer.endDate;
}

/**
 * その週で最も稼働が高い日の合計稼働率。
 * 週の途中で案件を交代した場合に二重に数えないよう、日ごとの合計の最大値を使う。
 */
export function peakAllocationInWeek(allocations: Allocation[], weekStart: string): number {
  let peak = 0;
  for (let offset = 0; offset < 7; offset++) {
    const day = addDays(weekStart, offset);
    const total = allocations
      .filter((item) => item.startDate <= day && day <= item.endDate)
      .reduce((sum, item) => sum + item.allocationPercent, 0);
    peak = Math.max(peak, total);
  }
  return peak;
}
