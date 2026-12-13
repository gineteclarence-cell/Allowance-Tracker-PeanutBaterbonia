import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  allowancePeriods,
  expenses,
  parentGuardians,
  parentInvitations,
  parentLinks,
  students,
  weeklySummaries,
} from '../../db/schema.ts';
import { sendMessengerWeeklySummary } from '../adapters/messengerAdapter.ts';
import {
  centsToNumber,
  DetailLevel,
  EXPENSE_CATEGORIES,
  formatPeso,
  fromCents,
  toCents,
} from '../config/constants.ts';
import { AppError } from '../errors.ts';
import {
  hasNotificationWithDedupKey,
  recordNotificationLog,
} from './notificationService.ts';

export async function listStudentWeeklySummaries(studentId: string) {
  try {
    const rows = await db
      .select()
      .from(weeklySummaries)
      .where(eq(weeklySummaries.studentId, studentId))
      .orderBy(desc(weeklySummaries.createdAt));

    return rows.map((r) => ({
      ...r,
      startingAllowance: Number(r.startingAllowance),
      totalSpent: Number(r.totalSpent),
      remainingBalance: Number(r.remainingBalance),
      unexpectedTotal: Number(r.unexpectedTotal),
    }));
  } catch (err) {
    console.error('Database error loading weekly summaries:', err);
    throw new Error('Failed to load weekly summaries.', { cause: err });
  }
}

