import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Plus,
  Receipt,
  Wallet,
} from 'lucide-react';
import {
  CategoryBreakdownChart,
  SpendingProgressBar,
  WeeklySpendingChart,
} from '../components/Charts.tsx';
import {
  AlertBanner,
  Button,
  EmptyState,
  SkeletonBlock,
  StatusBadge,
  SummaryCard,
} from '../components/ui.tsx';
import { apiFetch, formatCurrency, formatDateTimeManila, formatShortDate } from '../lib/api.ts';
import {
  AppScreen,
  DashboardOverview,
  ExpenseBreakdownResponse,
  SpendingTrendResponse,
} from '../types/domain.ts';

export function DashboardPage({
  onNavigate,
  onQuickAddExpense,
}: {
  onNavigate: (screen: AppScreen) => void;
  onQuickAddExpense: () => void;
}) {
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [breakdown, setBreakdown] = useState<ExpenseBreakdownResponse | null>(null);
  const [trend, setTrend] = useState<SpendingTrendResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, bd, tr] = await Promise.all([
        apiFetch<DashboardOverview>('/api/dashboard/overview'),
        apiFetch<ExpenseBreakdownResponse>('/api/dashboard/expense-breakdown'),
        apiFetch<SpendingTrendResponse>('/api/dashboard/spending-trend'),
      ]);
      setOverview(ov);
      setBreakdown(bd);
      setTrend(tr);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load dashboard overview.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-10 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <SkeletonBlock className="h-32" />
          <SkeletonBlock className="h-32" />
          <SkeletonBlock className="h-32" />
          <SkeletonBlock className="h-32" />
        </div>
        <SkeletonBlock className="h-64" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <AlertBanner tone="error" title="Could not load dashboard" message={error} />
        <Button onClick={() => void loadDashboard()}>Retry</Button>
      </div>
    );
  }

  const period = overview?.activePeriod;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C2B3A]">
            Allowance Overview
          </h1>
          <p className="mt-1 text-sm text-[#475467]">
            Track remaining weekly funds, daily spending, and unexpected expenses.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {period ? (
            <Button onClick={onQuickAddExpense}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Record Expense
            </Button>
          ) : (
            <Button onClick={() => onNavigate('allowance')}>
              <Wallet className="h-4 w-4" aria-hidden="true" />
              Set Weekly Allowance
            </Button>
          )}
        </div>
      </div>

      {!period ? (
        <EmptyState
          icon={<Wallet className="h-6 w-6" aria-hidden="true" />}
          title="No active weekly allowance yet"
          description="Set up your weekly padala amount, start date, and next padala date to begin tracking your daily expenses and remaining balance."
          actionLabel="Set Up Weekly Allowance"
          onAction={() => onNavigate('allowance')}
        />
      ) : (
        <>
          {/* Status Warning Banner if LowBalance or Depleted */}
          {period.status === 'LowBalance' && (
            <AlertBanner
              tone="warning"
              title="Low-Balance Nudge Active"
              message={`You have ${period.daysRemaining} day(s) left before your next padala on ${formatShortDate(
                period.nextPadalaDate
              )}. Remaining balance is ${formatCurrency(period.remainingBalance)}.`}
            />
          )}
          {period.status === 'Depleted' && (
            <AlertBanner
              tone="error"
              title="Weekly Allowance Depleted"
              message={`Your recorded expenses have reached or exceeded your starting allowance of ${formatCurrency(
                period.startingAmount
              )}.`}
            />
          )}

          {/* Primary Focal Anchor + Supporting KPIs */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm font-medium text-[#475467]">
                    Remaining Allowance
                  </span>
                  <StatusBadge status={period.status} />
                </div>
                <p
                  className={`font-mono-num text-4xl sm:text-5xl font-bold tracking-tight ${
                    period.remainingBalance <= 0
                      ? 'text-[#B42318]'
                      : 'text-[#16345C]'
                  }`}
                >
                  {formatCurrency(period.remainingBalance)}
                </p>
                <p className="text-sm text-[#475467]">
                  Period: {formatShortDate(period.startDate)} –{' '}
                  {formatShortDate(period.nextPadalaDate)}
                </p>
              </div>

              <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-[#F7F9FC] px-5 py-4">
                <CalendarClock
                  className="h-8 w-8 text-[#3478C8] shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs font-medium text-[#475467]">
                    Days Left Before Next Padala
                  </p>
                  <p className="font-mono-num text-2xl sm:text-3xl font-bold text-[#1C2B3A]">
                    {period.daysRemaining}{' '}
                    <span className="text-base font-normal text-[#475467]">
                      {period.daysRemaining === 1 ? 'day' : 'days'}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            <SpendingProgressBar
              spentPercentage={period.spentPercentage}
              startingAmount={period.startingAmount}
              totalExpenses={period.totalExpenses}
              status={period.status}
            />
          </div>

          {/* Secondary Metric Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <SummaryCard
              label="Total Weekly Allowance"
              value={formatCurrency(period.startingAmount)}
              subtext={`Started ${formatShortDate(period.startDate)}`}
            />
            <SummaryCard
              label="Total Expenses"
              value={formatCurrency(period.totalExpenses)}
              subtext={`${period.spentPercentage}% of weekly budget`}
            />
            <SummaryCard
              label="Unexpected (Biglaang Gastos)"
              value={formatCurrency(period.unexpectedTotal)}
              subtext={
                period.totalExpenses > 0
                  ? `${Math.round(
                      (period.unexpectedTotal / period.totalExpenses) * 100
                    )}% of total expenses`
                  : 'No unexpected expenses logged'
              }
            />
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-lg font-semibold text-[#1C2B3A]">
                Weekly Spending Trend
              </h2>
              <p className="text-sm text-[#475467] mt-0.5 mb-4">
                Daily planned spending compared against unexpected biglaang gastos.
              </p>
              <WeeklySpendingChart days={trend?.days ?? []} />
            </section>

            <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-lg font-semibold text-[#1C2B3A]">
                Breakdown by Category
              </h2>
              <p className="text-sm text-[#475467] mt-0.5 mb-4">
                Where your allowance has been spent this period.
              </p>
              <CategoryBreakdownChart categories={breakdown?.categories ?? []} />
            </section>
          </div>

          {/* Recent Transactions & Unexpected Expenses */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between gap-4 mb-4">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#1C2B3A]">
                    Recent Transactions
                  </h2>
                  <p className="text-sm text-[#475467]">
                    Latest expenses in your current allowance period.
                  </p>
                </div>
                <Button
                  variant="ghost"
                  onClick={() => onNavigate('expenses')}
                  className="text-[#16345C]"
                >
                  View All
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>

              {overview.recentTransactions.length === 0 ? (
                <div className="py-8 text-center">
                  <Receipt
                    className="mx-auto h-8 w-8 text-slate-400"
                    aria-hidden="true"
                  />
                  <p className="mt-2 text-sm text-[#475467]">
                    No expenses recorded yet for this week.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {overview.recentTransactions.map((tx) => (
                    <li
                      key={tx.id}
                      className="py-3 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-semibold text-[#1C2B3A]">
                          <span>{tx.category}</span>
                          {tx.isUnexpected && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#92400E]">
                              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                              Biglaang Gastos
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#475467] truncate mt-0.5">
                          {tx.note || 'No note'} · {formatDateTimeManila(tx.spentAt)}
                        </p>
                      </div>
                      <span className="font-mono-num text-sm font-semibold text-[#1C2B3A] shrink-0">
                        {formatCurrency(tx.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between gap-4 mb-4">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#1C2B3A]">
                    Unexpected Expenses
                  </h2>
                  <p className="text-sm text-[#475467]">
                    Flagged as Biglaang Gastos this week.
                  </p>
                </div>
              </div>

              {overview.unexpectedTransactions.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#475467]">
                  No unexpected expenses logged in this period.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {overview.unexpectedTransactions.map((tx) => (
                    <li
                      key={tx.id}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#92400E]">
                          {tx.category}
                        </p>
                        <p className="text-xs text-[#475467] truncate mt-0.5">
                          {tx.note || 'Unexpected expense'} ·{' '}
                          {formatDateTimeManila(tx.spentAt)}
                        </p>
                      </div>
                      <span className="font-mono-num text-sm font-semibold text-[#92400E] shrink-0">
                        {formatCurrency(tx.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
