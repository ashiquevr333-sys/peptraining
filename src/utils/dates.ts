export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const TRAINING_WEEKDAYS = [1, 2, 3, 4, 5, 6] as const;

export function parseIsoDate(s: string): Date {
  return new Date(`${s}T12:00:00`);
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function addDays(d: Date, n: number): Date {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + n);
  return copy;
}

export function getMonday(d: Date): Date {
  return addDays(d, -((d.getDay() + 6) % 7));
}

export function formatDisplayDate(s: string): string {
  const d = parseIsoDate(s);
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function diffDays(a: string, b: string): number {
  return Math.round((parseIsoDate(a).getTime() - parseIsoDate(b).getTime()) / 86400000);
}

export function getWeekStartIso(s: string): string {
  return toIsoDate(getMonday(parseIsoDate(s)));
}

export function getTodayIso(now: Date = new Date()): string {
  return toIsoDate(now);
}

export function formatMonthYear(monthKey: string): string {
  if (monthKey === '*') return 'All months';
  const year = Number(monthKey.slice(0, 4));
  const month = Number(monthKey.slice(5, 7)) - 1;
  return new Date(year, month, 1).toLocaleString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

export function formatInr(amount: number): string {
  return `₹${(Number(amount) || 0).toLocaleString('en-IN')}`;
}
