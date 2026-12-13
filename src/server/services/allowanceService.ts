import { and, desc, eq, ne } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  allowancePeriods,
  expenses,
  nudgeSettings,
  students,
} from '../../db/schema.ts';
import {
  AllowanceStatus,
  APP_TIMEZONE,
  centsToNumber,
  diffCalendarDays,
  fromCents,
  getTodayInTimezone,
  toCents,
} from '../config/constants.ts';
import { AppError } from '../errors.ts';
import { dispatchLowBalanceSms } from './notificationService.ts';

export interface EnrichedAllowancePeriod {
  id: string;
  studentId: string;
  startingAmount: number;
  totalExpenses: number;
  unexpectedTotal: number;
  remainingBalance: number;
  daysRemaining: number;
  totalPeriodDays: number;
  spentPercentage: number;
  startDate: string;
  nextPadalaDate: string;
  status: AllowanceStatus;
  lowBalanceNotifiedAt: Date | null;
  depletedNotifiedAt: Date | null;
  closedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export async function enrichAllowancePeriod(
  period: typeof allowancePeriods.$inferSelect
): Promise<EnrichedAllowancePeriod> {
  const periodExpenses = await db
    .select({
      amount: expenses.amount,
      isUnexpected: expenses.isUnexpected,
    })
    .from(expenses)
    .where(eq(expenses.allowancePeriodId, period.id));

  let totalCents = 0;
  let unexpectedCents = 0;
  for (const exp of periodExpenses) {
    const c = toCents(exp.amount);
    totalCents += c;
    if (exp.isUnexpected) {
      unexpectedCents += c;
    }
  }

  const startCents = toCents(period.startingAmount);
  const remainingCents = startCents - totalCents;
  const today = getTodayInTimezone(APP_TIMEZONE);
  const daysRemaining = Math.max(0, diffCalendarDays(today, period.nextPadalaDate));
  const totalPeriodDays = Math.max(
    1,
    diffCalendarDays(period.startDate, period.nextPadalaDate)
  );
  const spentPercentage =
    startCents > 0 ? Math.min(100, Math.round((totalCents / startCents) * 100)) : 0;

  return {
    id: period.id,
    studentId: period.studentId,
    startingAmount: centsToNumber(startCents),
    totalExpenses: centsToNumber(totalCents),
    unexpectedTotal: centsToNumber(unexpectedCents),
    remainingBalance: centsToNumber(remainingCents),
    daysRemaining,
    totalPeriodDays,
    spentPercentage,
    startDate: period.startDate,
    nextPadalaDate: period.nextPadalaDate,
    status: period.status as AllowanceStatus,
    lowBalanceNotifiedAt: period.lowBalanceNotifiedAt,
    depletedNotifiedAt: period.depletedNotifiedAt,
    closedAt: period.closedAt,
    createdAt: period.createdAt,
    updatedAt: period.updatedAt,
  };
}

/**
 * Recalculates an allowance period's balance and enforces automatic state transitions:
 * Active -> LowBalance -> Depleted (and never reopens Closed).
 * Triggers deduplicated SMS nudges when entering LowBalance or Depleted if SMS is enabled.
 */
export async function recalculatePeriodAndNotify(
  periodId: string,
  studentId: string
): Promise<EnrichedAllowancePeriod> {
  const [period] = await db
    .select()
    .from(allowancePeriods)
    .where(
      and(
        eq(allowancePeriods.id, periodId),
        eq(allowancePeriods.studentId, studentId)
      )
    )
    .limit(1);

  if (!period) {
    throw new AppError('Allowance period not found.', 404, 'PERIOD_NOT_FOUND');
  }

  if (period.status === 'Closed') {
    return enrichAllowancePeriod(period);
  }

  const enriched = await enrichAllowancePeriod(period);

  const [settings] = await db
    .select()
    .from(nudgeSettings)
    .where(eq(nudgeSettings.studentId, studentId))
    .limit(1);

  const thresholdDays = settings?.thresholdDays ?? 2;
  const smsEnabled = settings?.smsEnabled ?? true;

  let nextStatus: AllowanceStatus = 'Active';
  if (enriched.remainingBalance <= 0) {
    nextStatus = 'Depleted';
  } else if (enriched.daysRemaining <= thresholdDays) {
    nextStatus = 'LowBalance';
  }

  const updateFields: Partial<typeof allowancePeriods.$inferInsert> = {
    status: nextStatus,
    updatedAt: new Date(),
  };

  let shouldSendLowBalanceSms = false;
  let shouldSendDepletedSms = false;

  if (nextStatus === 'LowBalance' && !period.lowBalanceNotifiedAt && smsEnabled) {
    updateFields.lowBalanceNotifiedAt = new Date();
    shouldSendLowBalanceSms = true;
  }

  if (nextStatus === 'Depleted' && !period.depletedNotifiedAt && smsEnabled) {
    updateFields.depletedNotifiedAt = new Date();
    shouldSendDepletedSms = true;
  }

  const [updatedPeriod] = await db
    .update(allowancePeriods)
    .set(updateFields)
    .where(eq(allowancePeriods.id, period.id))
    .returning();

  if (shouldSendLowBalanceSms || shouldSendDepletedSms) {
    const [student] = await db
      .select()
      .from(students)
      .where(eq(students.id, studentId))
      .limit(1);

    if (student) {
      await dispatchLowBalanceSms({
        studentId,
        studentName: student.fullName,
        phoneNumber: student.phoneNumber,
        allowancePeriodId: period.id,
        remainingBalance: enriched.remainingBalance,
        daysRemaining: enriched.daysRemaining,
        nextPadalaDate: period.nextPadalaDate,
        isDepleted: shouldSendDepletedSms,
      });
    }
  }

  return {
    ...enriched,
    status: updatedPeriod.status as AllowanceStatus,
    lowBalanceNotifiedAt: updatedPeriod.lowBalanceNotifiedAt,
    depletedNotifiedAt: updatedPeriod.depletedNotifiedAt,
    updatedAt: updatedPeriod.updatedAt,
  };
}

export async function getStudentAllowances(studentId: string) {
  try {
    const rows = await db
      .select()
      .from(allowancePeriods)
      .where(eq(allowancePeriods.studentId, studentId))
      .orderBy(desc(allowancePeriods.startDate), desc(allowancePeriods.createdAt));

    const enriched: EnrichedAllowancePeriod[] = [];
    for (const row of rows) {
      if (row.status !== 'Closed') {
        enriched.push(await recalculatePeriodAndNotify(row.id, studentId));
      } else {
        enriched.push(await enrichAllowancePeriod(row));
      }
    }
    return enriched;
  } catch (err) {
    if (err instanceof AppError) throw err;
    console.error('Database error fetching allowances:', err);
    throw new Error('Failed to load allowance periods.', { cause: err });
  }
}

export async function getOpenAllowancePeriod(studentId: string) {
  const rows = await db
    .select()
    .from(allowancePeriods)
    .where(
      and(
        eq(allowancePeriods.studentId, studentId),
        ne(allowancePeriods.status, 'Closed')
      )
    )
    .orderBy(desc(allowancePeriods.createdAt))
    .limit(1);

  if (rows.length === 0) return null;
  return recalculatePeriodAndNotify(rows[0].id, studentId);
}

export async function getAllowanceById(studentId: string, periodId: string) {
  try {
    const [row] = await db
      .select()
      .from(allowancePeriods)
      .where(
        and(
          eq(allowancePeriods.id, periodId),
          eq(allowancePeriods.studentId, studentId)
        )
      )
      .limit(1);

    if (!row) {
      throw new AppError('Allowance period not found.', 404, 'PERIOD_NOT_FOUND');
    }

    if (row.status !== 'Closed') {
      return recalculatePeriodAndNotify(row.id, studentId);
    }
    return enrichAllowancePeriod(row);
  } catch (err) {
    if (err instanceof AppError) throw err;
    console.error('Database error fetching allowance by id:', err);
    throw new Error('Failed to load allowance period.', { cause: err });
  }
}

export async function createAllowancePeriod(
  studentId: string,
  input: {
    startingAmount: number;
    startDate: string;
    nextPadalaDate: string;
  }
) {
  try {
    const existingPeriods = await db
      .select()
      .from(allowancePeriods)
      .where(eq(allowancePeriods.studentId, studentId));

    // Prevent duplicate non-closed (Active/LowBalance/Depleted) periods
    const openPeriod = existingPeriods.find((p) => p.status !== 'Closed');
    if (openPeriod) {
      throw new AppError(
        'You already have an open allowance period. Close the current period before starting a new weekly allowance.',
        409,
        'ACTIVE_PERIOD_EXISTS'
      );
    }

    // Prevent overlapping date ranges with existing periods
    const overlapping = existingPeriods.find(
      (p) =>
        input.startDate < p.nextPadalaDate && input.nextPadalaDate > p.startDate
    );
    if (overlapping) {
      throw new AppError(
        `Dates overlap with an existing period (${overlapping.startDate} to ${overlapping.nextPadalaDate}). Choose non-overlapping dates.`,
        409,
        'OVERLAPPING_PERIOD'
      );
    }

    const amountStr = fromCents(toCents(input.startingAmount));

    const [created] = await db
      .insert(allowancePeriods)
      .values({
        studentId,
        startingAmount: amountStr,
        startDate: input.startDate,
        nextPadalaDate: input.nextPadalaDate,
        status: 'Active',
      })
      .returning();

    return recalculatePeriodAndNotify(created.id, studentId);
  } catch (err) {
    if (err instanceof AppError) throw err;
    console.error('Database error creating allowance:', err);
    throw new Error('Failed to create allowance period.', { cause: err });
  }
}

export async function updateAllowancePeriod(
  studentId: string,
  periodId: string,
  input: {
    startingAmount?: number;
    startDate?: string;
    nextPadalaDate?: string;
    status?: 'Closed';
  }
) {
  try {
    const [existing] = await db
      .select()
      .from(allowancePeriods)
      .where(
        and(
          eq(allowancePeriods.id, periodId),
          eq(allowancePeriods.studentId, studentId)
        )
      )
      .limit(1);

    if (!existing) {
      throw new AppError('Allowance period not found.', 404, 'PERIOD_NOT_FOUND');
    }

    if (existing.status === 'Closed') {
      throw new AppError(
        'A closed allowance period cannot be reopened or modified.',
        400,
        'PERIOD_CLOSED'
      );
    }

    const newStart = input.startDate ?? existing.startDate;
    const newNext = input.nextPadalaDate ?? existing.nextPadalaDate;
    if (newNext <= newStart) {
      throw new AppError(
        'Next padala date must be strictly after the start date.',
        400,
        'INVALID_DATES'
      );
    }

    // Check overlap with other periods
    const allPeriods = await db
      .select()
      .from(allowancePeriods)
      .where(eq(allowancePeriods.studentId, studentId));
    const overlap = allPeriods.find(
      (p) =>
        p.id !== existing.id &&
        newStart < p.nextPadalaDate &&
        newNext > p.startDate
    );
    if (overlap) {
      throw new AppError(
        `Updated dates overlap with period (${overlap.startDate} to ${overlap.nextPadalaDate}).`,
        409,
        'OVERLAPPING_PERIOD'
      );
    }

    const updateValues: Partial<typeof allowancePeriods.$inferInsert> = {
      startDate: newStart,
      nextPadalaDate: newNext,
      updatedAt: new Date(),
    };

    if (input.startingAmount !== undefined) {
      updateValues.startingAmount = fromCents(toCents(input.startingAmount));
    }

    if (input.status === 'Closed') {
      updateValues.status = 'Closed';
      updateValues.closedAt = new Date();
    }

    const [updated] = await db
      .update(allowancePeriods)
      .set(updateValues)
      .where(eq(allowancePeriods.id, existing.id))
      .returning();

    if (updated.status === 'Closed') {
      return enrichAllowancePeriod(updated);
    }
    return recalculatePeriodAndNotify(updated.id, studentId);
  } catch (err) {
    if (err instanceof AppError) throw err;
    console.error('Database error updating allowance:', err);
    throw new Error('Failed to update allowance period.', { cause: err });
  }
}
