import { overlaps, type Period } from "./allocation";
import { addDays, addMonths, diffDays, monthStartOf, weekStartOf } from "./date";

export interface Placement {
  leftPercent: number;
  widthPercent: number;
  /** 表示範囲より前から続いている */
  continuesBefore: boolean;
  /** 表示範囲より後まで続く */
  continuesAfter: boolean;
}

/** 選んだ週の2か月前から3か月後まで、合わせて6か月を月単位で表示する */
export function rangeAround(week: string): Period {
  const month = monthStartOf(week);
  return { startDate: addMonths(month, -2), endDate: addDays(addMonths(month, 4), -1) };
}

/** 期間を表示範囲内の位置（%）に変換する。範囲外なら undefined */
export function placePeriod(period: Period, range: Period): Placement | undefined {
  if (!overlaps(period, range)) return undefined;
  const total = diffDays(range.startDate, range.endDate) + 1;
  const start = period.startDate > range.startDate ? period.startDate : range.startDate;
  const end = period.endDate < range.endDate ? period.endDate : range.endDate;
  return {
    leftPercent: (diffDays(range.startDate, start) / total) * 100,
    widthPercent: ((diffDays(start, end) + 1) / total) * 100,
    continuesBefore: period.startDate < range.startDate,
    continuesAfter: period.endDate > range.endDate,
  };
}

/** 案件全体の進捗率を、今見えているバーの中での割合（%）に直す */
export function progressWithinRange(period: Period, range: Period, percent: number): number {
  const days = diffDays(period.startDate, period.endDate) + 1;
  const hidden = Math.max(0, diffDays(period.startDate, range.startDate));
  const visibleEnd = period.endDate < range.endDate ? period.endDate : range.endDate;
  const visible = diffDays(period.startDate, visibleEnd) + 1 - hidden;
  if (visible <= 0) return 0;
  return Math.min(100, Math.max(0, (((days * percent) / 100 - hidden) / visible) * 100));
}

function periodsFrom(start: string, range: Period, next: (date: string) => string): Period[] {
  const periods: Period[] = [];
  for (let date = start; date <= range.endDate; date = next(date)) {
    periods.push({ startDate: date, endDate: addDays(next(date), -1) });
  }
  return periods;
}

export function monthsIn(range: Period): Period[] {
  return periodsFrom(monthStartOf(range.startDate), range, (date) => addMonths(date, 1));
}

export function weeksIn(range: Period): Period[] {
  return periodsFrom(weekStartOf(range.startDate), range, (date) => addDays(date, 7));
}

/** 重なる期間を別の段に分ける。できるだけ上の段に詰める */
export function packLanes<T extends Period>(items: T[]): T[][] {
  const lanes: T[][] = [];
  for (const item of items.toSorted((a, b) => a.startDate.localeCompare(b.startDate))) {
    const lane = lanes.find((existing) => existing.every((other) => !overlaps(other, item)));
    if (lane) lane.push(item);
    else lanes.push([item]);
  }
  return lanes;
}

/** 節目の名前の最大幅。これより長い名前は省略して表示する */
export const LABEL_MAX_PX = 160;
/** 最も狭い画面でのタイムラインの幅。ここで重ならなければ、広い画面でも重ならない */
const TRACK_MIN_PX = 540;

/** 節目の名前が重ならないよう、段と文字ぞろえを決める */
export function arrangeLabels<T extends { leftPercent: number; text: string }>(items: T[]) {
  const rowEnds: number[] = [];
  return items
    .toSorted((a, b) => a.leftPercent - b.leftPercent)
    .map((item) => {
      // 12px の文字での概算。日本語は全角、英数字は半角として数える
      const fullWidth = Array.from(item.text).reduce((sum, char) => sum + (char > "ÿ" ? 12 : 8), 0);
      const width = Math.min(LABEL_MAX_PX, fullWidth) + 8;
      const anchor = (item.leftPercent / 100) * TRACK_MIN_PX;
      const isRight = anchor + width > TRACK_MIN_PX;
      const start = isRight ? anchor - width : anchor;
      const free = rowEnds.findIndex((end) => end <= start);
      const row = free === -1 ? rowEnds.length : free;
      rowEnds[row] = start + width;
      return { ...item, isRight, row };
    });
}
