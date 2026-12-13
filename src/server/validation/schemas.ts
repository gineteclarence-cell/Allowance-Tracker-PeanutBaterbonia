import { z } from 'zod';
import {
  DETAIL_LEVELS,
  EXPENSE_CATEGORIES,
} from '../config/constants.ts';

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  email: z.string().trim().email('Enter a valid email address').max(160).toLowerCase(),
  phoneNumber: z
    .string()
    .trim()
    .regex(/^(\+639|09)\d{9}$/, 'Enter a valid Philippine mobile number (09XXXXXXXXX or +639XXXXXXXXX)')
    .or(z.literal(''))
    .optional()
    .default(''),
  campusProgram: z
    .string()
    .trim()
    .max(160)
    .optional()
    .default('BSIS 4th Year - Sorsogon State University (Bulan Campus)'),
  boardingHouse: z.string().trim().max(160).optional().default(''),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long')
    .max(100),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  phoneNumber: z
    .string()
    .trim()
    .regex(/^(\+639|09)\d{9}$/, 'Enter a valid Philippine mobile number (09XXXXXXXXX or +639XXXXXXXXX)')
    .or(z.literal('')),
  campusProgram: z.string().trim().min(2).max(160),
  boardingHouse: z.string().trim().max(160),
});

export const createAllowanceSchema = z
  .object({
    startingAmount: z
      .union([z.number(), z.string()])
      .transform((val) => Number(val))
      .refine((n) => Number.isFinite(n) && n > 0 && n <= 100000, {
        message: 'Starting allowance must be greater than ₱0 and up to ₱100,000',
      }),
    startDate: z.string().regex(isoDateRegex, 'Start date must be YYYY-MM-DD'),
    nextPadalaDate: z.string().regex(isoDateRegex, 'Next padala date must be YYYY-MM-DD'),
  })
  .refine((data) => data.nextPadalaDate > data.startDate, {
    message: 'Next padala date must be strictly after the start date',
    path: ['nextPadalaDate'],
  });

export const updateAllowanceSchema = z
  .object({
    startingAmount: z
      .union([z.number(), z.string()])
      .transform((val) => Number(val))
      .refine((n) => Number.isFinite(n) && n > 0 && n <= 100000, {
        message: 'Starting allowance must be greater than ₱0 and up to ₱100,000',
      })
      .optional(),
    startDate: z.string().regex(isoDateRegex, 'Start date must be YYYY-MM-DD').optional(),
    nextPadalaDate: z
      .string()
      .regex(isoDateRegex, 'Next padala date must be YYYY-MM-DD')
      .optional(),
    status: z.enum(['Closed']).optional(),
  });

export const createExpenseSchema = z.object({
  allowancePeriodId: z.string().uuid('Invalid allowance period ID').optional(),
  amount: z
    .union([z.number(), z.string()])
    .transform((val) => Number(val))
    .refine((n) => Number.isFinite(n) && n > 0 && n <= 100000, {
      message: 'Expense amount must be greater than ₱0',
    }),
  category: z.enum(EXPENSE_CATEGORIES),
  isUnexpected: z.boolean().default(false),
  note: z.string().trim().max(400, 'Note cannot exceed 400 characters').optional().default(''),
  spentAt: z.string().datetime({ offset: true }).or(z.string().min(1)).optional(),
});

export const updateExpenseSchema = z.object({
  amount: z
    .union([z.number(), z.string()])
    .transform((val) => Number(val))
    .refine((n) => Number.isFinite(n) && n > 0 && n <= 100000, {
      message: 'Expense amount must be greater than ₱0',
    })
    .optional(),
  category: z.enum(EXPENSE_CATEGORIES).optional(),
  isUnexpected: z.boolean().optional(),
  note: z.string().trim().max(400).optional(),
  spentAt: z.string().min(1).optional(),
});

export const nudgeSettingsSchema = z.object({
  thresholdDays: z
    .number()
    .int()
    .min(0, 'Threshold days must be between 0 and 7')
    .max(7, 'Threshold days must be between 0 and 7'),
  smsEnabled: z.boolean(),
  weekendReminderEnabled: z.boolean(),
});

export const consentSchema = z.object({
  consentStatus: z.enum(['Granted', 'Revoked']),
  detailLevel: z.enum(DETAIL_LEVELS),
});

export const createInvitationSchema = z.object({
  parentFullName: z.string().trim().min(2, 'Parent or guardian name is required').max(120),
  messengerContact: z
    .string()
    .trim()
    .min(3, 'Provide a Messenger handle, name, or contact identifier')
    .max(160),
  relationship: z.string().trim().max(60).optional().default('Parent / Guardian'),
});

export const invitationResponseSchema = z.object({
  decision: z.enum(['Accepted', 'Declined']),
  messengerPsid: z.string().trim().max(120).optional(),
});

export const testNotificationSchema = z.object({
  kind: z.enum(['low_balance_sms', 'weekend_reminder_sms', 'weekly_summary_messenger']),
});
