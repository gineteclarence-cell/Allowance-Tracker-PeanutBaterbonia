import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Edit3, Lock, Plus, Wallet } from 'lucide-react';
import {
  AlertBanner,
  Button,
  ConfirmDialog,
  EmptyState,
  InputField,
  SkeletonBlock,
  StatusBadge,
  SummaryCard,
} from '../components/ui.tsx';
import { apiFetch, formatCurrency, formatShortDate } from '../lib/api.ts';
import { AllowancePeriod } from '../types/domain.ts';

function todayManilaIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const utc = Date.UTC(y, m - 1, d) + days * 86_400_000;
  return new Date(utc).toISOString().slice(0, 10);
}

export function AllowancePage() {
  const [allowances, setAllowances] = useState<AllowancePeriod[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Selected period for Allowance Details view
  const [selectedPeriod, setSelectedPeriod] = useState<AllowancePeriod | null>(null);
  const [mode, setMode] = useState<'list' | 'setup' | 'edit'>('list');

  // Form fields
  const [amount, setAmount] = useState('1500');
  const [startDate, setStartDate] = useState(todayManilaIso());
  const [nextPadalaDate, setNextPadalaDate] = useState(addDaysIso(todayManilaIso(), 7));
  const [saving, setSaving] = useState(false);

  // Close confirmation dialog
  const [closeTarget, setCloseTarget] = useState<AllowancePeriod | null>(null);
  const [closing, setClosing] = useState(false);

  const loadAllowances = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ allowances: AllowancePeriod[] }>('/api/allowances');
      setAllowances(res.allowances);
      const open = res.allowances.find((p) => p.status !== 'Closed') ?? res.allowances[0] ?? null;
      setSelectedPeriod(open);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load allowance periods.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllowances();
  }, [loadAllowances]);

  const openPeriod = allowances.find((p) => p.status !== 'Closed');

  const handleOpenSetup = () => {
    const today = todayManilaIso();
    setAmount('1500');
    setStartDate(today);
    setNextPadalaDate(addDaysIso(today, 7));
    setError(null);
    setSuccess(null);
    setMode('setup');
  };

  const handleOpenEdit = (period: AllowancePeriod) => {
    setSelectedPeriod(period);
    setAmount(String(period.startingAmount));
    setStartDate(period.startDate);
    setNextPadalaDate(period.nextPadalaDate);
    setError(null);
    setSuccess(null);
    setMode('edit');
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const res = await apiFetch<{ allowance: AllowancePeriod }>('/api/allowances', {
        method: 'POST',
        body: JSON.stringify({
          startingAmount: Number(amount),
          startDate,
          nextPadalaDate,
        }),
      });
      setSuccess('Weekly allowance period created.');
      setMode('list');
      await loadAllowances();
      setSelectedPeriod(res.allowance);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create allowance.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPeriod) return;
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const res = await apiFetch<{ allowance: AllowancePeriod }>(
        `/api/allowances/${selectedPeriod.id}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            startingAmount: Number(amount),
            startDate,
            nextPadalaDate,
          }),
        }
      );
      setSuccess('Allowance period updated and balance recalculated.');
      setMode('list');
      await loadAllowances();
      setSelectedPeriod(res.allowance);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update allowance.');
    } finally {
      setSaving(false);
    }
  };

  const handleClosePeriod = async () => {
    if (!closeTarget) return;
    setClosing(true);
    setError(null);
    setSuccess(null);
    try {
      await apiFetch(`/api/allowances/${closeTarget.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'Closed' }),
      });
      setCloseTarget(null);
      setSuccess(
        'Allowance period closed. Closed periods cannot be reopened and no new expenses can be added to them.'
      );
      await loadAllowances();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to close allowance period.');
    } finally {
      setClosing(false);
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
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C2B3A]">
            Allowance Management
          </h1>
          <p className="mt-1 text-sm text-[#475467]">
            Configure your weekly padala amount, next padala date, and inspect period details.
          </p>
        </div>
        {mode === 'list' && !openPeriod && (
          <Button onClick={handleOpenSetup}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Set Weekly Allowance
          </Button>
        )}
      </div>

      {error && (
        <AlertBanner tone="error" message={error} onDismiss={() => setError(null)} />
      )}
      {success && (
        <AlertBanner tone="success" message={success} onDismiss={() => setSuccess(null)} />
      )}

      {/* Allowance Setup or Edit Form */}
      {(mode === 'setup' || mode === 'edit') && (
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-xl font-semibold text-[#1C2B3A]">
            {mode === 'setup' ? 'Allowance Setup' : 'Edit Allowance Period'}
          </h2>
          <p className="mt-1 text-sm text-[#475467]">
            {mode === 'setup'
              ? 'Enter your weekly padala budget and expected next padala date.'
              : 'Update the allowance amount or dates. Remaining balance will recalculate automatically.'}
          </p>

          <form
            onSubmit={mode === 'setup' ? handleCreate : handleUpdate}
            className="mt-6 space-y-5 max-w-xl"
          >
            <InputField
              id="allowance-amount"
              label="Weekly Allowance Amount (₱)"
              type="number"
              step="0.01"
              min="1"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <InputField
                id="allowance-start"
                label="Allowance Start Date"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
              <InputField
                id="allowance-next"
                label="Next Padala Date"
                type="date"
                required
                value={nextPadalaDate}
                onChange={(e) => setNextPadalaDate(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap gap-3">
              <Button type="submit" loading={saving}>
                {mode === 'setup' ? 'Start Allowance Period' : 'Save Changes'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setMode('list')}
              >
                Cancel
              </Button>
            </div>
          </form>
        </section>
      )}

      {/* Allowance Details */}
      {mode === 'list' && allowances.length === 0 ? (
        <EmptyState
          icon={<Wallet className="h-6 w-6" aria-hidden="true" />}
          title="No allowance periods configured"
          description="Create your first weekly allowance period to begin monitoring your balance and days left before your next padala."
          actionLabel="Set Up Weekly Allowance"
          onAction={handleOpenSetup}
        />
      ) : null}

      {mode === 'list' && selectedPeriod && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="font-display text-xl font-semibold text-[#1C2B3A]">
                  Allowance Details
                </h2>
                <StatusBadge status={selectedPeriod.status} />
              </div>
              <p className="text-sm text-[#475467]">
                {formatShortDate(selectedPeriod.startDate)} to{' '}
                {formatShortDate(selectedPeriod.nextPadalaDate)}
              </p>
            </div>

            {selectedPeriod.status !== 'Closed' && (
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="secondary"
                  onClick={() => handleOpenEdit(selectedPeriod)}
                >
                  <Edit3 className="h-4 w-4" aria-hidden="true" />
                  Edit Period
                </Button>
                <Button
                  variant="danger"
                  onClick={() => setCloseTarget(selectedPeriod)}
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  Close Period
                </Button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <SummaryCard
              label="Starting Allowance"
              value={formatCurrency(selectedPeriod.startingAmount)}
            />
            <SummaryCard
              label="Total Expenses"
              value={formatCurrency(selectedPeriod.totalExpenses)}
              subtext={`Unexpected: ${formatCurrency(selectedPeriod.unexpectedTotal)}`}
            />
            <SummaryCard
              label="Remaining Balance"
              value={formatCurrency(selectedPeriod.remainingBalance)}
              emphasis
            />
            <SummaryCard
              label="Days Remaining"
              value={`${selectedPeriod.daysRemaining} ${
                selectedPeriod.daysRemaining === 1 ? 'day' : 'days'
              }`}
              subtext={`Next padala: ${formatShortDate(selectedPeriod.nextPadalaDate)}`}
            />
          </div>

          {selectedPeriod.status === 'Closed' && (
            <AlertBanner
              tone="info"
              message="This allowance period is closed. Closed periods are read-only and cannot be reopened."
            />
          )}
        </section>
      )}

      {/* Historical & All Allowance Periods Table */}
      {mode === 'list' && allowances.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1C2B3A]">
                All Allowance Periods
              </h2>
              <p className="text-sm text-[#475467]">
                Select any period to inspect its balance breakdown.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-[#475467]">
                  <th className="py-3 pr-4">Period Dates</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Starting</th>
                  <th className="py-3 px-4 text-right">Spent</th>
                  <th className="py-3 pl-4 text-right">Remaining</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {allowances.map((p) => {
                  const isSelected = selectedPeriod?.id === p.id;
                  return (
                    <tr
                      key={p.id}
                      onClick={() => setSelectedPeriod(p)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-[#EFF6FF]' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-3 pr-4 font-medium text-[#1C2B3A] whitespace-nowrap">
                        <span className="inline-flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-[#475467]" aria-hidden="true" />
                          {formatShortDate(p.startDate)} – {formatShortDate(p.nextPadalaDate)}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={p.status} />
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num">
                        {formatCurrency(p.startingAmount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num">
                        {formatCurrency(p.totalExpenses)}
                      </td>
                      <td className="py-3 pl-4 text-right font-mono-num font-semibold">
                        {formatCurrency(p.remainingBalance)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <ConfirmDialog
        open={Boolean(closeTarget)}
        title="Close allowance period?"
        description="Once closed, this allowance period cannot be reopened and no further expenses can be added or edited inside it. You will be able to start a new weekly allowance period afterward."
        confirmLabel="Close Period"
        loading={closing}
        onConfirm={handleClosePeriod}
        onCancel={() => setCloseTarget(null)}
      />
    </div>
  );
}
