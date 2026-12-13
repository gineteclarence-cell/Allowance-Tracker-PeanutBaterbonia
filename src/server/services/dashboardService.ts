import { desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { expenses, nudgeSettings, parentLinks } from '../../db/schema.ts';
import {
  APP_TIMEZONE,
  centsToNumber,
  EXPENSE_CATEGORIES,
  toCents,
} from '../config/constants.ts';
import { getOpenAllowancePeriod } from './allowanceService.ts';

export async function getDashboardOverview(studentId: string) {
  try {
    const activePeriod = await getOpenAllowancePeriod(studentId);
    const [settings] = await db
      .select()
      .from(nudgeSettings)
      .where(eq(nudgeSettings.studentId, studentId))
      .limit(1);
    const [parentLink] = await db
      .select()
      .from(parentLinks)
      .where(eq(parentLinks.studentId, studentId))
      .limit(1);

    if (!activePeriod) {
      return {
        hasActivePeriod: false,
        activePeriod: null,
        recentTransactions: [],
        unexpectedTransactions: [],
        nudgeSetting: settings ?? null,
        consentStatus: parentLink?.consentStatus ?? 'None',
      };
    }

    const periodExpenses = await db
      .select()
      .from(expenses)
      .where(eq(expenses.allowancePeriodId, activePeriod.id))
      .orderBy(desc(expenses.spentAt), desc(expenses.createdAt));

    const mapped = periodExpenses.map((e) => ({
      ...e,
      amount: Number(e.amount),
    }));

    return {
      hasActivePeriod: true,
      activePeriod,
      recentTransactions: mapped.slice(0, 8),
      unexpectedTransactions: mapped.filter((e) => e.isUnexpected).slice(0, 5),
      nudgeSetting: settings ?? null,
      consentStatus: parentLink?.consentStatus ?? 'None',
    };
  } catch (err) {
    console.error('Database error loading dashboard overview:', err);
    throw new Error('Failed to load dashboard overview.', { cause: err });
  }
}

export async function getExpenseBreakdown(studentId: string, periodId?: string) {
  try {
    let targetPeriodId = periodId;
    if (!targetPeriodId) {
      const active = await getOpenAllowancePeriod(studentId);
      if (!active) {
        return { periodId: null, total: 0, categories: [] };
      }
      targetPeriodId = active.id;
    }

    const rows = await db
      .select()
      .from(expenses)
      .where(eq(expenses.allowancePeriodId, targetPeriodId));

    const totalsMap = new Map<
      string,
      { totalCents: number; unexpectedCents: number; count: number }
    >();

    for (const cat of EXPENSE_CATEGORIES) {
      totalsMap.set(cat, { totalCents: 0, unexpectedCents: 0, count: 0 });
    }

    let grandTotalCents = 0;
    for (const row of rows) {
      if (row.studentId !== studentId) continue;
      const c = toCents(row.amount);
      grandTotalCents += c;
      const bucket = totalsMap.get(row.category) ?? {
        totalCents: 0,
        unexpectedCents: 0,
        count: 0,
      };
      bucket.totalCents += c;
      if (row.isUnexpected) bucket.unexpectedCents += c;
      bucket.count += 1;
      totalsMap.set(row.category, bucket);
    }

    const categories = EXPENSE_CATEGORIES.map((category) => {
      const bucket = totalsMap.get(category)!;
      return {
        category,
        total: centsToNumber(bucket.totalCents),
        unexpectedTotal: centsToNumber(bucket.unexpectedCents),
        count: bucket.count,
        percentage:
          grandTotalCents > 0
            ? Math.round((bucket.totalCents / grandTotalCents) * 100)
            : 0,
      };
    });

    return {
      periodId: targetPeriodId,
      total: centsToNumber(grandTotalCents),
      categories,
    };
  } catch (err) {
    console.error('Database error calculating expense breakdown:', err);
    throw new Error('Failed to compute expense breakdown.', { cause: err });
  }
}

export async function getSpendingTrend(studentId: string, periodId?: string) {
  try {
    let targetPeriod = await getOpenAllowancePeriod(studentId);
    if (periodId && (!targetPeriod || targetPeriod.id !== periodId)) {
      targetPeriod = await getOpenAllowancePeriod(studentId);
    }

    if (!targetPeriod) {
      return { periodId: null, days: [] };
    }

    const rows = await db
      .select()
      .from(expenses)
      .where(eq(expenses.allowancePeriodId, targetPeriod.id));

    const dayMap = new Map<
      string,
      { regularCents: number; unexpectedCents: number }
    >();

    // Populate each day from startDate up to nextPadalaDate (capped at 14 days for readability)
    const [sy, sm, sd] = targetPeriod.startDate.split('-').map(Number);
    const [ny, nm, nd] = targetPeriod.nextPadalaDate.split('-').map(Number);
    const startUtc = Date.UTC(sy, sm - 1, sd);
    const endUtc = Date.UTC(ny, nm - 1, nd);
    const maxDays = Math.min(14, Math.max(7, Math.round((endUtc - startUtc) / 86_400_000) + 1));

    for (let i = 0; i < maxDays; i++) {
      const iso = new Date(startUtc + i * 86_400_000).toISOString().slice(0, 10);
      dayMap.set(iso, { regularCents: 0, unexpectedCents: 0 });
    }

    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: APP_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });

    for (const row of rows) {
      const dateStr = formatter.format(new Date(row.spentAt));
      const existing = dayMap.get(dateStr) ?? {
        regularCents: 0,
        unexpectedCents: 0,
      };
      const c = toCents(row.amount);
      if (row.isUnexpected) {
        existing.unexpectedCents += c;
      } else {
        existing.regularCents += c;
      }
      dayMap.set(dateStr, existing);
    }

    const days = Array.from(dayMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, val]) => ({
        date,
        label: new Date(`${date}T00:00:00Z`).toLocaleDateString('en-PH', {
          month: 'short',
          day: 'numeric',
          timeZone: 'UTC',
        }),
        regular: centsToNumber(val.regularCents),
        unexpected: centsToNumber(val.unexpectedCents),
        total: centsToNumber(val.regularCents + val.unexpectedCents),
      }));

    return {
      periodId: targetPeriod.id,
      days,
    };
  } catch (err) {
    console.error('Database error computing spending trend:', err);
    throw new Error('Failed to compute spending trend.', { cause: err });
  }
}
