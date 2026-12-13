import React, { useEffect, useState } from 'react';
import { ArrowLeft, ShieldCheck, Wallet } from 'lucide-react';
import { AlertBanner, Button, InputField } from '../components/ui.tsx';
import { useAuth } from '../context/AuthContext.tsx';

export function AuthPages({
  initialMode = 'login',
  onBackToHome,
}: {
  initialMode?: 'login' | 'register';
  onBackToHome?: () => void;
}) {
  const { loginWithEmail, registerWithEmail, loginWithGoogle } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Registration fields
  const [fullName, setFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [campusProgram, setCampusProgram] = useState(
    'BSIS 4th Year - Sorsogon State University (Bulan Campus)'
  );
  const [boardingHouse, setBoardingHouse] = useState('');
  const [regPassword, setRegPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await loginWithEmail(loginEmail, loginPassword);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to sign in. Check your email and password.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await registerWithEmail({
        fullName,
        email: regEmail,
        phoneNumber,
        campusProgram,
        boardingHouse,
        password: regPassword,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to register account. Please review the form fields.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setGoogleSubmitting(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or could not be completed.'
      );
    } finally {
      setGoogleSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8">
      {onBackToHome && (
        <div className="mx-auto w-full max-w-5xl mb-4">
          <button
            type="button"
            onClick={onBackToHome}
            className="min-h-[44px] inline-flex items-center gap-2 text-sm font-semibold text-[#16345C] hover:underline underline-offset-4 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Home
          </button>
        </div>
      )}
      <div className="mx-auto w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Informational Panel */}
        <section className="lg:col-span-5 rounded-2xl bg-[#16345C] text-white p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-[#16345C] font-display font-bold text-xl">
                P
              </div>
              <div>
                <h1 className="font-display text-xl font-bold tracking-tight">
                  PadalaTrack
                </h1>
                <p className="text-xs text-slate-200">
                  Allowance Tracker for Boarding-House Students
                </p>
              </div>
            </div>

            <h2 className="mt-8 font-display text-2xl sm:text-3xl font-bold leading-snug text-balance">
              Keep your weekly allowance on track until the next padala.
            </h2>
            <p className="mt-4 text-base text-slate-200 leading-relaxed">
              Built for 4th-year BSIS boarding-house students at Sorsogon State
              University – Bulan Campus. Monitor daily expenses, track{' '}
              <em>biglaang gastos</em>, and stay ahead with timely reminders.
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-white/15 space-y-3 text-sm text-slate-200">
            <div className="flex items-start gap-2.5">
              <Wallet className="h-4 w-4 shrink-0 mt-0.5 text-[#93C5FD]" aria-hidden="true" />
              <span>Real-time remaining balance &amp; days left before next padala</span>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-[#6EE7B7]" aria-hidden="true" />
              <span>
                Student-controlled parent sharing — summaries send only with explicit
                consent and parent acceptance
              </span>
            </div>
          </div>
        </section>

        {/* Right Auth Card */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 flex flex-col justify-center">
          <div className="flex items-center gap-2 p-1 rounded-lg bg-slate-100 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 min-h-[44px] rounded-md text-sm font-semibold transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-[#16345C] shadow-xs'
                  : 'text-[#475467] hover:text-[#1C2B3A]'
              }`}
            >
              Student Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex-1 min-h-[44px] rounded-md text-sm font-semibold transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-[#16345C] shadow-xs'
                  : 'text-[#475467] hover:text-[#1C2B3A]'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="mb-5">
              <AlertBanner
                tone="error"
                message={error}
                onDismiss={() => setError(null)}
              />
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#1C2B3A]">
                  Sign in to your account
                </h2>
                <p className="mt-1 text-sm text-[#475467]">
                  Access your weekly allowance periods, expenses, and reminders.
                </p>
              </div>

              <InputField
                id="login-email"
                label="Email Address"
                type="email"
                required
                autoComplete="email"
                placeholder="juan.delacruz@ssu.edu.ph"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
              />

              <InputField
                id="login-password"
                label="Password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
              />

              <Button
                type="submit"
                size="lg"
                loading={submitting}
                className="w-full"
              >
                Sign In
              </Button>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#1C2B3A]">
                  Create a student account
                </h2>
                <p className="mt-1 text-sm text-[#475467]">
                  Set up your profile for allowance tracking and SMS reminders.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <InputField
                  id="reg-name"
                  label="Full Name"
                  type="text"
                  required
                  placeholder="Maria Clara Santos"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
                <InputField
                  id="reg-phone"
                  label="Mobile Number (for SMS Nudges)"
                  type="tel"
                  placeholder="09171234567"
                  hint="Optional; format 09XXXXXXXXX"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                />
              </div>

              <InputField
                id="reg-email"
                label="Email Address"
                type="email"
                required
                autoComplete="email"
                placeholder="maria.santos@ssu.edu.ph"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <InputField
                  id="reg-campus"
                  label="Campus & Program"
                  type="text"
                  required
                  value={campusProgram}
                  onChange={(e) => setCampusProgram(e.target.value)}
                />
                <InputField
                  id="reg-boarding"
                  label="Boarding House Name / Barangay"
                  type="text"
                  placeholder="e.g. Zone 3, Bulan"
                  value={boardingHouse}
                  onChange={(e) => setBoardingHouse(e.target.value)}
                />
              </div>

              <InputField
                id="reg-password"
                label="Password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                hint="Minimum 8 characters"
                placeholder="Create a secure password"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
              />

              <Button
                type="submit"
                size="lg"
                loading={submitting}
                className="w-full"
              >
                Create Student Account
              </Button>
            </form>
          )}

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs font-medium text-[#475467]">OR</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <Button
            type="button"
            variant="secondary"
            size="lg"
            loading={googleSubmitting}
            onClick={handleGoogleLogin}
            className="w-full"
          >
            Continue with Google
          </Button>
        </section>
      </div>
    </div>
  );
}
