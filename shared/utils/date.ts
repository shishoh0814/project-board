/** 日付はすべて `YYYY-MM-DD` の文字列で扱う。計算は UTC で行い、時差の影響を受けないようにする。 */
const DAY_MS = 86_400_000;

function toTime(date: string): number {
  return Date.parse(`${date}T00:00:00Z`);
}

function fromTime(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

/** 実在する日付かどうか（2026-02-30 などは false） */
export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = toTime(value);
  return !Number.isNaN(time) && fromTime(time) === value;
}

/** 日本時間での今日 */
export function todayInTokyo(now: Date = new Date()): string {
  return fromTime(now.getTime() + 9 * 60 * 60 * 1000);
}

export function addDays(date: string, days: number): string {
  return fromTime(toTime(date) + days * DAY_MS);
}

/** from から to までの日数。同じ日なら 0 */
export function diffDays(from: string, to: string): number {
  return Math.round((toTime(to) - toTime(from)) / DAY_MS);
}

/** その日を含む週の月曜日 */
export function weekStartOf(date: string): string {
  const day = new Date(toTime(date)).getUTCDay();
  return addDays(date, -((day + 6) % 7));
}

/** その日を含む月の1日 */
export function monthStartOf(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

/** 月初の日付を months か月ずらす */
export function addMonths(monthStart: string, months: number): string {
  const index = Number(monthStart.slice(0, 4)) * 12 + Number(monthStart.slice(5, 7)) - 1 + months;
  const year = Math.floor(index / 12);
  return `${String(year).padStart(4, "0")}-${String((index % 12) + 1).padStart(2, "0")}-01`;
}

/** 「12/14」の形 */
export function formatMonthDay(date: string): string {
  return `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;
}
