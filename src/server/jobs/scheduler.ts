import cron from 'node-cron';
import { and, eq, ne } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  allowancePeriods,
  nudgeSettings,
  parentInvitations,
  parentLinks,
  students,
} from '../../db/schema.ts';
import { APP_TIMEZONE, getWeekendKey } from '../config/constants.ts';
import { enrichAllowancePeriod } from '../services/allowanceService.ts';
import { dispatchWeekendReminderSms } from '../services/notificationService.ts';
import { generateAndDeliverWeeklySummary } from '../services/summaryService.ts';

let schedulerStarted = false;

export async function runWeekendRemindersJob() {
  const weekendKey = getWeekendKey(APP_TIMEZONE);
  const results = {
    processed: 0,
    sent: 0,
    skipped: 0,
    errors: 0,
  };

  try {
    const eligibleRows = await db
      .select({
        student: students,
        settings: nudgeSettings,
        period: allowancePeriods,
      })
      .from(allowancePeriods)
      .innerJoin(students, eq(allowancePeriods.studentId, students.id))
      .innerJoin(nudgeSettings, eq(nudgeSettings.studentId, students.id))
      .where(
        and(
          ne(allowancePeriods.status, 'Closed'),
          eq(nudgeSettings.weekendReminderEnabled, true)
        )
      );

    for (const row of eligibleRows) {
      results.processed += 1;
      try {
        const enriched = await enrichAllowancePeriod(row.period);
        const dispatch = await dispatchWeekendReminderSms({
          studentId: row.student.id,
          studentName: row.student.fullName,
          phoneNumber: row.student.phoneNumber,
          allowancePeriodId: row.period.id,
          remainingBalance: enriched.remainingBalance,
          weekendKey,
        });

        if (dispatch.skipped) {
          results.skipped += 1;
        } else {
          results.sent += 1;
        }
      } catch (err) {
        results.errors += 1;
        console.error(`Weekend reminder error for student ${row.student.id}:`, err);
      }
    }
  } catch (err) {
    console.error('Weekend reminder batch job failed:', err);
  }

  return results;
}

export async function runWeeklySummariesJob() {
  const results = {
    processed: 0,
    delivered: 0,
    skipped: 0,
    errors: 0,
  };

  try {
    const eligibleLinks = await db
      .select({
        studentId: parentLinks.studentId,
        periodId: allowancePeriods.id,
      })
      .from(parentLinks)
      .innerJoin(
        parentInvitations,
        and(
          eq(parentInvitations.parentLinkId, parentLinks.id),
          eq(parentInvitations.status, 'Accepted')
        )
      )
      .innerJoin(
        allowancePeriods,
        and(
          eq(allowancePeriods.studentId, parentLinks.studentId),
          ne(allowancePeriods.status, 'Closed')
        )
      )
      .where(eq(parentLinks.consentStatus, 'Granted'));

    for (const row of eligibleLinks) {
      results.processed += 1;
      try {
        const outcome = await generateAndDeliverWeeklySummary({
          studentId: row.studentId,
          allowancePeriodId: row.periodId,
          deliverToParentIfEligible: true,
        });
        if (outcome.deliveryInfo.delivered) {
          results.delivered += 1;
        } else {
          results.skipped += 1;
        }
      } catch (err) {
        results.errors += 1;
        console.error(`Weekly summary job error for student ${row.studentId}:`, err);
      }
    }
  } catch (err) {
    console.error('Weekly summary batch job failed:', err);
  }

  return results;
}

export function startScheduledJobs() {
  if (schedulerStarted) return;
  schedulerStarted = true;

  // Weekend Reminder: Saturdays & Sundays at 09:00 Asia/Manila
  cron.schedule(
    '0 9 * * 6,0',
    () => {
      void runWeekendRemindersJob();
    },
    { timezone: APP_TIMEZONE }
  );

  // Weekly Parent Summary: Sundays at 20:00 Asia/Manila
  cron.schedule(
    '0 20 * * 0',
    () => {
      void runWeeklySummariesJob();
    },
    { timezone: APP_TIMEZONE }
  );
}