export async function getWeeklySummaryById(studentId: string, summaryId: string) {
  try {
    const [row] = await db
      .select()
      .from(weeklySummaries)
      .where(
        and(
          eq(weeklySummaries.id, summaryId),
          eq(weeklySummaries.studentId, studentId)
        )
      )
      .limit(1);

    if (!row) {
      throw new AppError('Weekly summary not found.', 404, 'SUMMARY_NOT_FOUND');
    }

    return {
      ...row,
      startingAllowance: Number(row.startingAllowance),
      totalSpent: Number(row.totalSpent),
      remainingBalance: Number(row.remainingBalance),
      unexpectedTotal: Number(row.unexpectedTotal),
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    console.error('Database error fetching weekly summary:', err);
    throw new Error('Failed to load weekly summary.', { cause: err });
  }
}

/**
 * Builds and stores a one-page weekly summary for a student's allowance period,
 * and delivers it via Messenger ONLY if consent is Granted AND an invitation is Accepted
 * AND it has not already been delivered for this period/week.
 */
export async function generateAndDeliverWeeklySummary(params: {
  studentId: string;
  allowancePeriodId?: string;
  deliverToParentIfEligible?: boolean;
  forceNewReport?: boolean;
}) {
  try {
    const [student] = await db
      .select()
      .from(students)
      .where(eq(students.id, params.studentId))
      .limit(1);

    if (!student) {
      throw new AppError('Student not found.', 404, 'STUDENT_NOT_FOUND');
    }

    let period: typeof allowancePeriods.$inferSelect | undefined;
    if (params.allowancePeriodId) {
      [period] = await db
        .select()
        .from(allowancePeriods)
        .where(
          and(
            eq(allowancePeriods.id, params.allowancePeriodId),
            eq(allowancePeriods.studentId, params.studentId)
          )
        )
        .limit(1);
    } else {
      [period] = await db
        .select()
        .from(allowancePeriods)
        .where(eq(allowancePeriods.studentId, params.studentId))
        .orderBy(desc(allowancePeriods.createdAt))
        .limit(1);
    }

    if (!period) {
      throw new AppError(
        'No allowance period available to summarize. Set up a weekly allowance first.',
        400,
        'NO_PERIOD'
      );
    }

    const periodExpenses = await db
      .select()
      .from(expenses)
      .where(eq(expenses.allowancePeriodId, period.id))
      .orderBy(desc(expenses.spentAt));

    let totalCents = 0;
    let unexpectedCents = 0;
    const categoryTotals = new Map<string, number>();
    for (const c of EXPENSE_CATEGORIES) categoryTotals.set(c, 0);

    for (const exp of periodExpenses) {
      const c = toCents(exp.amount);
      totalCents += c;
      if (exp.isUnexpected) unexpectedCents += c;
      categoryTotals.set(exp.category, (categoryTotals.get(exp.category) ?? 0) + c);
    }

    const startCents = toCents(period.startingAmount);
    const remainingCents = startCents - totalCents;

    const [parentLink] = await db
      .select()
      .from(parentLinks)
      .where(eq(parentLinks.studentId, student.id))
      .limit(1);

    const detailLevel: DetailLevel =
      (parentLink?.detailLevel as DetailLevel) || 'TotalsOnly';

    const categoryBreakdown = EXPENSE_CATEGORIES.map((cat) => ({
      category: cat,
      total: centsToNumber(categoryTotals.get(cat) ?? 0),
    })).filter((c) => c.total > 0);

    const payloadSnapshot: Record<string, unknown> = {
      studentName: student.fullName,
      campusProgram: student.campusProgram,
      weekCovered: `${period.startDate} to ${period.nextPadalaDate}`,
      periodStatus: period.status,
      startingAllowance: centsToNumber(startCents),
      totalExpenses: centsToNumber(totalCents),
      remainingBalance: centsToNumber(remainingCents),
      unexpectedTotal: centsToNumber(unexpectedCents),
      detailLevel,
      categoryBreakdown,
    };

    if (detailLevel === 'FullTransactions') {
      payloadSnapshot.transactions = periodExpenses.map((e) => ({
        id: e.id,
        amount: Number(e.amount),
        category: e.category,
        isUnexpected: e.isUnexpected,
        note: e.note,
        spentAt: e.spentAt,
      }));
    }

    let deliveryStatus:
      | 'Generated'
      | 'DeliveredLive'
      | 'DeliveredSimulated'
      | 'SkippedNoConsent'
      | 'Failed' = 'Generated';
    let sentAt: Date | null = null;
    let deliveryInfo: {
      delivered: boolean;
      reason: string;
      deliveryMode?: 'Live' | 'Simulated';
    } = {
      delivered: false,
      reason: 'Saved to student Weekly Reports.',
    };

    if (params.deliverToParentIfEligible !== false) {
      const hasConsent = parentLink?.consentStatus === 'Granted';
      let acceptedInvitation: typeof parentInvitations.$inferSelect | undefined;
      let guardian: typeof parentGuardians.$inferSelect | undefined;

      if (hasConsent && parentLink?.parentGuardianId) {
        const invRows = await db
          .select()
          .from(parentInvitations)
          .where(
            and(
              eq(parentInvitations.parentLinkId, parentLink.id),
              eq(parentInvitations.status, 'Accepted')
            )
          )
          .limit(1);
        acceptedInvitation = invRows[0];

        if (acceptedInvitation) {
          const [g] = await db
            .select()
            .from(parentGuardians)
            .where(eq(parentGuardians.id, acceptedInvitation.parentGuardianId))
            .limit(1);
          guardian = g;
        }
      }

      if (!hasConsent || !acceptedInvitation || !guardian) {
        deliveryStatus = 'SkippedNoConsent';
        deliveryInfo = {
          delivered: false,
          reason: !hasConsent
            ? 'Parent sharing consent is not granted.'
            : 'Parent invitation has not been accepted yet.',
        };
      } else {
        const dedupKey = `WeeklySummaryMessenger:${period.id}:${period.startDate}`;
        const alreadySent =
          !params.forceNewReport && (await hasNotificationWithDedupKey(dedupKey));

        if (alreadySent) {
          deliveryStatus = 'Generated';
          deliveryInfo = {
            delivered: false,
            reason: 'Weekly summary already delivered for this allowance period.',
          };
        } else {
          const lines = [
            `PadalaTrack Weekly Summary for ${student.fullName}`,
            `Week: ${period.startDate} to ${period.nextPadalaDate}`,
            `Starting Allowance: ${formatPeso(centsToNumber(startCents))}`,
            `Total Expenses: ${formatPeso(centsToNumber(totalCents))}`,
            `Unexpected (Biglaang Gastos): ${formatPeso(centsToNumber(unexpectedCents))}`,
            `Remaining Balance: ${formatPeso(centsToNumber(remainingCents))}`,
          ];

          if (detailLevel === 'FullTransactions' && periodExpenses.length > 0) {
            lines.push('--- Breakdown ---');
            for (const c of categoryBreakdown) {
              lines.push(`• ${c.category}: ${formatPeso(c.total)}`);
            }
            lines.push('--- Transactions ---');
            for (const tx of periodExpenses.slice(0, 10)) {
              lines.push(
                `• ${tx.category}${tx.isUnexpected ? ' [Biglaang Gastos]' : ''}: ${formatPeso(
                  tx.amount
                )}${tx.note ? ` (${tx.note})` : ''}`
              );
            }
          }

          const messengerText = lines.join('\n');
          const res = await sendMessengerWeeklySummary({
            recipientContact: guardian.messengerContact,
            recipientPsid: guardian.messengerPsid,
            text: messengerText,
          });

          deliveryStatus = res.success
            ? res.deliveryMode === 'Live'
              ? 'DeliveredLive'
              : 'DeliveredSimulated'
            : 'Failed';
          sentAt = res.success ? new Date() : null;

          await recordNotificationLog({
            studentId: student.id,
            allowancePeriodId: period.id,
            type: 'WeeklySummaryMessenger',
            channel: 'Messenger',
            recipient: `${guardian.fullName} (${guardian.messengerContact})`,
            message: messengerText,
            status: res.status,
            deliveryMode: res.deliveryMode,
            dedupKey: params.forceNewReport ? null : dedupKey,
            providerResponse: res.providerResponse,
          });

          deliveryInfo = {
            delivered: res.success,
            deliveryMode: res.deliveryMode,
            reason: res.providerResponse,
          };
        }
      }
    }

    const [created] = await db
      .insert(weeklySummaries)
      .values({
        parentLinkId: parentLink?.id ?? null,
        studentId: student.id,
        allowancePeriodId: period.id,
        weekStart: period.startDate,
        startingAllowance: fromCents(startCents),
        totalSpent: fromCents(totalCents),
        remainingBalance: fromCents(remainingCents),
        unexpectedTotal: fromCents(unexpectedCents),
        detailLevel,
        payloadSnapshot,
        deliveryStatus,
        sentAt,
      })
      .returning();

    return {
      summary: {
        ...created,
        startingAllowance: Number(created.startingAllowance),
        totalSpent: Number(created.totalSpent),
        remainingBalance: Number(created.remainingBalance),
        unexpectedTotal: Number(created.unexpectedTotal),
      },
      deliveryInfo,
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    console.error('Database error generating weekly summary:', err);
    throw new Error('Failed to generate weekly summary.', { cause: err });
  }
}
