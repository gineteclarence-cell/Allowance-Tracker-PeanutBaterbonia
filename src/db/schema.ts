import { relations } from 'drizzle-orm';
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

export const students = pgTable('students', {
  id: uuid('id').defaultRandom().primaryKey(),
  firebaseUid: text('firebase_uid').unique(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull().unique(),
  phoneNumber: text('phone_number').notNull().default(''),
  campusProgram: text('campus_program')
    .notNull()
    .default('BSIS 4th Year - Sorsogon State University (Bulan Campus)'),
  boardingHouse: text('boarding_house').notNull().default(''),
  passwordHash: text('password_hash'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const parentGuardians = pgTable('parent_guardians', {
  id: uuid('id').defaultRandom().primaryKey(),
  fullName: text('full_name').notNull(),
  messengerPsid: text('messenger_psid').unique(),
  messengerContact: text('messenger_contact').notNull(),
  relationship: text('relationship').notNull().default('Parent / Guardian'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const allowancePeriods = pgTable(
  'allowance_periods',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    startingAmount: numeric('starting_amount', { precision: 12, scale: 2 }).notNull(),
    startDate: date('start_date').notNull(),
    nextPadalaDate: date('next_padala_date').notNull(),
    status: text('status').notNull().default('Active'), // Active | LowBalance | Depleted | Closed
    lowBalanceNotifiedAt: timestamp('low_balance_notified_at', { withTimezone: true }),
    depletedNotifiedAt: timestamp('depleted_notified_at', { withTimezone: true }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_allowance_periods_student_status').on(table.studentId, table.status),
  ]
);

export const expenses = pgTable(
  'expenses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    allowancePeriodId: uuid('allowance_period_id')
      .notNull()
      .references(() => allowancePeriods.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
    category: text('category').notNull(), // Food | Transportation | School Requirements | Social | Emergency | Other
    isUnexpected: boolean('is_unexpected').notNull().default(false),
    note: text('note').notNull().default(''),
    spentAt: timestamp('spent_at', { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_expenses_period_spent_at').on(table.allowancePeriodId, table.spentAt),
    index('idx_expenses_student_category').on(table.studentId, table.category),
  ]
);

export const nudgeSettings = pgTable('nudge_settings', {
  id: uuid('id').defaultRandom().primaryKey(),
  studentId: uuid('student_id')
    .notNull()
    .unique()
    .references(() => students.id, { onDelete: 'cascade' }),
  thresholdDays: integer('threshold_days').notNull().default(2),
  smsEnabled: boolean('sms_enabled').notNull().default(true),
  weekendReminderEnabled: boolean('weekend_reminder_enabled').notNull().default(true),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const parentLinks = pgTable(
  'parent_links',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    studentId: uuid('student_id')
      .notNull()
      .unique()
      .references(() => students.id, { onDelete: 'cascade' }),
    parentGuardianId: uuid('parent_guardian_id').references(() => parentGuardians.id, {
      onDelete: 'set null',
    }),
    consentStatus: text('consent_status').notNull().default('None'), // None | Granted | Revoked
    detailLevel: text('detail_level').notNull().default('TotalsOnly'), // TotalsOnly | FullTransactions
    dateConsented: timestamp('date_consented', { withTimezone: true }),
    dateRevoked: timestamp('date_revoked', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_parent_links_student').on(table.studentId)]
);

export const parentInvitations = pgTable(
  'parent_invitations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    parentLinkId: uuid('parent_link_id')
      .notNull()
      .references(() => parentLinks.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    parentGuardianId: uuid('parent_guardian_id')
      .notNull()
      .references(() => parentGuardians.id, { onDelete: 'cascade' }),
    invitationToken: text('invitation_token').notNull().unique(),
    status: text('status').notNull().default('Pending'), // Pending | Accepted | Declined | Revoked
    channel: text('channel').notNull().default('Messenger'),
    deliveryMode: text('delivery_mode').notNull().default('Simulated'),
    sentAt: timestamp('sent_at', { withTimezone: true }).defaultNow().notNull(),
    respondedAt: timestamp('responded_at', { withTimezone: true }),
  },
  (table) => [index('idx_parent_invitations_student').on(table.studentId)]
);

export const weeklySummaries = pgTable(
  'weekly_summaries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    parentLinkId: uuid('parent_link_id').references(() => parentLinks.id, {
      onDelete: 'set null',
    }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    allowancePeriodId: uuid('allowance_period_id')
      .notNull()
      .references(() => allowancePeriods.id, { onDelete: 'cascade' }),
    weekStart: date('week_start').notNull(),
    startingAllowance: numeric('starting_allowance', { precision: 12, scale: 2 }).notNull(),
    totalSpent: numeric('total_spent', { precision: 12, scale: 2 }).notNull(),
    remainingBalance: numeric('remaining_balance', { precision: 12, scale: 2 }).notNull(),
    unexpectedTotal: numeric('unexpected_total', { precision: 12, scale: 2 }).notNull(),
    detailLevel: text('detail_level').notNull().default('TotalsOnly'),
    payloadSnapshot: jsonb('payload_snapshot').notNull(),
    deliveryStatus: text('delivery_status').notNull().default('Generated'), // Generated | DeliveredLive | DeliveredSimulated | SkippedNoConsent | Failed
    sentAt: timestamp('sent_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_weekly_summaries_student_period').on(table.studentId, table.allowancePeriodId),
  ]
);

export const notificationLogs = pgTable(
  'notification_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    allowancePeriodId: uuid('allowance_period_id').references(() => allowancePeriods.id, {
      onDelete: 'set null',
    }),
    type: text('type').notNull(), // LowBalanceSMS | DepletedSMS | WeekendReminderSMS | ParentInvitationMessenger | WeeklySummaryMessenger
    channel: text('channel').notNull(), // SMS | Messenger
    recipient: text('recipient').notNull(),
    message: text('message').notNull(),
    status: text('status').notNull(), // DeliveredLive | Simulated | Failed | Skipped
    deliveryMode: text('delivery_mode').notNull().default('Simulated'), // Live | Simulated
    dedupKey: text('dedup_key').unique(),
    providerResponse: text('provider_response'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_notification_logs_student_created').on(table.studentId, table.createdAt)]
);

export const studentsRelations = relations(students, ({ many, one }) => ({
  allowancePeriods: many(allowancePeriods),
  expenses: many(expenses),
  nudgeSetting: one(nudgeSettings, {
    fields: [students.id],
    references: [nudgeSettings.studentId],
  }),
  parentLink: one(parentLinks, {
    fields: [students.id],
    references: [parentLinks.studentId],
  }),
  weeklySummaries: many(weeklySummaries),
  notificationLogs: many(notificationLogs),
}));

export const allowancePeriodsRelations = relations(allowancePeriods, ({ one, many }) => ({
  student: one(students, {
    fields: [allowancePeriods.studentId],
    references: [students.id],
  }),
  expenses: many(expenses),
  weeklySummaries: many(weeklySummaries),
}));

export const expensesRelations = relations(expenses, ({ one }) => ({
  allowancePeriod: one(allowancePeriods, {
    fields: [expenses.allowancePeriodId],
    references: [allowancePeriods.id],
  }),
  student: one(students, {
    fields: [expenses.studentId],
    references: [students.id],
  }),
}));

export const parentLinksRelations = relations(parentLinks, ({ one, many }) => ({
  student: one(students, {
    fields: [parentLinks.studentId],
    references: [students.id],
  }),
  parentGuardian: one(parentGuardians, {
    fields: [parentLinks.parentGuardianId],
    references: [parentGuardians.id],
  }),
  invitations: many(parentInvitations),
  weeklySummaries: many(weeklySummaries),
}));

export const parentInvitationsRelations = relations(parentInvitations, ({ one }) => ({
  parentLink: one(parentLinks, {
    fields: [parentInvitations.parentLinkId],
    references: [parentLinks.id],
  }),
  student: one(students, {
    fields: [parentInvitations.studentId],
    references: [students.id],
  }),
  parentGuardian: one(parentGuardians, {
    fields: [parentInvitations.parentGuardianId],
    references: [parentGuardians.id],
  }),
}));
