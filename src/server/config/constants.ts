export const EXPENSE_CATEGORIES = [
  'Food',
  'Transportation',
  'School Requirements',
  'Social',
  'Emergency',
  'Other',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const ALLOWANCE_STATUSES = [
  'Active',
  'LowBalance',
  'Depleted',
  'Closed',
] as const;

export type AllowanceStatus = (typeof ALLOWANCE_STATUSES)[number];

export const CONSENT_STATUSES = ['None', 'Granted', 'Revoked'] as const;
export type ConsentStatus = (typeof CONSENT_STATUSES)[number];

export const DETAIL_LEVELS = ['TotalsOnly', 'FullTransactions'] as const;
export type DetailLevel = (typeof DETAIL_LEVELS)[number];

export const INVITATION_STATUSES = [
  'Pending',
  'Accepted',
  'Declined',
  'Revoked',
] as const;
export type InvitationStatus = (typeof INVITATION_STATUSES)[number];

export const APP_TIMEZONE = process.env.APP_TIMEZONE || 'Asia/Manila';

/**
 * Decimal-safe monetary conversion helpers (integer centavos).
 */
export function toCents(amount: string | number): number {
  const numeric = typeof amount === 'number' ? amount : Number(amount);
  if (!Number.isFinite(numeric)) {
    throw new Error('Invalid monetary amount');
  }
  return Math.round(numeric * 100);
}

export function fromCents(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function centsToNumber(cents: number): number {
  return Number((cents / 100).toFixed(2));
}

export function formatPeso(amount: string | number): string {
  const num = typeof amount === 'number' ? amount : Number(amount);
  const abs = Math.abs(num);
  const formatted = abs.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return num < 0 ? `-₱${formatted}` : `₱${formatted}`;
}

/**
 * Returns YYYY-MM-DD in Asia/Manila (or configured APP_TIMEZONE).
 */
export function getTodayInTimezone(timeZone: string = APP_TIMEZONE): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;
  return `${year}-${month}-${day}`;
}

/**
 * Difference in calendar days: targetDate - fromDate.
 */
export function diffCalendarDays(fromDate: string, targetDate: string): number {
  const [fy, fm, fd] = fromDate.split('-').map(Number);
  const [ty, tm, td] = targetDate.split('-').map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const targetUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((targetUtc - fromUtc) / 86_400_000);
}

export function getWeekendKey(timeZone: string = APP_TIMEZONE): string {
  const today = getTodayInTimezone(timeZone);
  const [y, m, d] = today.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = date.getUTCDay(); // 0 Sun, 6 Sat
  // Normalize to Saturday of that weekend
  const offset = dayOfWeek === 0 ? -1 : dayOfWeek === 6 ? 0 : 6 - dayOfWeek;
  const sat = new Date(date.getTime() + offset * 86_400_000);
  return sat.toISOString().slice(0, 10);
}
