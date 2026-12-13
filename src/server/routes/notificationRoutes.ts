import { Router } from 'express';
import { isMessengerConfigured } from '../adapters/messengerAdapter.ts';
import { isSmsGatewayConfigured } from '../adapters/smsAdapter.ts';
import { APP_TIMEZONE, getWeekendKey } from '../config/constants.ts';
import { AppError } from '../errors.ts';
import { AuthRequest, requireAuth } from '../middleware/auth.ts';
import { getOpenAllowancePeriod } from '../services/allowanceService.ts';
import {
  dispatchLowBalanceSms,
  dispatchWeekendReminderSms,
  getStudentNotificationLogs,
} from '../services/notificationService.ts';
import { getNudgeSettings } from '../services/settingsService.ts';
import { generateAndDeliverWeeklySummary } from '../services/summaryService.ts';
import { handleRouteError, parseBody } from '../utils/http.ts';
import { testNotificationSchema } from '../validation/schemas.ts';

const router = Router();
router.use(requireAuth);

router.get('/', async (req: AuthRequest, res) => {
  try {
    const logs = await getStudentNotificationLogs(req.student!.id, 60);
    res.json({
      logs,
      integrations: {
        smsConfigured: isSmsGatewayConfigured(),
        messengerConfigured: isMessengerConfigured(),
        timezone: APP_TIMEZONE,
      },
    });
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.post('/test', async (req: AuthRequest, res) => {
  try {
    const body = parseBody(testNotificationSchema, req.body);
    const student = req.student!;
    const openPeriod = await getOpenAllowancePeriod(student.id);

    if (!openPeriod) {
      throw new AppError(
        'Set up an active weekly allowance period before testing notifications.',
        400,
        'NO_ACTIVE_PERIOD'
      );
    }

    if (body.kind === 'low_balance_sms') {
      const settings = await getNudgeSettings(student.id);
      if (!settings.smsEnabled) {
        throw new AppError(
          'SMS notifications are currently disabled in Low-Balance Settings. Enable SMS to run a test.',
          400,
          'SMS_DISABLED'
        );
      }

      const dispatch = await dispatchLowBalanceSms({
        studentId: student.id,
        studentName: student.fullName,
        phoneNumber: student.phoneNumber,
        allowancePeriodId: openPeriod.id,
        remainingBalance: openPeriod.remainingBalance,
        daysRemaining: openPeriod.daysRemaining,
        nextPadalaDate: openPeriod.nextPadalaDate,
        isDepleted: openPeriod.remainingBalance <= 0,
        skipDedup: true,
      });

      return res.json({ dispatch });
    }

    if (body.kind === 'weekend_reminder_sms') {
      const settings = await getNudgeSettings(student.id);
      if (!settings.weekendReminderEnabled) {
        throw new AppError(
          'Weekend reminders are currently disabled in Low-Balance Settings. Enable them first.',
          400,
          'WEEKEND_REMINDER_DISABLED'
        );
      }

      const dispatch = await dispatchWeekendReminderSms({
        studentId: student.id,
        studentName: student.fullName,
        phoneNumber: student.phoneNumber,
        allowancePeriodId: openPeriod.id,
        remainingBalance: openPeriod.remainingBalance,
        weekendKey: getWeekendKey(APP_TIMEZONE),
        skipDedup: true,
      });

      return res.json({ dispatch });
    }

    // weekly_summary_messenger
    const summaryResult = await generateAndDeliverWeeklySummary({
      studentId: student.id,
      allowancePeriodId: openPeriod.id,
      deliverToParentIfEligible: true,
      forceNewReport: true,
    });

    return res.json({ summaryResult });
  } catch (err) {
    handleRouteError(res, err);
  }
});

export default router;
