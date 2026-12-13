export type AllowanceStatus = 'Active' | 'LowBalance' | 'Depleted' | 'Closed';

export type ExpenseCategory =
  | 'Food'
  | 'Transportation'
  | 'School Requirements'
  | 'Social'
  | 'Emergency'
  | 'Other';

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Food',
  'Transportation',
  'School Requirements',
  'Social',
  'Emergency',
  'Other',
];

export interface Student {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  campusProgram: string;
  boardingHouse: string;
  hasFirebaseLink: boolean;
  createdAt: string;
}

export interface AllowancePeriod {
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
  lowBalanceNotifiedAt: string | null;
  depletedNotifiedAt: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Expense {
  id: string;
  allowancePeriodId: string;
  studentId: string;
  amount: number;
  category: ExpenseCategory;
  isUnexpected: boolean;
  note: string;
  spentAt: string;
  createdAt: string;
  updatedAt: string;
  periodStatus?: AllowanceStatus;
}

export interface NudgeSetting {
  id: string;
  studentId: string;
  thresholdDays: number;
  smsEnabled: boolean;
  weekendReminderEnabled: boolean;
  updatedAt: string;
}

export interface ParentGuardian {
  id: string;
  fullName: string;
  messengerPsid: string | null;
  messengerContact: string;
  relationship: string;
  createdAt: string;
}

export interface ParentLink {
  id: string;
  studentId: string;
  parentGuardianId: string | null;
  consentStatus: 'None' | 'Granted' | 'Revoked';
  detailLevel: 'TotalsOnly' | 'FullTransactions';
  dateConsented: string | null;
  dateRevoked: string | null;
  updatedAt: string;
}

export interface ParentInvitationItem {
  id: string;
  status: 'Pending' | 'Accepted' | 'Declined' | 'Revoked';
  channel: string;
  deliveryMode: 'Live' | 'Simulated';
  invitationToken: string;
  sentAt: string;
  respondedAt: string | null;
  parentName: string;
  messengerContact: string;
  relationship: string;
}

export interface ParentSharingState {
  parentLink: ParentLink;
  parentGuardian: ParentGuardian | null;
  invitations: ParentInvitationItem[];
  isEligibleForSummaryDelivery: boolean;
}

export interface WeeklySummarySnapshot {
  studentName: string;
  campusProgram: string;
  weekCovered: string;
  periodStatus: AllowanceStatus;
  startingAllowance: number;
  totalExpenses: number;
  remainingBalance: number;
  unexpectedTotal: number;
  detailLevel: 'TotalsOnly' | 'FullTransactions';
  categoryBreakdown: { category: string; total: number }[];
  transactions?: {
    id: string;
    amount: number;
    category: string;
    isUnexpected: boolean;
    note: string;
    spentAt: string;
  }[];
}

export interface WeeklySummary {
  id: string;
  parentLinkId: string | null;
  studentId: string;
  allowancePeriodId: string;
  weekStart: string;
  startingAllowance: number;
  totalSpent: number;
  remainingBalance: number;
  unexpectedTotal: number;
  detailLevel: 'TotalsOnly' | 'FullTransactions';
  payloadSnapshot: WeeklySummarySnapshot;
  deliveryStatus: string;
  sentAt: string | null;
  createdAt: string;
}

export interface NotificationLog {
  id: string;
  studentId: string;
  allowancePeriodId: string | null;
  type: string;
  channel: 'SMS' | 'Messenger';
  recipient: string;
  message: string;
  status: 'DeliveredLive' | 'Simulated' | 'Failed' | 'Skipped';
  deliveryMode: 'Live' | 'Simulated';
  providerResponse: string | null;
  createdAt: string;
}

export interface DashboardOverview {
  hasActivePeriod: boolean;
  activePeriod: AllowancePeriod | null;
  recentTransactions: Expense[];
  unexpectedTransactions: Expense[];
  nudgeSetting: NudgeSetting | null;
  consentStatus: 'None' | 'Granted' | 'Revoked';
}

export interface ExpenseBreakdownResponse {
  periodId: string | null;
  total: number;
  categories: {
    category: ExpenseCategory;
    total: number;
    unexpectedTotal: number;
    count: number;
    percentage: number;
  }[];
}

export interface SpendingTrendResponse {
  periodId: string | null;
  days: {
    date: string;
    label: string;
    regular: number;
    unexpected: number;
    total: number;
  }[];
}

export type AppScreen =
  | 'dashboard'
  | 'allowance'
  | 'expenses'
  | 'reports'
  | 'parent-sharing'
  | 'notifications'
  | 'settings';
