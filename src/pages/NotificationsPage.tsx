import React, { useCallback, useEffect, useState } from 'react';
import { Bell, MessageSquare, Send, Smartphone } from 'lucide-react';
import {
  AlertBanner,
  Button,
  EmptyState,
  SkeletonBlock,
} from '../components/ui.tsx';
import { apiFetch, formatDateTimeManila } from '../lib/api.ts';
import { NotificationLog } from '../types/domain.ts';

export function NotificationsPage() {
  const [logs, setLogs] = useState<NotificationLog[]>([]);
  const [integrations, setIntegrations] = useState<{
    smsConfigured: boolean;
    messengerConfigured: boolean;
    timezone: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [testingKind, setTestingKind] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{
        logs: NotificationLog[];
        integrations: {
          smsConfigured: boolean;
          messengerConfigured: boolean;
          timezone: string;
        };
      }>('/api/notifications');
      setLogs(res.logs);
      setIntegrations(res.integrations);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load notification history.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const triggerTest = async (
    kind: 'low_balance_sms' | 'weekend_reminder_sms' | 'weekly_summary_messenger'
  ) => {
    setTestingKind(kind);
    setError(null);
    setSuccess(null);
    try {
      await apiFetch('/api/notifications/test', {
        method: 'POST',
        body: JSON.stringify({ kind }),
      });
      setSuccess('Notification pipeline executed and logged below.');
      await loadNotifications();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to test notification.');
    } finally {
      setTestingKind(null);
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
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C2B3A]">
          Notification History
        </h1>
        <p className="mt-1 text-sm text-[#475467]">
          Delivery log of SMS low-balance nudges, weekend reminders, and Messenger
          parent communications ({integrations?.timezone || 'Asia/Manila'}).
        </p>
      </div>

      {error && (
        <AlertBanner tone="error" message={error} onDismiss={() => setError(null)} />
      )}
      {success && (
        <AlertBanner tone="success" message={success} onDismiss={() => setSuccess(null)} />
      )}

      {integrations && (!integrations.smsConfigured || !integrations.messengerConfigured) && (
        <AlertBanner
          tone="info"
          title="Development Simulation Mode Active"
          message={`SMS Gateway: ${
            integrations.smsConfigured ? 'Live API Configured' : 'Simulated Adapter'
          } · Meta Messenger: ${
            integrations.messengerConfigured ? 'Live API Configured' : 'Simulated Adapter'
          }. Simulated deliveries are explicitly marked so live carrier dispatch is never falsely claimed.`}
        />
      )}

      {/* Test Dispatch Controls */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="font-display text-base font-semibold text-[#1C2B3A]">
          Test Notification Pipelines
        </h2>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            loading={testingKind === 'low_balance_sms'}
            onClick={() => void triggerTest('low_balance_sms')}
          >
            <Smartphone className="h-4 w-4" aria-hidden="true" />
            Test Low-Balance SMS
          </Button>
          <Button
            variant="secondary"
            loading={testingKind === 'weekend_reminder_sms'}
            onClick={() => void triggerTest('weekend_reminder_sms')}
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            Test Weekend Reminder SMS
          </Button>
          <Button
            variant="secondary"
            loading={testingKind === 'weekly_summary_messenger'}
            onClick={() => void triggerTest('weekly_summary_messenger')}
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            Test Weekly Summary Messenger
          </Button>
        </div>
      </section>

      {logs.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" aria-hidden="true" />}
          title="No notifications logged yet"
          description="Low-balance SMS nudges, scheduled weekend reminders, and Messenger parent invitations will appear here with delivery details."
        />
      ) : (
        <section className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
          {logs.map((log) => (
            <div key={log.id} className="p-5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#1C2B3A]">
                  {log.channel === 'SMS' ? (
                    <Smartphone className="h-4 w-4 text-[#3478C8]" aria-hidden="true" />
                  ) : (
                    <MessageSquare className="h-4 w-4 text-[#16345C]" aria-hidden="true" />
                  )}
                  <span>{log.type}</span>
                  <span className="text-xs font-normal text-[#475467]">
                    · {log.recipient}
                  </span>
                </div>

                <span
                  className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-semibold ${
                    log.status === 'DeliveredLive'
                      ? 'bg-[#ECFDF3] text-[#146C43] border-[#ABEFC6]'
                      : log.status === 'Simulated'
                        ? 'bg-[#EFF6FF] text-[#16345C] border-[#BFDBFE]'
                        : 'bg-[#FEF2F2] text-[#B42318] border-[#FECACA]'
                  }`}
                >
                  {log.status}
                </span>
              </div>

              <p className="text-sm text-[#1C2B3A] whitespace-pre-line">
                {log.message}
              </p>

              <p className="text-xs text-[#475467]">
                {formatDateTimeManila(log.createdAt)}
                {log.providerResponse ? ` · ${log.providerResponse}` : ''}
              </p>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
