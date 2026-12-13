import React from 'react';
import { formatCurrency } from '../lib/api.ts';
import { AllowanceStatus } from '../types/domain.ts';

export function SpendingProgressBar({
  spentPercentage,
  startingAmount,
  totalExpenses,
  status,
}: {
  spentPercentage: number;
  startingAmount: number;
  totalExpenses: number;
  status: AllowanceStatus;
}) {
  const clamped = Math.min(100, Math.max(0, spentPercentage));
  const barColor =
    status === 'Depleted' || totalExpenses >= startingAmount
      ? 'bg-[#D64545]'
      : status === 'LowBalance' || clamped >= 75
        ? 'bg-[#E9A23B]'
        : 'bg-[#3478C8]';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-[#1C2B3A]">
          Weekly Allowance Used
        </span>
        <span className="font-mono-num font-semibold text-[#1C2B3A]">
          {clamped}% ({formatCurrency(totalExpenses)} of {formatCurrency(startingAmount)})
        </span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Weekly allowance spending progress"
        className="h-3 w-full overflow-hidden rounded-full bg-slate-200"
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

export function WeeklySpendingChart({
  days,
}: {
  days: {
    date: string;
    label: string;
    regular: number;
    unexpected: number;
    total: number;
  }[];
}) {
  if (days.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-[#475467]">
        No daily spending data recorded for this period yet.
      </p>
    );
  }

  const maxTotal = Math.max(...days.map((d) => d.total), 100);
  const chartHeight = 160;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4 text-xs text-[#475467]">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm bg-[#3478C8]" aria-hidden="true" />
          Planned Expenses
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm bg-[#E9A23B]" aria-hidden="true" />
          Unexpected (Biglaang Gastos)
        </span>
      </div>

      <div className="overflow-x-auto pb-2">
        <div
          className="grid items-end gap-2 min-w-[420px]"
          style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
        >
          {days.map((day) => {
            const regularHeight = Math.round((day.regular / maxTotal) * chartHeight);
            const unexpectedHeight = Math.round(
              (day.unexpected / maxTotal) * chartHeight
            );

            return (
              <div
                key={day.date}
                className="flex flex-col items-center gap-1.5"
                title={`${day.label}: ${formatCurrency(day.total)} (Unexpected: ${formatCurrency(
                  day.unexpected
                )})`}
              >
                <span className="font-mono-num text-[11px] text-[#475467]">
                  {day.total > 0 ? `₱${Math.round(day.total)}` : ''}
                </span>
                <div
                  className="flex w-full max-w-[36px] flex-col justify-end rounded-t-md bg-slate-100"
                  style={{ height: `${chartHeight}px` }}
                >
                  {day.unexpected > 0 && (
                    <div
                      className="w-full rounded-t-sm bg-[#E9A23B]"
                      style={{ height: `${Math.max(4, unexpectedHeight)}px` }}
                    />
                  )}
                  {day.regular > 0 && (
                    <div
                      className={`w-full bg-[#3478C8] ${
                        day.unexpected === 0 ? 'rounded-t-sm' : ''
                      }`}
                      style={{ height: `${Math.max(4, regularHeight)}px` }}
                    />
                  )}
                </div>
                <span className="text-[11px] font-medium text-[#475467] whitespace-nowrap">
                  {day.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const CATEGORY_BAR_COLORS: Record<string, string> = {
  Food: 'bg-[#16345C]',
  Transportation: 'bg-[#3478C8]',
  'School Requirements': 'bg-[#249B67]',
  Social: 'bg-[#6366F1]',
  Emergency: 'bg-[#D64545]',
  Other: 'bg-slate-500',
};

export function CategoryBreakdownChart({
  categories,
}: {
  categories: {
    category: string;
    total: number;
    unexpectedTotal: number;
    count: number;
    percentage: number;
  }[];
}) {
  const active = categories.filter((c) => c.total > 0);
  if (active.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-[#475467]">
        Record expenses to see your spending breakdown by category.
      </p>
    );
  }

  return (
    <div className="space-y-3.5">
      {categories.map((cat) => (
        <div key={cat.category} className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-sm">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-medium text-[#1C2B3A] truncate">
                {cat.category}
              </span>
              <span className="text-xs text-[#475467]">
                {cat.count} {cat.count === 1 ? 'item' : 'items'}
              </span>
            </div>
            <div className="font-mono-num text-sm font-semibold text-[#1C2B3A] whitespace-nowrap">
              {formatCurrency(cat.total)}{' '}
              <span className="text-xs font-normal text-[#475467]">
                ({cat.percentage}%)
              </span>
            </div>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full ${
                CATEGORY_BAR_COLORS[cat.category] || 'bg-[#3478C8]'
              }`}
              style={{ width: `${cat.percentage}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
