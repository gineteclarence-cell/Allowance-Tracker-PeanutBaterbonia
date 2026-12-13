import React, { useEffect, useState } from 'react';
import { CheckCircle2, ShieldCheck, XCircle } from 'lucide-react';
import { AlertBanner, Button, SkeletonBlock } from '../components/ui.tsx';
import { apiFetch } from '../lib/api.ts';

interface PublicInvitationDetails {
  id: string;
  status: 'Pending' | 'Accepted' | 'Declined' | 'Revoked';
  deliveryMode: string;
  studentName: string;
  campusProgram: string;
  parentName: string;
  relationship: string;
  messengerContact: string;
  consentStatus: string;
  detailLevel: 'TotalsOnly' | 'FullTransactions';
}

export function ParentInvitationPublicPage({
  token,
  onExitToApp,
}: {
  token: string;
  onExitToApp: () => void;
}) {
  const [details, setDetails] = useState<PublicInvitationDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch<{ invitation: PublicInvitationDetails }>(
      `/api/parent-invitations/${encodeURIComponent(token)}`,
      { skipAuth: true }
    )
      .then((res) => {
        if (active) setDetails(res.invitation);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Unable to load invitation.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleDecision = async (decision: 'Accepted' | 'Declined') => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch<{ details: PublicInvitationDetails }>(
        `/api/parent-invitations/${encodeURIComponent(token)}/respond`,
        {
          method: 'POST',
          skipAuth: true,
          body: JSON.stringify({ decision }),
        }
      );
      setDetails(res.details);
      setMessage(
        decision === 'Accepted'
          ? 'Invitation accepted. You will now receive weekly allowance summaries via Messenger while student consent remains active.'
          : 'Invitation declined. No weekly allowance summaries will be sent to you.'
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to submit response.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#16345C] text-white font-display font-bold text-lg">
            P
          </div>
          <div>
            <h1 className="font-display text-lg font-bold text-[#16345C]">
              PadalaTrack Messenger Summary Invitation
            </h1>
            <p className="text-xs text-[#475467]">
              No parent account or login required
            </p>
          </div>
        </div>

        {loading ? (
          <SkeletonBlock className="h-44" />
        ) : error ? (
          <AlertBanner tone="error" message={error} />
        ) : details ? (
          <>
            {message && <AlertBanner tone="success" message={message} />}

            <div className="rounded-xl border border-slate-200 bg-[#F7F9FC] p-5 space-y-3 text-sm">
              <p className="text-base font-semibold text-[#1C2B3A]">
                Hello, {details.parentName}
              </p>
              <p className="text-[#475467] leading-relaxed">
                <strong>{details.studentName}</strong> ({details.campusProgram})
                invited you to receive weekly allowance spending summaries on
                Messenger ({details.messengerContact}).
              </p>
              <div className="flex items-start gap-2 pt-2 border-t border-slate-200 text-xs text-[#16345C]">
                <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Shared detail level:{' '}
                  <strong>
                    {details.detailLevel === 'FullTransactions'
                      ? 'Full Transactions (Totals, categories, and individual expenses)'
                      : 'Totals Only (Weekly totals and remaining balance only)'}
                  </strong>
                </span>
              </div>
            </div>

            {details.status === 'Pending' && details.consentStatus === 'Granted' ? (
              <div className="flex flex-wrap gap-3">
                <Button
                  size="lg"
                  loading={submitting}
                  onClick={() => void handleDecision('Accepted')}
                  className="flex-1"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Accept Weekly Summaries
                </Button>
                <Button
                  size="lg"
                  variant="secondary"
                  loading={submitting}
                  onClick={() => void handleDecision('Declined')}
                  className="flex-1"
                >
                  <XCircle className="h-4 w-4" aria-hidden="true" />
                  Decline
                </Button>
              </div>
            ) : (
              <AlertBanner
                tone={details.status === 'Accepted' ? 'success' : 'info'}
                message={`Current invitation status: ${details.status}.`}
              />
            )}
          </>
        ) : null}

        <div className="pt-2 border-t border-slate-200 flex justify-end">
          <Button variant="ghost" onClick={onExitToApp}>
            Go to Student Portal
          </Button>
        </div>
      </div>
    </div>
  );
}
