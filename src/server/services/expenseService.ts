import { and, desc, eq, gte, ilike, lte, ne } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { allowancePeriods, expenses } from '../../db/schema.ts';
import { fromCents, toCents } from '../config/constants.ts';
import { AppError } from '../errors.ts';
import { recalculatePeriodAndNotify } from './allowanceService.ts';

export async function listStudentExpenses(
  studentId: string,
  filters: {
    allowancePeriodId?: string;
    category?: string;
    unexpectedOnly?: boolean;
    startDate?: string;
    endDate?: string;
    search?: string;
  }
) {
  try {
    const conditions = [eq(expenses.studentId, studentId)];

    if (filters.allowancePeriodId) {
      conditions.push(eq(expenses.allowancePeriodId, filters.allowancePeriodId));
    }
    if (filters.category && filters.category !== 'All') {
      conditions.push(eq(expenses.category, filters.category));
    }
    if (filters.unexpectedOnly) {
      conditions.push(eq(expenses.isUnexpected, true));
    }
    if (filters.startDate) {
      conditions.push(gte(expenses.spentAt, new Date(`${filters.startDate}T00:00:00+08:00`)));
    }
    if (filters.endDate) {
      conditions.push(lte(expenses.spentAt, new Date(`${filters.endDate}T23:59:59+08:00`)));
    }
    if (filters.search && filters.search.trim()) {
      conditions.push(ilike(expenses.note, `%${filters.search.trim()}%`));
    }

    const rows = await db
      .select()
      .from(expenses)
      .where(and(...conditions))
      .orderBy(desc(expenses.spentAt), desc(expenses.createdAt));

    return rows.map((row) => ({
      ...row,
      amount: Number(row.amount),
    }));
  } catch (err) {
    console.error('Database error listing expenses:', err);
    throw new Error('Failed to load expense history.', { cause: err });
  }
}

export async function getExpenseById(studentId: string, expenseId: string) {
  try {
    const [row] = await db
      .select()
      .from(expenses)
      .where(and(eq(expenses.id, expenseId), eq(expenses.studentId, studentId)))
      .limit(1);

    if (!row) {
      throw new AppError('Expense record not found.', 404, 'EXPENSE_NOT_FOUND');
    }

    const [period] = await db
      .select()
      .from(allowancePeriods)
      .where(eq(allowancePeriods.id, row.allowancePeriodId))
      .limit(1);

    return {
      ...row,
      amount: Number(row.amount),
      periodStatus: period?.status ?? 'Closed',
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    console.error('Database error loading expense details:', err);
    throw new Error('Failed to load expense details.', { cause: err });
  }
}

export async function createExpense(
  studentId: string,
  input: {
    allowancePeriodId?: string;
    amount: number;
    category: string;
    isUnexpected: boolean;
    note?: string;
    spentAt?: string;
  }
) {
  try {
    let targetPeriod: typeof allowancePeriods.$inferSelect | undefined;

    if (input.allowancePeriodId) {
      const [found] = await db
        .select()
        .from(allowancePeriods)
        .where(
          and(
            eq(allowancePeriods.id, input.allowancePeriodId),
            eq(allowancePeriods.studentId, studentId)
          )
        )
        .limit(1);
      targetPeriod = found;
    } else {
      const [found] = await db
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
      targetPeriod = found;
    }

    if (!targetPeriod) {
      throw new AppError(
        'No active allowance period found. Please set up your weekly allowance first.',
        400,
        'NO_ACTIVE_PERIOD'
      );
    }

    if (targetPeriod.status === 'Closed') {
      throw new AppError(
        'Cannot add expenses to a closed allowance period.',
        400,
        'PERIOD_CLOSED'
      );
    }

    const spentAtDate = input.spentAt ? new Date(input.spentAt) : new Date();
    if (Number.isNaN(spentAtDate.getTime())) {
      throw new AppError('Invalid expense date/time.', 400, 'INVALID_DATE');
    }

    const amountStr = fromCents(toCents(input.amount));

    const [created] = await db
      .insert(expenses)
      .values({
        allowancePeriodId: targetPeriod.id,
        studentId,
        amount: amountStr,
        category: input.category,
        isUnexpected: input.isUnexpected,
        note: input.note?.trim() || '',
        spentAt: spentAtDate,
      })
      .returning();

    const updatedPeriod = await recalculatePeriodAndNotify(targetPeriod.id, studentId);

    return {
      expense: {
        ...created,
        amount: Number(created.amount),
      },
      period: updatedPeriod,
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    console.error('Database error creating expense:', err);
    throw new Error('Failed to record expense.', { cause: err });
  }
}

export async function updateExpense(
  studentId: string,
  expenseId: string,
  input: {
    amount?: number;
    category?: string;
    isUnexpected?: boolean;
    note?: string;
    spentAt?: string;
  }
) {
  try {
    const [existing] = await db
      .select()
      .from(expenses)
      .where(and(eq(expenses.id, expenseId), eq(expenses.studentId, studentId)))
      .limit(1);

    if (!existing) {
      throw new AppError('Expense record not found.', 404, 'EXPENSE_NOT_FOUND');
    }

    const [period] = await db
      .select()
      .from(allowancePeriods)
      .where(eq(allowancePeriods.id, existing.allowancePeriodId))
      .limit(1);

    if (!period || period.status === 'Closed') {
      throw new AppError(
        'Expenses in a closed allowance period cannot be modified.',
        400,
        'PERIOD_CLOSED'
      );
    }

    const updateValues: Partial<typeof expenses.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (input.amount !== undefined) {
      updateValues.amount = fromCents(toCents(input.amount));
    }
    if (input.category !== undefined) {
      updateValues.category = input.category;
    }
    if (input.isUnexpected !== undefined) {
      updateValues.isUnexpected = input.isUnexpected;
    }
    if (input.note !== undefined) {
      updateValues.note = input.note.trim();
    }
    if (input.spentAt !== undefined) {
      const d = new Date(input.spentAt);
      if (Number.isNaN(d.getTime())) {
        throw new AppError('Invalid expense date/time.', 400, 'INVALID_DATE');
      }
      updateValues.spentAt = d;
    }

    const [updated] = await db
      .update(expenses)
      .set(updateValues)
      .where(eq(expenses.id, existing.id))
      .returning();

    const updatedPeriod = await recalculatePeriodAndNotify(period.id, studentId);

    return {
      expense: {
        ...updated,
        amount: Number(updated.amount),
      },
      period: updatedPeriod,
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    console.error('Database error updating expense:', err);
    throw new Error('Failed to update expense.', { cause: err });
  }
}

export async function deleteExpense(studentId: string, expenseId: string) {
  try {
    const [existing] = await db
      .select()
      .from(expenses)
      .where(and(eq(expenses.id, expenseId), eq(expenses.studentId, studentId)))
      .limit(1);

    if (!existing) {
      throw new AppError('Expense record not found.', 404, 'EXPENSE_NOT_FOUND');
    }

    const [period] = await db
      .select()
      .from(allowancePeriods)
      .where(eq(allowancePeriods.id, existing.allowancePeriodId))
      .limit(1);

    if (!period || period.status === 'Closed') {
      throw new AppError(
        'Expenses in a closed allowance period cannot be deleted.',
        400,
        'PERIOD_CLOSED'
      );
    }

    await db.delete(expenses).where(eq(expenses.id, existing.id));
    const updatedPeriod = await recalculatePeriodAndNotify(period.id, studentId);

    return {
      deletedId: existing.id,
      period: updatedPeriod,
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    console.error('Database error deleting expense:', err);
    throw new Error('Failed to delete expense.', { cause: err });
  }
}
