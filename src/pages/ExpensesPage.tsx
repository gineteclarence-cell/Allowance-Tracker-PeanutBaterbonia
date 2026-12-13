import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Edit3,
  Plus,
  Receipt,
  Search,
  Trash2,
} from 'lucide-react';
import {
  AlertBanner,
  Button,
  ConfirmDialog,
  EmptyState,
  InputField,
  SelectField,
  SkeletonBlock,
} from '../components/ui.tsx';
import { apiFetch, formatCurrency, formatDateTimeManila } from '../lib/api.ts';
import {
  AllowancePeriod,
  EXPENSE_CATEGORIES,
  Expense,
  ExpenseCategory,
} from '../types/domain.ts';

function toLocalDateTimeInput(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d);

  const get = (t: string) => parts.find((p) => p.type === t)?.value || '00';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
}

export function ExpensesPage({
  initialSubView = 'history',
  onClearSubView,
}: {
  initialSubView?: 'history' | 'add';
  onClearSubView?: () => void;
}) {
  const [subView, setSubView] = useState<'history' | 'add' | 'edit' | 'details'>(
    initialSubView
  );
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [openPeriod, setOpenPeriod] = useState<AllowancePeriod | null>(null);
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);

  // Filters
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [unexpectedOnly, setUnexpectedOnly] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');

  // Form state
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Food');
  const [isUnexpected, setIsUnexpected] = useState(false);
  const [note, setNote] = useState('');
  const [spentAt, setSpentAt] = useState(toLocalDateTimeInput());

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (initialSubView === 'add') {
      setAmount('');
      setCategory('Food');
      setIsUnexpected(false);
      setNote('');
      setSpentAt(toLocalDateTimeInput());
      setSubView('add');
      onClearSubView?.();
    }
  }, [initialSubView, onClearSubView]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (categoryFilter !== 'All') params.set('category', categoryFilter);
      if (unexpectedOnly) params.set('unexpectedOnly', 'true');
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
      if (search.trim()) params.set('search', search.trim());

      const [expRes, allowRes] = await Promise.all([
        apiFetch<{ expenses: Expense[] }>(`/api/expenses?${params.toString()}`),
        apiFetch<{ allowances: AllowancePeriod[] }>('/api/allowances'),
      ]);

      setExpenses(expRes.expenses);
      const open = allowRes.allowances.find((a) => a.status !== 'Closed') ?? null;
      setOpenPeriod(open);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load expenses.');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, unexpectedOnly, startDate, endDate, search]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openAddForm = () => {
    setAmount('');
    setCategory('Food');
    setIsUnexpected(false);
    setNote('');
    setSpentAt(toLocalDateTimeInput());
    setError(null);
    setSuccess(null);
    setSubView('add');
  };

  const openEditForm = (exp: Expense) => {
    setSelectedExpense(exp);
    setAmount(String(exp.amount));
    setCategory(exp.category);
    setIsUnexpected(exp.isUnexpected);
    setNote(exp.note);
    setSpentAt(toLocalDateTimeInput(exp.spentAt));
    setError(null);
    setSuccess(null);
    setSubView('edit');
  };

  const openDetails = async (exp: Expense) => {
    setError(null);
    try {
      const res = await apiFetch<{ expense: Expense }>(`/api/expenses/${exp.id}`);
      setSelectedExpense(res.expense);
      setSubView('details');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load expense details.');
    }
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const isoSpentAt = new Date(`${spentAt}:00+08:00`).toISOString();

      if (subView === 'add') {
        const res = await apiFetch<{ expense: Expense; period: AllowancePeriod }>(
          '/api/expenses',
          {
            method: 'POST',
            body: JSON.stringify({
              allowancePeriodId: openPeriod?.id,
              amount: Number(amount),
              category,
              isUnexpected,
              note,
              spentAt: isoSpentAt,
            }),
          }
        );
        setSuccess(
          `Expense of ${formatCurrency(res.expense.amount)} recorded. Remaining balance: ${formatCurrency(
            res.period.remainingBalance
          )}.`
        );
      } else if (subView === 'edit' && selectedExpense) {
        const res = await apiFetch<{ expense: Expense; period: AllowancePeriod }>(
          `/api/expenses/${selectedExpense.id}`,
          {
            method: 'PUT',
            body: JSON.stringify({
              amount: Number(amount),
              category,
              isUnexpected,
              note,
              spentAt: isoSpentAt,
            }),
          }
        );
        setSuccess(
          `Expense updated. Remaining balance recalculated to ${formatCurrency(
            res.period.remainingBalance
          )}.`
        );
      }

      setSubView('history');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save expense.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await apiFetch<{ period: AllowancePeriod }>(
        `/api/expenses/${deleteTarget.id}`,
        { method: 'DELETE' }
      );
      setDeleteTarget(null);
      setSubView('history');
      setSuccess(
        `Expense deleted. Remaining balance updated to ${formatCurrency(
          res.period.remainingBalance
        )}.`
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete expense.');
    } finally {
      setDeleting(false);
    }
  };

  const unexpectedExpenses = expenses.filter((e) => e.isUnexpected);
  const unexpectedSum = unexpectedExpenses.reduce((acc, e) => acc + e.amount, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C2B3A]">
            {subView === 'add'
              ? 'Add Expense'
              : subView === 'edit'
                ? 'Edit Expense'
                : subView === 'details'
                  ? 'Expense Details'
                  : 'Expense History'}
          </h1>
          <p className="mt-1 text-sm text-[#475467]">
            Record daily spending, flag unexpected expenses (biglaang gastos), and filter history.
          </p>
        </div>

        {subView === 'history' ? (
          <Button onClick={openAddForm} disabled={!openPeriod}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Expense
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => setSubView('history')}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to History
          </Button>
        )}
      </div>

      {error && (
        <AlertBanner tone="error" message={error} onDismiss={() => setError(null)} />
      )}
      {success && (
        <AlertBanner tone="success" message={success} onDismiss={() => setSuccess(null)} />
      )}

      {!openPeriod && subView === 'history' && (
        <AlertBanner
          tone="warning"
          title="No active allowance period"
          message="Set up a weekly allowance period under the Allowance tab before recording new expenses."
        />
      )}

      {/* ADD / EDIT EXPENSE FORM */}
      {(subView === 'add' || subView === 'edit') && (
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          {!openPeriod && subView === 'add' ? (
            <AlertBanner
              tone="error"
              message="Cannot record an expense without an open allowance period. Go to Allowance Management to set up your weekly budget first."
            />
          ) : (
            <form onSubmit={handleSaveExpense} className="space-y-5 max-w-xl">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <InputField
                  id="expense-amount"
                  label="Expense Amount (₱)"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />

                <SelectField
                  id="expense-category"
                  label="Expense Category"
                  required
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                  options={EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c }))}
                />
              </div>

              <InputField
                id="expense-spent-at"
                label="Date & Time (Asia/Manila)"
                type="datetime-local"
                required
                value={spentAt}
                onChange={(e) => setSpentAt(e.target.value)}
              />

              {/* Unexpected Expense Checkbox */}
              <div className="rounded-xl border border-slate-200 bg-[#F7F9FC] p-4">
                <label
                  htmlFor="expense-unexpected"
                  className="flex items-start gap-3 cursor-pointer min-h-[44px]"
                >
                  <input
                    id="expense-unexpected"
                    type="checkbox"
                    checked={isUnexpected}
                    onChange={(e) => setIsUnexpected(e.target.checked)}
                    className="mt-1 h-5 w-5 rounded border-slate-300 text-[#16345C] accent-[#16345C]"
                  />
                  <div>
                    <span className="block text-sm font-semibold text-[#1C2B3A]">
                      Unexpected Expense (Biglaang Gastos)
                    </span>
                    <span className="block text-xs text-[#475467] mt-0.5">
                      Mark this if the cost was unplanned (e.g., sudden project printouts,
                      emergency tricycle fare, or urgent personal necessities).
                    </span>
                  </div>
                </label>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="expense-note" className="text-sm font-medium text-[#1C2B3A]">
                  Optional Note
                </label>
                <textarea
                  id="expense-note"
                  rows={3}
                  maxLength={400}
                  placeholder="e.g., Group capstone binding fee or late-night meal"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-[#1C2B3A] placeholder:text-slate-400 focus:border-[#3478C8]"
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <Button type="submit" loading={saving}>
                  {subView === 'add' ? 'Save Expense' : 'Update Expense'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setSubView('history')}
                >
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* EXPENSE DETAILS VIEW */}
      {subView === 'details' && selectedExpense && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-6 max-w-2xl">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#475467]">
                {selectedExpense.category}
                {selectedExpense.isUnexpected ? ' · Unexpected Expense (Biglaang Gastos)' : ''}
              </p>
              <p className="mt-1 font-mono-num text-3xl font-bold text-[#16345C]">
                {formatCurrency(selectedExpense.amount)}
              </p>
            </div>

            {selectedExpense.periodStatus !== 'Closed' && (
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  onClick={() => openEditForm(selectedExpense)}
                >
                  <Edit3 className="h-4 w-4" aria-hidden="true" />
                  Edit
                </Button>
                <Button
                  variant="danger"
                  onClick={() => setDeleteTarget(selectedExpense)}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Delete
                </Button>
              </div>
            )}
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-200 pt-5 text-sm">
            <div>
              <dt className="text-[#475467]">Date &amp; Time</dt>
              <dd className="mt-1 font-medium text-[#1C2B3A]">
                {formatDateTimeManila(selectedExpense.spentAt)}
              </dd>
            </div>
            <div>
              <dt className="text-[#475467]">Classification</dt>
              <dd className="mt-1 font-medium text-[#1C2B3A]">
                {selectedExpense.isUnexpected
                  ? 'Unexpected Expense (Biglaang Gastos)'
                  : 'Planned / Regular Expense'}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[#475467]">Note</dt>
              <dd className="mt-1 text-[#1C2B3A]">
                {selectedExpense.note || 'No note provided.'}
              </dd>
            </div>
          </dl>

          {selectedExpense.periodStatus === 'Closed' && (
            <AlertBanner
              tone="info"
              message="This transaction belongs to a closed allowance period and cannot be edited or deleted."
            />
          )}
        </section>
      )}

      {/* EXPENSE HISTORY VIEW */}
      {subView === 'history' && (
        <>
          {/* Filter Bar */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="exp-search" className="text-sm font-medium text-[#1C2B3A]">
                  Search Notes
                </label>
                <div className="relative">
                  <Search
                    className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    id="exp-search"
                    type="search"
                    placeholder="Search expense notes..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-base text-[#1C2B3A] focus:border-[#3478C8]"
                  />
                </div>
              </div>

              <SelectField
                id="exp-filter-cat"
                label="Category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                options={[
                  { value: 'All', label: 'All Categories' },
                  ...EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c })),
                ]}
              />

              <InputField
                id="exp-start-date"
                label="From Date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />

              <InputField
                id="exp-end-date"
                label="To Date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label
                htmlFor="exp-filter-unexpected"
                className="inline-flex items-center gap-2.5 min-h-[44px] cursor-pointer text-sm font-medium text-[#1C2B3A]"
              >
                <input
                  id="exp-filter-unexpected"
                  type="checkbox"
                  checked={unexpectedOnly}
                  onChange={(e) => setUnexpectedOnly(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-[#16345C]"
                />
                <span>Show Unexpected Expenses (Biglaang Gastos) Only</span>
              </label>

              {(categoryFilter !== 'All' ||
                unexpectedOnly ||
                startDate ||
                endDate ||
                search) && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setCategoryFilter('All');
                    setUnexpectedOnly(false);
                    setStartDate('');
                    setEndDate('');
                    setSearch('');
                  }}
                >
                  Clear Filters
                </Button>
              )}
            </div>
          </section>

          {loading ? (
            <SkeletonBlock className="h-64" />
          ) : expenses.length === 0 ? (
            <EmptyState
              icon={<Receipt className="h-6 w-6" aria-hidden="true" />}
              title="No expenses match your view"
              description={
                openPeriod
                  ? 'Record your daily boarding-house expenses to monitor your balance and unexpected spending.'
                  : 'Set up an active allowance period first, then log your expenses.'
              }
              actionLabel={openPeriod ? 'Record First Expense' : undefined}
              onAction={openPeriod ? openAddForm : undefined}
            />
          ) : (
            <div className="space-y-6">
              {/* Separate Unexpected Expenses Highlight Section */}
              {unexpectedExpenses.length > 0 && !unexpectedOnly && (
                <section className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2 text-[#92400E]">
                      <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <h2 className="font-display text-base font-semibold">
                        Unexpected Expenses (Biglaang Gastos)
                      </h2>
                    </div>
                    <span className="font-mono-num text-base font-bold text-[#92400E]">
                      {formatCurrency(unexpectedSum)} ({unexpectedExpenses.length}{' '}
                      {unexpectedExpenses.length === 1 ? 'item' : 'items'})
                    </span>
                  </div>
                  <div className="divide-y divide-[#FDE68A]">
                    {unexpectedExpenses.slice(0, 5).map((tx) => (
                      <div
                        key={tx.id}
                        className="py-2.5 flex items-center justify-between gap-4 text-sm"
                      >
                        <button
                          type="button"
                          onClick={() => void openDetails(tx)}
                          className="text-left min-w-0 hover:underline cursor-pointer"
                        >
                          <span className="font-semibold text-[#1C2B3A]">
                            {tx.category}
                          </span>
                          <span className="text-[#475467]">
                            {' '}
                            · {tx.note || 'No note'} · {formatDateTimeManila(tx.spentAt)}
                          </span>
                        </button>
                        <span className="font-mono-num font-semibold text-[#92400E] shrink-0">
                          {formatCurrency(tx.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Full Expense History Table */}
              <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-[#475467]">
                        <th className="py-3.5 px-4">Date &amp; Time</th>
                        <th className="py-3.5 px-4">Category</th>
                        <th className="py-3.5 px-4">Note</th>
                        <th className="py-3.5 px-4 text-right">Amount</th>
                        <th className="py-3.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {expenses.map((exp) => (
                        <tr key={exp.id} className="hover:bg-slate-50">
                          <td className="py-3 px-4 text-[#475467] whitespace-nowrap">
                            {formatDateTimeManila(exp.spentAt)}
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-medium text-[#1C2B3A]">
                              {exp.category}
                            </span>
                            {exp.isUnexpected && (
                              <span className="ml-2 inline-flex items-center gap-1 text-xs font-semibold text-[#92400E]">
                                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                                Biglaang Gastos
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-[#475467] max-w-xs truncate">
                            {exp.note || '—'}
                          </td>
                          <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#1C2B3A] whitespace-nowrap">
                            {formatCurrency(exp.amount)}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => void openDetails(exp)}
                                className="min-h-[36px] px-2.5 rounded-md text-xs font-semibold text-[#16345C] hover:bg-slate-100 cursor-pointer"
                              >
                                View
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditForm(exp)}
                                className="min-h-[36px] px-2.5 rounded-md text-xs font-semibold text-[#3478C8] hover:bg-slate-100 cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(exp)}
                                className="min-h-[36px] px-2.5 rounded-md text-xs font-semibold text-[#B42318] hover:bg-[#FEF2F2] cursor-pointer"
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete expense?"
        description={
          deleteTarget
            ? `Remove this ${deleteTarget.category} expense of ${formatCurrency(
                deleteTarget.amount
              )}? Your remaining allowance balance will recalculate immediately.`
            : ''
        }
        confirmLabel="Delete Expense"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
