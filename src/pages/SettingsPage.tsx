import React, { useCallback, useEffect, useState } from 'react';
import { BellRing, UserCheck } from 'lucide-react';
import {
  AlertBanner,
  Button,
  InputField,
  SkeletonBlock,
} from '../components/ui.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { NudgeSetting, Student } from '../types/domain.ts';

export function SettingsPage() {
  const { student, setStudentState } = useAuth();

  // Low-Balance Nudge Settings
  const [thresholdDays, setThresholdDays] = useState(2);
  const [smsEnabled, setSmsEnabled] = useState(true);
  const [weekendReminderEnabled, setWeekendReminderEnabled] = useState(true);

  // Student Account Settings
  const [fullName, setFullName] = useState(student?.fullName || '');
  const [phoneNumber, setPhoneNumber] = useState(student?.phoneNumber || '');
  const [campusProgram, setCampusProgram] = useState(student?.campusProgram || '');
  const [boardingHouse, setBoardingHouse] = useState(student?.boardingHouse || '');

  const [loading, setLoading] = useState(true);
  const [savingNudge, setSavingNudge] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ setting: NudgeSetting }>('/api/settings/nudge');
      setThresholdDays(res.setting.thresholdDays);
      setSmsEnabled(res.setting.smsEnabled);
      setWeekendReminderEnabled(res.setting.weekendReminderEnabled);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load notification settings.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    if (student) {
      setFullName(student.fullName);
      setPhoneNumber(student.phoneNumber);
      setCampusProgram(student.campusProgram);
      setBoardingHouse(student.boardingHouse);
    }
  }, [student]);

  const handleSaveNudge = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingNudge(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await apiFetch<{ setting: NudgeSetting }>('/api/settings/nudge', {
        method: 'PUT',
        body: JSON.stringify({
          thresholdDays: Number(thresholdDays),
          smsEnabled,
          weekendReminderEnabled,
        }),
      });
      setThresholdDays(res.setting.thresholdDays);
      setSmsEnabled(res.setting.smsEnabled);
      setWeekendReminderEnabled(res.setting.weekendReminderEnabled);
      setSuccess(
        'Low-balance and weekend reminder settings saved. Any active allowance period has been re-evaluated.'
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to save nudge settings.'
      );
    } finally {
      setSavingNudge(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await apiFetch<{ student: Student }>('/api/auth/me', {
        method: 'PUT',
        body: JSON.stringify({
          fullName,
          phoneNumber,
          campusProgram,
          boardingHouse,
        }),
      });
      setStudentState(res.student);
      setSuccess('Student account details updated.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to update account details.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-10 w-64" />
        <SkeletonBlock className="h-56" />
        <SkeletonBlock className="h-56" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C2B3A]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[#475467]">
          Configure low-balance warning thresholds, SMS reminders, and your student account.
        </p>
      </div>

      {error && (
        <AlertBanner tone="error" message={error} onDismiss={() => setError(null)} />
      )}
      {success && (
        <AlertBanner tone="success" message={success} onDismiss={() => setSuccess(null)} />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Low-Balance Settings */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <BellRing className="h-5 w-5 text-[#16345C]" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-[#1C2B3A]">
              Low-Balance Settings
            </h2>
          </div>

          <form onSubmit={handleSaveNudge} className="space-y-4">
            <InputField
              id="threshold-days"
              label="Warning Threshold (Days Left Before Padala)"
              type="number"
              min={0}
              max={7}
              required
              hint="Triggers LowBalance status when days remaining is at or below this number (0–7)."
              value={thresholdDays}
              onChange={(e) => setThresholdDays(Number(e.target.value))}
            />

            <div className="rounded-xl border border-slate-200 bg-[#F7F9FC] p-4 space-y-3">
              <label
                htmlFor="sms-enabled"
                className="flex items-start gap-3 cursor-pointer min-h-[44px]"
              >
                <input
                  id="sms-enabled"
                  type="checkbox"
                  checked={smsEnabled}
                  onChange={(e) => setSmsEnabled(e.target.checked)}
                  className="mt-1 h-5 w-5 rounded border-slate-300 accent-[#16345C]"
                />
                <div>
                  <span className="block text-sm font-semibold text-[#1C2B3A]">
                    Enable Low-Balance SMS Nudges
                  </span>
                  <span className="block text-xs text-[#475467]">
                    Receive a one-time SMS nudge when your period enters LowBalance.
                  </span>
                </div>
              </label>

              <label
                htmlFor="weekend-enabled"
                className="flex items-start gap-3 cursor-pointer min-h-[44px]"
              >
                <input
                  id="weekend-enabled"
                  type="checkbox"
                  checked={weekendReminderEnabled}
                  onChange={(e) => setWeekendReminderEnabled(e.target.checked)}
                  className="mt-1 h-5 w-5 rounded border-slate-300 accent-[#16345C]"
                />
                <div>
                  <span className="block text-sm font-semibold text-[#1C2B3A]">
                    Enable Scheduled Weekend Reminders
                  </span>
                  <span className="block text-xs text-[#475467]">
                    Receive Saturday &amp; Sunday morning reminders (Asia/Manila) to log weekend spending.
                  </span>
                </div>
              </label>
            </div>

            <Button type="submit" loading={savingNudge}>
              Save Notification Preferences
            </Button>
          </form>
        </section>

        {/* Account Settings */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <UserCheck className="h-5 w-5 text-[#16345C]" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-[#1C2B3A]">
              Account Settings
            </h2>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <InputField
              id="acct-name"
              label="Full Name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />

            <InputField
              id="acct-email"
              label="Email Address"
              type="email"
              disabled
              hint="Primary account identifier"
              value={student?.email || ''}
            />

            <InputField
              id="acct-phone"
              label="Mobile Number (for SMS Nudges)"
              type="tel"
              placeholder="09171234567"
              hint="Philippine format: 09XXXXXXXXX or +639XXXXXXXXX"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
            />

            <InputField
              id="acct-campus"
              label="Campus & Program"
              type="text"
              required
              value={campusProgram}
              onChange={(e) => setCampusProgram(e.target.value)}
            />

            <InputField
              id="acct-boarding"
              label="Boarding House / Barangay"
              type="text"
              placeholder="e.g., Zone 3, Bulan, Sorsogon"
              value={boardingHouse}
              onChange={(e) => setBoardingHouse(e.target.value)}
            />

            <Button type="submit" loading={savingProfile}>
              Save Account Details
            </Button>
          </form>
        </section>
      </div>
    </div>
  );
}
