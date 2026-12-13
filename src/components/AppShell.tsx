import React, { useState } from 'react';
import {
  Bell,
  FileBarChart2,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  Settings,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AppScreen, Student } from '../types/domain.ts';

interface AppShellProps {
  student: Student;
  activeScreen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: AppScreen;
  label: string;
  shortLabel: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', Icon: LayoutDashboard },
  { id: 'allowance', label: 'Allowance', shortLabel: 'Allowance', Icon: Wallet },
  { id: 'expenses', label: 'Expenses', shortLabel: 'Expenses', Icon: Receipt },
  { id: 'reports', label: 'Reports', shortLabel: 'Reports', Icon: FileBarChart2 },
  { id: 'parent-sharing', label: 'Parent Sharing', shortLabel: 'Parent', Icon: Users },
  { id: 'notifications', label: 'Notifications', shortLabel: 'Alerts', Icon: Bell },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', Icon: Settings },
];

export function AppShell({
  student,
  activeScreen,
  onNavigate,
  onLogout,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSelect = (screen: AppScreen) => {
    onNavigate(screen);
    setMobileMenuOpen(false);
  };

  const activeTitle =
    NAV_ITEMS.find((n) => n.id === activeScreen)?.label || 'Dashboard';

  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#1C2B3A] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside
        aria-label="Primary Navigation"
        className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white"
      >
        <div className="px-6 py-5 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#16345C] text-white font-display font-bold text-lg">
              P
            </div>
            <div>
              <p className="font-display text-base font-bold text-[#16345C] leading-tight">
                PadalaTrack
              </p>
              <p className="text-xs text-[#475467]">Boarding-House Finance</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.Icon;
            const isActive = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full min-h-[44px] flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[#16345C] text-white'
                    : 'text-[#1C2B3A] hover:bg-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-3">
          <div className="px-2">
            <p className="text-sm font-semibold text-[#1C2B3A] truncate">
              {student.fullName}
            </p>
            <p className="text-xs text-[#475467] truncate">{student.email}</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full min-h-[44px] flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium text-[#B42318] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#16345C] text-white font-display font-bold text-sm">
            P
          </div>
          <span className="font-display text-base font-bold text-[#16345C] truncate">
            {activeTitle}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-expanded={mobileMenuOpen}
          aria-label="Toggle navigation menu"
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-slate-200 text-[#1C2B3A] hover:bg-slate-50 cursor-pointer"
        >
          {mobileMenuOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </header>

      {/* Mobile Drawer Menu (includes all 8 items including Notifications, Settings, Logout) */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-slate-900/40" onClick={() => setMobileMenuOpen(false)}>
          <div
            className="absolute right-0 top-0 bottom-0 w-72 bg-white border-l border-slate-200 p-4 flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-200">
                <span className="font-display font-bold text-[#16345C]">
                  Menu
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {NAV_ITEMS.map((item) => {
                const Icon = item.Icon;
                const isActive = activeScreen === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`w-full min-h-[44px] flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium ${
                      isActive
                        ? 'bg-[#16345C] text-white'
                        : 'text-[#1C2B3A] hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="border-t border-slate-200 pt-3 space-y-2">
              <p className="px-2 text-xs text-[#475467] truncate">
                {student.fullName} · {student.email}
              </p>
              <button
                type="button"
                onClick={onLogout}
                className="w-full min-h-[44px] flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium text-[#B42318] hover:bg-[#FEF2F2]"
              >
                <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 pb-20 lg:pb-10">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white grid grid-cols-5"
      >
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const Icon = item.Icon;
          const isActive = activeScreen === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-[52px] flex flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium cursor-pointer ${
                isActive ? 'text-[#16345C] font-semibold' : 'text-[#475467]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-full">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
