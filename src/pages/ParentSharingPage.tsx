import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Send,
  ShieldCheck,
  ShieldOff,
  XCircle,
} from 'lucide-react';
import {
  AlertBanner,
  Button,
  ConfirmDialog,
  InputField,
  SkeletonBlock,
} from '../components/ui.tsx';
import { apiFetch, formatDateTimeManila } from '../lib/api.ts';
import { ParentSharingState } from '../types/domain.ts';

export function ParentSharingPage() {
  const [state, setState] = useState<ParentSharingState | null>(null);
  const [detailLevel, setDetailLevel] = useState<'TotalsOnly' | 'FullTransactions'>(
    'TotalsOnly'
  );
  const [parentFullName, setParentFullName] = useState('');
  const [messengerContact, setMessengerContact] = useState('');
  const [relationship, setRelationship] = useState('Mother / Guardian');

  const [loading, setLoading] = useState(true);
  const [savingConsent, setSavingConsent] = useState(false);
  const [sendingInvite, setSendingInvite] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [confirmRevokeOpen, setConfirmRevokeOpen] = useState(false);

  const [latestInviteUrl, setLatestInviteUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadState = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<ParentSharingState>('/api/parent-links');
      setState(res);
      setDetailLevel(res.parentLink.detailLevel);
      if (res.parentGuardian) {
        setParentFullName(res.parentGuardian.fullName);
        setMessengerContact(res.parentGuardian.messengerContact);
        setRelationship(res.parentGuardian.relationship);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load parent sharing settings.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  const handleGrantOrUpdateConsent = async (
    newConsent: 'Granted' | 'Revoked',
    level: 'TotalsOnly' | 'FullTransactions'
  ) => {
    setSavingConsent(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await apiFetch<ParentSharingState>('/api/parent-links/consent', {
        method: 'PUT',
        body: JSON.stringify({
          consentStatus: newConsent,
          detailLevel: level,
        }),
      });
      setState(res);
      setSuccess(
        newConsent === 'Granted'
          ? `Sharing consent granted (${
              level === 'FullTransactions' ? 'Full Transactions' : 'Totals Only'
            }).`
          : 'Parent sharing consent revoked.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update consent.');
    } finally {
      setSavingConsent(false);
    }
  };

  const handleRevokeConfirmed = async () => {
    setRevoking(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await apiFetch<ParentSharingState>('/api/parent-links/revoke', {
        method: 'POST',
      });
      setState(res);
      setConfirmRevokeOpen(false);
      setLatestInviteUrl(null);
      setSuccess(
        'Consent revoked. Future weekly summaries will not be sent to your parent or guardian.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke consent.');
    } finally {
      setRevoking(false);
    }
  };

  const handleSendInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingInvite(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await apiFetch<{
        invitationUrl: string;
        delivery: { deliveryMode: string; providerResponse: string };
        state: ParentSharingState;
      }>('/api/parent-links/invitations', {
        method: 'POST',
        body: JSON.stringify({
          parentFullName,
          messengerContact,
          relationship,
        }),
      });
      setState(res.state);
      setLatestInviteUrl(res.invitationUrl);
      setSuccess(
        `Parent invitation created (${res.delivery.deliveryMode} Messenger mode). Share or open the invitation link below for parent acceptance.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to send parent invitation.'
      );
    } finally {
      setSendingInvite(false);
    }
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setSuccess('Invitation link copied to clipboard.');
    } catch {
      setError('Could not copy link automatically. Copy it manually from the box.');
    }
  };

  if (loading || !state) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-10 w-64" />
        <SkeletonBlock className="h-56" />
        <SkeletonBlock className="h-56" />
      </div>
    );
  }

  const consentGranted = state.parentLink.consentStatus === 'Granted';
  const latestInvite = state.invitations[0] ?? null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C2B3A]">
          Parent Sharing &amp; Consent
        </h1>
        <p className="mt-1 text-sm text-[#475467]">
          Parents never need to register or log in. Weekly summaries are sent via
          Messenger only when you grant consent and your parent accepts the invitation.
        </p>
      </div>

      {error && (
        <AlertBanner tone="error" message={error} onDismiss={() => setError(null)} />
      )}
      {success && (
        <AlertBanner tone="success" message={success} onDismiss={() => setSuccess(null)} />
      )}

      {/* Step 1: Parent Consent Settings */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1C2B3A]">
              1. Parent Consent Settings
            </h2>
            <p className="mt-1 text-sm text-[#475467]">
              Sharing is disabled by default. Choose what level of detail can be shared.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold ${
              consentGranted
                ? 'bg-[#ECFDF3] text-[#146C43] border-[#ABEFC6]'
                : 'bg-slate-100 text-slate-700 border-slate-300'
            }`}
          >
            {consentGranted ? (
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ShieldOff className="h-4 w-4" aria-hidden="true" />
            )}
            Consent: {state.parentLink.consentStatus}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setDetailLevel('TotalsOnly')}
            className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
              detailLevel === 'TotalsOnly'
                ? 'border-[#16345C] bg-[#EFF6FF]'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <p className="text-sm font-semibold text-[#1C2B3A]">Totals Only</p>
            <p className="mt-1 text-xs text-[#475467]">
              Shares only total weekly allowance, total expenses, remaining balance, and
              unexpected expense total. Individual transactions remain private.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setDetailLevel('FullTransactions')}
            className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
              detailLevel === 'FullTransactions'
                ? 'border-[#16345C] bg-[#EFF6FF]'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <p className="text-sm font-semibold text-[#1C2B3A]">
              Full Transactions
            </p>
            <p className="mt-1 text-xs text-[#475467]">
              Shares weekly totals plus category breakdown, individual amounts, dates,
              and Biglaang Gastos flags.
            </p>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            onClick={() => void handleGrantOrUpdateConsent('Granted', detailLevel)}
            loading={savingConsent}
          >
            {consentGranted ? 'Save Sharing Preferences' : 'Grant Parent Sharing Consent'}
          </Button>
          {consentGranted && (
            <Button
              variant="danger"
              onClick={() => setConfirmRevokeOpen(true)}
            >
              Revoke Consent
            </Button>
          )}
        </div>
      </section>

      {/* Step 2: Parent Messenger Invitation */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#1C2B3A]">
            2. Parent Messenger Invitation
          </h2>
          <p className="mt-1 text-sm text-[#475467]">
            Invite your parent or guardian via Messenger. Summaries will only deliver
            after they accept the invitation.
          </p>
        </div>

        {!consentGranted ? (
          <AlertBanner
            tone="warning"
            message="Grant consent in Step 1 before sending a Messenger invitation to your parent or guardian."
          />
        ) : (
          <form onSubmit={handleSendInvitation} className="space-y-4 max-w-xl">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <InputField
                id="parent-name"
                label="Parent / Guardian Full Name"
                required
                placeholder="Elena Santos"
                value={parentFullName}
                onChange={(e) => setParentFullName(e.target.value)}
              />
              <InputField
                id="parent-rel"
                label="Relationship"
                placeholder="Mother / Father / Guardian"
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
              />
            </div>

            <InputField
              id="parent-messenger"
              label="Messenger Name, Handle, or Contact"
              required
              placeholder="m.me/elena.santos or +63917..."
              value={messengerContact}
              onChange={(e) => setMessengerContact(e.target.value)}
            />

            <Button type="submit" loading={sendingInvite}>
              <Send className="h-4 w-4" aria-hidden="true" />
              Send Messenger Invitation
            </Button>
          </form>
        )}

        {/* Active / Latest Invitation Link Preview */}
        {(latestInviteUrl || (latestInvite && latestInvite.status === 'Pending')) && (
          <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-4 space-y-3">
            <p className="text-sm font-semibold text-[#16345C]">
              Parent Messenger Acceptance Link
            </p>
            <p className="text-xs text-[#475467]">
              When Messenger API credentials are in Development Simulation Mode, open this
              link to verify how your parent or guardian accepts or declines without
              creating an account:
            </p>
            {(() => {
              const linkUrl =
                latestInviteUrl ||
                `${window.location.origin}/?invite=${latestInvite!.invitationToken}`;
              return (
                <div className="flex flex-wrap items-center gap-2">
                  <code className="flex-1 min-w-[200px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#1C2B3A] overflow-x-auto">
                    {linkUrl}
                  </code>
                  <Button
                    variant="secondary"
                    onClick={() => void copyToClipboard(linkUrl)}
                  >
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    Copy Link
                  </Button>
                  <a
                    href={linkUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-lg min-h-[44px] px-4 py-2.5 text-sm font-medium bg-[#16345C] text-white hover:bg-[#102644]"
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    Open Parent View
                  </a>
                </div>
              );
            })()}
          </div>
        )}
      </section>

      {/* Step 3: Parent Invitation Status */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1C2B3A]">
              3. Parent Invitation Status
            </h2>
            <p className="text-sm text-[#475467]">
              Weekly summaries require both granted consent and an accepted invitation.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold ${
              state.isEligibleForSummaryDelivery
                ? 'bg-[#ECFDF3] text-[#146C43] border-[#ABEFC6]'
                : 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]'
            }`}
          >
            {state.isEligibleForSummaryDelivery ? (
              <>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Eligible for Weekly Messenger Delivery
              </>
            ) : (
              <>
                <Clock className="h-4 w-4" aria-hidden="true" />
                Delivery Paused Until Accepted
              </>
            )}
          </span>
        </div>

        {state.invitations.length === 0 ? (
          <p className="text-sm text-[#475467] py-4">
            No parent invitations sent yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
            {state.invitations.map((inv) => (
              <div
                key={inv.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-[#1C2B3A]">
                    {inv.parentName} ({inv.relationship})
                  </p>
                  <p className="text-xs text-[#475467] mt-0.5">
                    Contact: {inv.messengerContact} · Mode: {inv.deliveryMode} · Sent{' '}
                    {formatDateTimeManila(inv.sentAt)}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold self-start sm:self-center ${
                    inv.status === 'Accepted'
                      ? 'bg-[#ECFDF3] text-[#146C43] border-[#ABEFC6]'
                      : inv.status === 'Pending'
                        ? 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]'
                        : 'bg-[#FEF2F2] text-[#B42318] border-[#FECACA]'
                  }`}
                >
                  {inv.status === 'Accepted' ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : inv.status === 'Pending' ? (
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {inv.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmRevokeOpen}
        title="Revoke parent-sharing consent?"
        description="Revoking consent immediately disables all pending or active Messenger invitations and prevents any future weekly spending summaries from being delivered to your parent or guardian."
        confirmLabel="Revoke Consent"
        loading={revoking}
        onConfirm={handleRevokeConfirmed}
        onCancel={() => setConfirmRevokeOpen(false)}
      />
    </div>
  );
}
