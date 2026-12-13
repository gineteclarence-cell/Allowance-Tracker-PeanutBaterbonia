import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  FileBarChart2,
  Printer,
  Send,
  ShieldOff,
} from 'lucide-react';
import {
  AlertBanner,
  Button,
  EmptyState,
  SkeletonBlock,
  SummaryCard,
} from '../components/ui.tsx';
import { apiFetch, formatCurrency, formatDateTimeManila } from '../lib/api.ts';
import { WeeklySummary } from '../types/domain.ts';

export function ReportsPage() {
  const [summaries, setSummaries] = useState<WeeklySummary[]>([]);
  const [selected, setSelected] = useState<WeeklySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ summaries: WeeklySummary[] }>('/api/reports/weekly');
      setSummaries(res.summaries);
      setSelected((prev) =>
        prev
          ? res.summaries.find((s) => s.id === prev.id) ?? res.summaries[0] ?? null
          : res.summaries[0] ?? null
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load weekly reports.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{
        summary: WeeklySummary;
        deliveryInfo: { delivered: boolean; reason: string };
      }>('/api/reports/weekly/generate', {
        method: 'POST',
        body: JSON.stringify({ deliverToParent: true }),
      });
      setSelected(res.summary);
      setNotice(
        res.deliveryInfo.delivered
          ? `One-page weekly summary generated and processed for Messenger delivery (${res.deliveryInfo.reason}).`
          : `Weekly summary generated for your records. Parent Messenger delivery skipped: ${res.deliveryInfo.reason}`
      );
      await loadReports();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate weekly summary.');
    } finally {
      setGenerating(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-10 w-64" />
        <SkeletonBlock className="h-64" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C2B3A]">
            Weekly Reports
          </h1>
          <p className="mt-1 text-sm text-[#475467]">
            One-page weekly spending summaries honoring your parent-sharing privacy level.
          </p>
        </div>

        <Button onClick={handleGenerate} loading={generating}>
          <Send className="h-4 w-4" aria-hidden="true" />
          Generate Weekly Summary
        </Button>
      </div>

      {error && (
        <AlertBanner tone="error" message={error} onDismiss={() => setError(null)} />
      )}
      {notice && (
        <AlertBanner tone="info" message={notice} onDismiss={() => setNotice(null)} />
      )}

      {summaries.length === 0 ? (
        <EmptyState
          icon={<FileBarChart2 className="h-6 w-6" aria-hidden="true" />}
          title="No weekly summaries generated yet"
          description="Generate a one-page weekly summary from your active allowance period. If you have granted consent and your parent accepted their invitation, it will also be delivered via Messenger."
          actionLabel="Generate First Weekly Summary"
          onAction={handleGenerate}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* History List */}
          <aside className="lg:col-span-4 rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
            <div className="p-4">
              <h2 className="font-display text-base font-semibold text-[#1C2B3A]">
                Generated Summaries
              </h2>
            </div>
            {summaries.map((item) => {
              const isSelected = selected?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelected(item)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#EFF6FF]' : 'hover:bg-slate-50'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#1C2B3A]">
                    {item.payloadSnapshot.weekCovered}
                  </p>
                  <p className="mt-1 font-mono-num text-xs text-[#475467]">
                    Spent {formatCurrency(item.totalSpent)} · Left{' '}
                    {formatCurrency(item.remainingBalance)}
                  </p>
                  <p className="mt-1 text-xs text-[#475467]">
                    {item.detailLevel === 'FullTransactions'
                      ? 'Full Transactions'
                      : 'Totals Only'}{' '}
                    · {item.deliveryStatus}
                  </p>
                </button>
              );
            })}
          </aside>

          {/* One-Page Summary Preview */}
          {selected && (
            <section className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
                <div>
                  <p className="text-xs font-semibold text-[#3478C8]">
                    One-Page Weekly Allowance Summary
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-[#1C2B3A]">
                    {selected.payloadSnapshot.studentName}
                  </h2>
                  <p className="text-sm text-[#475467]">
                    {selected.payloadSnapshot.campusProgram} · Week Covered:{' '}
                    {selected.payloadSnapshot.weekCovered}
                  </p>
                </div>

                <Button variant="secondary" onClick={() => window.print()}>
                  <Printer className="h-4 w-4" aria-hidden="true" />
                  Print Summary
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <SummaryCard
                  label="Starting Allowance"
                  value={formatCurrency(selected.startingAllowance)}
                />
                <SummaryCard
                  label="Total Expenses"
                  value={formatCurrency(selected.totalSpent)}
                />
                <SummaryCard
                  label="Biglaang Gastos"
                  value={formatCurrency(selected.unexpectedTotal)}
                />
                <SummaryCard
                  label="Remaining Balance"
                  value={formatCurrency(selected.remainingBalance)}
                  emphasis
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-[#475467]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#1C2B3A]">
                  {selected.deliveryStatus.startsWith('Delivered') ? (
                    <CheckCircle2 className="h-4 w-4 text-[#146C43]" aria-hidden="true" />
                  ) : (
                    <ShieldOff className="h-4 w-4 text-[#475467]" aria-hidden="true" />
                  )}
                  Delivery Status: {selected.deliveryStatus}
                </span>
                <span>·</span>
                <span>
                  Detail Level:{' '}
                  {selected.detailLevel === 'FullTransactions'
                    ? 'Full Transactions'
                    : 'Totals Only'}
                </span>
                <span>·</span>
                <span>Generated: {formatDateTimeManila(selected.createdAt)}</span>
              </div>

              {/* Category Breakdown */}
              <div>
                <h3 className="font-display text-base font-semibold text-[#1C2B3A] mb-3">
                  Spending Breakdown
                </h3>
                {selected.payloadSnapshot.categoryBreakdown.length === 0 ? (
                  <p className="text-sm text-[#475467]">
                    No categorized expenses recorded for this week.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                    {selected.payloadSnapshot.categoryBreakdown.map((item) => (
                      <div
                        key={item.category}
                        className="flex items-center justify-between px-4 py-2.5 text-sm"
                      >
                        <span className="font-medium text-[#1C2B3A]">
                          {item.category}
                        </span>
                        <span className="font-mono-num font-semibold text-[#1C2B3A]">
                          {formatCurrency(item.total)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Transactions (only when detailLevel === 'FullTransactions') */}
              {selected.detailLevel === 'FullTransactions' ? (
                <div>
                  <h3 className="font-display text-base font-semibold text-[#1C2B3A] mb-3">
                    Itemized Transactions
                  </h3>
                  {!selected.payloadSnapshot.transactions?.length ? (
                    <p className="text-sm text-[#475467]">No transactions recorded.</p>
                  ) : (
                    <div className="overflow-x-auto border border-slate-200 rounded-lg">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-[#475467]">
                            <th className="py-2.5 px-3">Date</th>
                            <th className="py-2.5 px-3">Category</th>
                            <th className="py-2.5 px-3">Note</th>
                            <th className="py-2.5 px-3 text-right">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {selected.payloadSnapshot.transactions.map((tx) => (
                            <tr key={tx.id}>
                              <td className="py-2.5 px-3 text-[#475467] whitespace-nowrap">
                                {formatDateTimeManila(tx.spentAt)}
                              </td>
                              <td className="py-2.5 px-3 font-medium text-[#1C2B3A]">
                                {tx.category}
                                {tx.isUnexpected ? ' (Biglaang Gastos)' : ''}
                              </td>
                              <td className="py-2.5 px-3 text-[#475467]">
                                {tx.note || '—'}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono-num font-semibold">
                                {formatCurrency(tx.amount)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ) : (
                <AlertBanner
                  tone="info"
                  message="This summary uses Totals Only privacy mode — individual transaction notes and timestamps are hidden."
                />
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
