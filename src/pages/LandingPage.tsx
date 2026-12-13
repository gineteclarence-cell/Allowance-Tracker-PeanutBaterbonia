import React, { useState } from 'react';
import {
  ArrowRight,
  Bell,
  CalendarClock,
  CheckCircle2,
  MessageSquare,
  Receipt,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { Button } from '../components/ui.tsx';

interface LandingPageProps {
  onOpenLogin: () => void;
  onOpenRegister: () => void;
}

export function LandingPage({ onOpenLogin, onOpenRegister }: LandingPageProps) {
  const [heroImgError, setHeroImgError] = useState(false);
  const [parentImgError, setParentImgError] = useState(false);

  return (
    <div id="top" className="min-h-screen bg-[#F7F9FC] text-[#1C2B3A]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto max-w-6xl flex items-center justify-between gap-8 px-4 sm:px-6 lg:px-8 py-3.5">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-[#16345C] whitespace-nowrap shrink-0"
          >
            PadalaTrack
          </a>

          {/* Zone 2: 4 concise single-line text nav links */}
          <nav
            aria-label="Landing Navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#475467]"
          >
            <a
              href="#capabilities"
              className="hover:text-[#16345C] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#how-it-works"
              className="hover:text-[#16345C] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#parent-privacy"
              className="hover:text-[#16345C] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Parent Privacy
            </a>
            <button
              type="button"
              onClick={onOpenLogin}
              className="hover:text-[#16345C] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <Button onClick={onOpenRegister}>Create Account</Button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-10 pb-16 lg:pt-14 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-semibold text-[#3478C8]">
                Sorsogon State University – Bulan Campus · Boarding-House Finance
              </p>

              <h1
                className="mt-3 font-display font-bold tracking-tight text-[#16345C] leading-[1.12] text-balance"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)' }}
              >
                Keep every weekly padala intact until the next allowance.
              </h1>

              <p className="mt-5 text-base sm:text-lg text-[#475467] leading-relaxed max-w-xl">
                Built for 4th-year BSIS boarding-house students. Set your weekly
                budget and next padala date, record daily and unexpected{' '}
                <em>biglaang gastos</em>, receive low-balance SMS nudges, and
                share weekly summaries with parents only after granting consent.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Button size="lg" onClick={onOpenRegister}>
                  Start Tracking Allowance
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="min-h-[44px] px-3 text-sm font-semibold text-[#16345C] hover:underline underline-offset-4 cursor-pointer"
                >
                  Already have an account? Sign in
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full overflow-hidden rounded-2xl border border-slate-200 bg-white">
                {!heroImgError ? (
                  <img
                    src="/src/assets/images/hero_boarding_student_1795573345023.jpg"
                    alt="Filipino university boarding-house student reviewing weekly allowance and expense notebook at a sunlit study desk"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="h-full w-full object-cover aspect-[4/3] lg:min-h-[380px]"
                  />
                ) : (
                  <div className="flex h-full min-h-[340px] flex-col items-center justify-center bg-[#16345C] p-8 text-center text-white">
                    <Wallet className="h-10 w-10 text-[#93C5FD]" aria-hidden="true" />
                    <p className="mt-4 font-display text-xl font-semibold">
                      Weekly Allowance &amp; Biglaang Gastos Tracker
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 4-Column Quantitative Specification Strip Below Hero */}
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-[#475467]">
                Balance Formula
              </p>
              <p className="mt-1.5 font-mono-num text-base font-semibold text-[#16345C]">
                Allowance − Expenses
              </p>
              <p className="mt-1 text-xs text-[#475467]">
                Decimal-safe centavo math recalculated on every entry
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-[#475467]">
                Expense Categories
              </p>
              <p className="mt-1.5 font-mono-num text-base font-semibold text-[#16345C]">
                6 Core Categories
              </p>
              <p className="mt-1 text-xs text-[#475467]">
                Includes dedicated Biglaang Gastos flagging
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-[#475467]">
                Reminder Schedule
              </p>
              <p className="mt-1.5 font-mono-num text-base font-semibold text-[#16345C]">
                Asia/Manila Cron
              </p>
              <p className="mt-1 text-xs text-[#475467]">
                Threshold SMS nudges &amp; weekend check-ins
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-[#475467]">
                Parent Sharing Default
              </p>
              <p className="mt-1.5 font-mono-num text-base font-semibold text-[#16345C]">
                Consent Required
              </p>
              <p className="mt-1 text-xs text-[#475467]">
                No parent login required to accept via Messenger
              </p>
            </div>
          </div>
        </section>

        {/* Core Capabilities Asymmetric Bento */}
        <section
          id="capabilities"
          className="border-t border-slate-200 bg-white py-16 lg:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#16345C] text-balance">
                Purpose-built controls for weekly boarding-house budgeting
              </h2>
              <p className="mt-3 text-base text-[#475467]">
                Every metric on your dashboard is computed directly from recorded
                transactions and your active allowance period.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* 01 - Wide */}
              <article className="lg:col-span-2 rounded-2xl border border-slate-200 bg-[#F7F9FC] p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2.5 text-sm font-semibold text-[#3478C8]">
                    <CalendarClock className="h-4 w-4" aria-hidden="true" />
                    <span>01. Allowance Lifecycle &amp; Countdown</span>
                  </div>
                  <h3 className="mt-3 font-display text-xl sm:text-2xl font-bold text-[#1C2B3A]">
                    Know your remaining balance and days left before padala at a glance
                  </h3>
                  <p className="mt-3 text-base text-[#475467] leading-relaxed">
                    Set your weekly starting allowance, start date, and expected
                    next padala date. Periods enforce automatic backend state
                    transitions across <strong>Active</strong>,{' '}
                    <strong>LowBalance</strong>, <strong>Depleted</strong>, and{' '}
                    <strong>Closed</strong>—preventing overlapping periods or edits
                    to finalized weeks.
                  </p>
                </div>
                <div className="mt-6 pt-5 border-t border-slate-200 flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#1C2B3A]">
                  <span>Active · Healthy margin</span>
                  <span>LowBalance · Within threshold days</span>
                  <span>Depleted · ₱0.00 remaining</span>
                  <span>Closed · Locked history</span>
                </div>
              </article>

              {/* 02 */}
              <article className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#3478C8]">
                  <Receipt className="h-4 w-4" aria-hidden="true" />
                  <span>02. Expense Tracking</span>
                </div>
                <h3 className="mt-3 font-display text-xl font-bold text-[#1C2B3A]">
                  Flag Biglaang Gastos separately
                </h3>
                <p className="mt-3 text-base text-[#475467] leading-relaxed">
                  Categorize Food, Transportation, School Requirements, Social,
                  Emergency, and Other expenses. Toggle{' '}
                  <strong>Unexpected Expense (Biglaang Gastos)</strong> to isolate
                  unplanned spending in charts and weekly reports.
                </p>
              </article>

              {/* 03 */}
              <article className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#3478C8]">
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  <span>03. Timely Reminders</span>
                </div>
                <h3 className="mt-3 font-display text-xl font-bold text-[#1C2B3A]">
                  Low-balance SMS nudges &amp; weekend check-ins
                </h3>
                <p className="mt-3 text-base text-[#475467] leading-relaxed">
                  Choose how many days before your next padala triggers a
                  low-balance nudge, toggle SMS alerts, and enable scheduled
                  weekend reminders in Asia/Manila time with built-in duplicate
                  protection.
                </p>
              </article>

              {/* 04 - Wide with photo */}
              <article
                id="parent-privacy"
                className="lg:col-span-2 rounded-2xl border border-slate-200 bg-[#F7F9FC] p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-center"
              >
                <div className="md:col-span-7 space-y-3">
                  <div className="flex items-center gap-2.5 text-sm font-semibold text-[#3478C8]">
                    <MessageSquare className="h-4 w-4" aria-hidden="true" />
                    <span>04. Parent Sharing Privacy</span>
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-[#1C2B3A]">
                    Messenger summaries only with your consent and parent acceptance
                  </h3>
                  <p className="text-base text-[#475467] leading-relaxed">
                    Sharing starts turned off. Choose{' '}
                    <strong>Totals Only</strong> or{' '}
                    <strong>Full Transactions</strong>, invite a parent or
                    guardian via Messenger without forcing them to register an
                    account, and revoke access immediately whenever you choose.
                  </p>
                  <div className="pt-2 flex flex-wrap gap-4 text-sm font-medium text-[#146C43]">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Default off
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      Instant revocation
                    </span>
                  </div>
                </div>

                <div className="md:col-span-5">
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    {!parentImgError ? (
                      <img
                        src="/src/assets/images/parent_messenger_connection_1795573345069.jpg"
                        alt="Filipino parent reading a weekly student allowance summary on a smartphone at a dining table"
                        referrerPolicy="no-referrer"
                        onError={() => setParentImgError(true)}
                        className="w-full h-full object-cover aspect-[4/3]"
                      />
                    ) : (
                      <div className="aspect-[4/3] flex items-center justify-center bg-[#16345C] text-white p-6 text-center">
                        <MessageSquare className="h-8 w-8" aria-hidden="true" />
                      </div>
                    )}
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* 4-Step Workflow */}
        <section id="how-it-works" className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#16345C] text-balance">
              From weekly padala setup to Sunday summary
            </h2>
            <p className="mt-2 text-base text-[#475467]">
              A straightforward workflow built around how boarding-house students
              actually manage weekly funds.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <p className="font-mono-num text-sm font-semibold text-[#3478C8]">
                Step 01
              </p>
              <h3 className="mt-2 font-display text-lg font-bold text-[#1C2B3A]">
                Set Weekly Padala
              </h3>
              <p className="mt-2 text-sm text-[#475467] leading-relaxed">
                Register your student account, enter your starting allowance, and
                set your next padala date.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <p className="font-mono-num text-sm font-semibold text-[#3478C8]">
                Step 02
              </p>
              <h3 className="mt-2 font-display text-lg font-bold text-[#1C2B3A]">
                Record Daily Spending
              </h3>
              <p className="mt-2 text-sm text-[#475467] leading-relaxed">
                Log meals, jeepney fares, and school printouts, flagging sudden
                unexpected costs as Biglaang Gastos.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <p className="font-mono-num text-sm font-semibold text-[#3478C8]">
                Step 03
              </p>
              <h3 className="mt-2 font-display text-lg font-bold text-[#1C2B3A]">
                Get Timely Nudges
              </h3>
              <p className="mt-2 text-sm text-[#475467] leading-relaxed">
                Receive one-time low-balance alerts when days left hit your
                threshold, plus weekend logging reminders.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <p className="font-mono-num text-sm font-semibold text-[#3478C8]">
                Step 04
              </p>
              <h3 className="mt-2 font-display text-lg font-bold text-[#1C2B3A]">
                Share Weekly Reports
              </h3>
              <p className="mt-2 text-sm text-[#475467] leading-relaxed">
                Grant consent and invite a parent on Messenger to deliver a clean
                one-page weekly summary automatically.
              </p>
            </div>
          </div>
        </section>

        {/* Bottom Conversion Band */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pb-16">
          <div className="rounded-2xl bg-[#16345C] text-white p-8 sm:p-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-balance">
                Ready to track this week’s allowance?
              </h2>
              <p className="mt-2 text-base text-slate-200">
                Create your student account with email or Google Sign-In and set
                up your current padala period in under a minute.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onOpenRegister}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-lg bg-white px-5 py-3 text-base font-semibold text-[#16345C] hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Create Student Account
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onOpenLogin}
                className="min-h-[48px] inline-flex items-center justify-center rounded-lg border border-white/30 px-5 py-3 text-base font-medium text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-[#475467]">
          <div>
            <span className="font-display font-bold text-[#16345C]">
              PadalaTrack
            </span>{' '}
            · Allowance Tracker for Boarding-House Students (SSU – Bulan Campus)
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href="#capabilities" className="hover:text-[#16345C]">
              Capabilities
            </a>
            <a href="#how-it-works" className="hover:text-[#16345C]">
              How It Works
            </a>
            <button
              type="button"
              onClick={onOpenLogin}
              className="hover:text-[#16345C] cursor-pointer"
            >
              Student Login
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
