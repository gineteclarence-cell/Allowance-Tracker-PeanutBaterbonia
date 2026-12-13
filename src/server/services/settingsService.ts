import { and, eq, ne } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { allowancePeriods, nudgeSettings } from '../../db/schema.ts';
import { recalculatePeriodAndNotify } from './allowanceService.ts';

export async function getNudgeSettings(studentId: string) {
  try {
    const [existing] = await db
      .select()
      .from(nudgeSettings)
      .where(eq(nudgeSettings.studentId, studentId))
      .limit(1);

    if (existing) return existing;

    const [created] = await db
      .insert(nudgeSettings)
      .values({
        studentId,
        thresholdDays: 2,
        smsEnabled: true,
        weekendReminderEnabled: true,
      })
      .onConflictDoNothing({ target: nudgeSettings.studentId })
      .returning();

    if (created) return created;

    const [fallback] = await db
      .select()
      .from(nudgeSettings)
      .where(eq(nudgeSettings.studentId, studentId))
      .limit(1);
    return fallback;
  } catch (err) {
    console.error('Database error loading nudge settings:', err);
    throw new Error('Failed to load notification settings.', { cause: err });
  }
}

export async function updateNudgeSettings(
  studentId: string,
  input: {
    thresholdDays: number;
    smsEnabled: boolean;
    weekendReminderEnabled: boolean;
  }
) {
  try {
    const [updated] = await db
      .insert(nudgeSettings)
      .values({
        studentId,
        thresholdDays: input.thresholdDays,
        smsEnabled: input.smsEnabled,
        weekendReminderEnabled: input.weekendReminderEnabled,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: nudgeSettings.studentId,
        set: {
          thresholdDays: input.thresholdDays,
          smsEnabled: input.smsEnabled,
          weekendReminderEnabled: input.weekendReminderEnabled,
          updatedAt: new Date(),
        },
      })
      .returning();

    // Immediately re-evaluate any open allowance period against the new threshold
    const [openPeriod] = await db
      .select({ id: allowancePeriods.id })
      .from(allowancePeriods)
      .where(
        and(
          eq(allowancePeriods.studentId, studentId),
          ne(allowancePeriods.status, 'Closed')
        )
      )
      .limit(1);

    if (openPeriod) {
      await recalculatePeriodAndNotify(openPeriod.id, studentId);
    }

    return updated;
  } catch (err) {
    console.error('Database error updating nudge settings:', err);
    throw new Error('Failed to update notification settings.', { cause: err });
  }
}
