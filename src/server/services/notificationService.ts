import { desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { notificationLogs } from '../../db/schema.ts';
import { sendSmsViaGateway } from '../adapters/smsAdapter.ts';
import { formatPeso } from '../config/constants.ts';

export async function hasNotificationWithDedupKey(dedupKey: string): Promise<boolean> {
  try {
    const existing = await db
      .select({ id: notificationLogs.id })
      .from(notificationLogs)
      .where(eq(notificationLogs.dedupKey, dedupKey))
      .limit(1);
    return existing.length > 0;
  } catch (err) {
    console.error('Error checking notification dedup key:', err);
    return false;
  }
}

export async function recordNotificationLog(input: {
  studentId: string;
  allowancePeriodId?: string | null;
  type:
    | 'LowBalanceSMS'
    | 'DepletedSMS'
    | 'WeekendReminderSMS'
    | 'ParentInvitationMessenger'
    | 'WeeklySummaryMessenger';
  channel: 'SMS' | 'Messenger';
  recipient: string;
  message: string;
  status: 'DeliveredLive' | 'Simulated' | 'Failed' | 'Skipped';
  deliveryMode: 'Live' | 'Simulated';
  dedupKey?: string | null;
  providerResponse?: string | null;
}) {
  try {
    const [inserted] = await db
      .insert(notificationLogs)
      .values({
        studentId: input.studentId,
        allowancePeriodId: input.allowancePeriodId ?? null,
        type: input.type,
        channel: input.channel,
        recipient: input.recipient,
        message: input.message,
        status: input.status,
        deliveryMode: input.deliveryMode,
        dedupKey: input.dedupKey ?? null,
        providerResponse: input.providerResponse ?? null,
      })
      .onConflictDoNothing({ target: notificationLogs.dedupKey })
      .returning();

    return inserted || null;
  } catch (err) {
    console.error('Failed to persist notification log:', err);
    throw new Error('Failed to record notification log.', { cause: err });
  }
}

export async function dispatchLowBalanceSms(params: {
  studentId: string;
  studentName: string;
  phoneNumber: string;
  allowancePeriodId: string;
  remainingBalance: number;
  daysRemaining: number;
  nextPadalaDate: string;
  isDepleted?: boolean;
  skipDedup?: boolean;
}) {
  const type = params.isDepleted ? 'DepletedSMS' : 'LowBalanceSMS';
  const dedupKey = params.skipDedup
    ? null
    : `${type}:${params.allowancePeriodId}`;

  if (dedupKey && (await hasNotificationWithDedupKey(dedupKey))) {
    return { skipped: true, reason: 'Already notified for this period' };
  }

  const message = params.isDepleted
    ? `PadalaTrack Alert (${params.studentName}): Your weekly allowance has reached ${formatPeso(
        params.remainingBalance
      )} with ${params.daysRemaining} day(s) left before your ${params.nextPadalaDate} padala. Avoid non-essential spending.`
    : `PadalaTrack Low-Balance Nudge (${params.studentName}): Only ${params.daysRemaining} day(s) left before ${params.nextPadalaDate} padala. Remaining balance: ${formatPeso(
        params.remainingBalance
      )}. Track every peso!`;

  const result = await sendSmsViaGateway({
    to: params.phoneNumber,
    message,
  });

  const log = await recordNotificationLog({
    studentId: params.studentId,
    allowancePeriodId: params.allowancePeriodId,
    type,
    channel: 'SMS',
    recipient: params.phoneNumber || 'No mobile number set',
    message,
    status: result.status,
    deliveryMode: result.deliveryMode,
    dedupKey,
    providerResponse: result.providerResponse,
  });

  return { skipped: false, result, log };
}

export async function dispatchWeekendReminderSms(params: {
  studentId: string;
  studentName: string;
  phoneNumber: string;
  allowancePeriodId: string;
  remainingBalance: number;
  weekendKey: string;
  skipDedup?: boolean;
}) {
  const dedupKey = params.skipDedup
    ? null
    : `WeekendReminderSMS:${params.studentId}:${params.weekendKey}`;

  if (dedupKey && (await hasNotificationWithDedupKey(dedupKey))) {
    return { skipped: true, reason: 'Already sent for this weekend' };
  }

  const message = `PadalaTrack Weekend Check-in (${params.studentName}): Have you logged your weekend expenses & biglaang gastos? Remaining allowance: ${formatPeso(
    params.remainingBalance
  )}.`;

  const result = await sendSmsViaGateway({
    to: params.phoneNumber,
    message,
  });

  const log = await recordNotificationLog({
    studentId: params.studentId,
    allowancePeriodId: params.allowancePeriodId,
    type: 'WeekendReminderSMS',
    channel: 'SMS',
    recipient: params.phoneNumber || 'No mobile number set',
    message,
    status: result.status,
    deliveryMode: result.deliveryMode,
    dedupKey,
    providerResponse: result.providerResponse,
  });

  return { skipped: false, result, log };
}

export async function getStudentNotificationLogs(studentId: string, limit = 50) {
  try {
    return await db
      .select()
      .from(notificationLogs)
      .where(eq(notificationLogs.studentId, studentId))
      .orderBy(desc(notificationLogs.createdAt))
      .limit(limit);
  } catch (err) {
    console.error('Database error loading notification logs:', err);
    throw new Error('Failed to load notification history.', { cause: err });
  }
}
