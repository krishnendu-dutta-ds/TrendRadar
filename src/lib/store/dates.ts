export const DATA_RETENTION_DAYS = 30;
const DATA_RETENTION_MS = DATA_RETENTION_DAYS * 24 * 60 * 60 * 1000;

export function utcDateKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function dataRetentionCutoff(now: Date = new Date()): Date {
  return new Date(now.getTime() - DATA_RETENTION_MS);
}

export function expiresAtFromIso(value: string): Date {
  return new Date(new Date(value).getTime() + DATA_RETENTION_MS);
}

export function expiresAtFromDateKey(value: string): Date {
  const expiresAt = new Date(`${value}T00:00:00.000Z`);
  expiresAt.setUTCDate(expiresAt.getUTCDate() + DATA_RETENTION_DAYS);
  return expiresAt;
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
