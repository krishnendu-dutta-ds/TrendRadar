export function utcDateKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function utcHour(date: Date = new Date()): number {
  return date.getUTCHours();
}

export function dateKeyDaysAgo(days: number, now: Date = new Date()): string {
  const date = new Date(now);
  date.setUTCDate(date.getUTCDate() - days);
  return utcDateKey(date);
}

export function lastNDateKeys(days: number, now: Date = new Date()): string[] {
  return Array.from({ length: days }, (_, index) => dateKeyDaysAgo(days - 1 - index, now));
}
