import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  Lock,
  ShieldAlert,
  X,
} from 'lucide-react';
import { AllowanceStatus } from '../types/domain.ts';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'md' | 'lg';
  loading?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  className = '',
  disabled,
  children,
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed';

  const sizeClass =
    size === 'lg' ? 'min-h-[48px] px-5 py-3 text-base' : 'min-h-[44px] px-4 py-2.5 text-sm';

  const variants: Record<string, string> = {
    primary: 'bg-[#16345C] text-white hover:bg-[#102644]',
    secondary:
      'bg-white text-[#16345C] border border-slate-300 hover:bg-slate-50',
    danger: 'bg-[#B42318] text-white hover:bg-[#912018]',
    ghost: 'bg-transparent text-[#1C2B3A] hover:bg-slate-100',
  };

  return (
    <button
      type={props.type || 'button'}
      disabled={disabled || loading}
      className={`${base} ${sizeClass} ${variants[variant]} ${className}`}
      {...props}
    >
      {loading && (
        <span
          className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}

interface InputFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  id: string;
  error?: string;
  hint?: string;
}

export function InputField({
  label,
  id,
  error,
  hint,
  className = '',
  ...props
}: InputFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className="text-sm font-medium text-[#1C2B3A]"
      >
        {label}
        {props.required && <span className="text-[#B42318] ml-1" aria-hidden="true">*</span>}
      </label>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={`min-h-[44px] w-full rounded-lg border bg-white px-3.5 py-2.5 text-base text-[#1C2B3A] placeholder:text-slate-400 transition-colors ${
          error
            ? 'border-[#B42318] focus:border-[#B42318]'
            : 'border-slate-300 focus:border-[#3478C8]'
        } ${className}`}
        {...props}
      />
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-[#475467]">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-[#B42318]">
          {error}
        </p>
      )}
    </div>
  );
}

interface SelectFieldProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  id: string;
  error?: string;
  options: { value: string; label: string }[];
}

export function SelectField({
  label,
  id,
  error,
  options,
  className = '',
  ...props
}: SelectFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-[#1C2B3A]">
        {label}
        {props.required && <span className="text-[#B42318] ml-1" aria-hidden="true">*</span>}
      </label>
      <select
        id={id}
        aria-invalid={Boolean(error)}
        className={`min-h-[44px] w-full rounded-lg border bg-white px-3.5 py-2.5 text-base text-[#1C2B3A] transition-colors ${
          error ? 'border-[#B42318]' : 'border-slate-300 focus:border-[#3478C8]'
        } ${className}`}
        {...props}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && (
        <p role="alert" className="text-xs font-medium text-[#B42318]">
          {error}
        </p>
      )}
    </div>
  );
}

export function StatusBadge({ status }: { status: AllowanceStatus }) {
  const configs: Record<
    AllowanceStatus,
    { label: string; classes: string; Icon: React.ComponentType<{ className?: string }> }
  > = {
    Active: {
      label: 'Active Period',
      classes: 'bg-[#ECFDF3] text-[#146C43] border-[#ABEFC6]',
      Icon: CheckCircle2,
    },
    LowBalance: {
      label: 'Low Balance',
      classes: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
      Icon: AlertTriangle,
    },
    Depleted: {
      label: 'Depleted',
      classes: 'bg-[#FEF2F2] text-[#B42318] border-[#FECACA]',
      Icon: ShieldAlert,
    },
    Closed: {
      label: 'Closed',
      classes: 'bg-slate-100 text-slate-700 border-slate-300',
      Icon: Lock,
    },
  };

  const cfg = configs[status] ?? configs.Active;
  const Icon = cfg.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 ${cfg.classes}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function AlertBanner({
  tone,
  title,
  message,
  onDismiss,
}: {
  tone: 'success' | 'warning' | 'error' | 'info';
  title?: string;
  message: string;
  onDismiss?: () => void;
}) {
  const styles = {
    success: {
      wrap: 'bg-[#ECFDF3] border-[#ABEFC6] text-[#146C43]',
      Icon: CheckCircle2,
    },
    warning: {
      wrap: 'bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]',
      Icon: AlertTriangle,
    },
    error: {
      wrap: 'bg-[#FEF2F2] border-[#FECACA] text-[#B42318]',
      Icon: AlertCircle,
    },
    info: {
      wrap: 'bg-[#EFF6FF] border-[#BFDBFE] text-[#16345C]',
      Icon: Info,
    },
  }[tone];

  const Icon = styles.Icon;

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-start justify-between gap-3 rounded-xl border p-4 ${styles.wrap}`}
    >
      <div className="flex items-start gap-3">
        <Icon className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-sm leading-relaxed">
          {title && <p className="font-semibold mb-0.5">{title}</p>}
          <p>{message}</p>
        </div>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg hover:bg-black/5 cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function SummaryCard({
  label,
  value,
  subtext,
  emphasis = false,
}: {
  label: string;
  value: string;
  subtext?: string;
  emphasis?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border p-5 ${
        emphasis
          ? 'bg-[#16345C] text-white border-[#16345C]'
          : 'bg-white text-[#1C2B3A] border-slate-200'
      }`}
    >
      <p
        className={`text-sm font-medium ${
          emphasis ? 'text-slate-200' : 'text-[#475467]'
        }`}
      >
        {label}
      </p>
      <p className="mt-2 font-mono-num text-2xl sm:text-3xl font-semibold tracking-tight">
        {value}
      </p>
      {subtext && (
        <p
          className={`mt-1.5 text-xs ${
            emphasis ? 'text-slate-200' : 'text-[#475467]'
          }`}
        >
          {subtext}
        </p>
      )}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  confirmVariant = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  confirmVariant?: 'danger' | 'primary';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <h3
          id="confirm-dialog-title"
          className="text-lg font-semibold text-[#1C2B3A]"
        >
          {title}
        </h3>
        <p className="mt-2 text-base text-[#475467] leading-relaxed">
          {description}
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant={confirmVariant}
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-[#16345C]">
        {icon}
      </div>
      <h3 className="mt-4 text-lg font-semibold text-[#1C2B3A]">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-base text-[#475467]">
        {description}
      </p>
      {actionLabel && onAction && (
        <div className="mt-6 flex justify-center">
          <Button onClick={onAction}>{actionLabel}</Button>
        </div>
      )}
    </div>
  );
}

export function SkeletonBlock({ className = 'h-24 w-full' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-xl bg-slate-200/80 ${className}`}
      aria-hidden="true"
    />
  );
}
