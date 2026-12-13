import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from './components/AppShell.tsx';
import { SkeletonBlock } from './components/ui.tsx';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { AllowancePage } from './pages/AllowancePage.tsx';
import { AuthPages } from './pages/AuthPages.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { ExpensesPage } from './pages/ExpensesPage.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { NotificationsPage } from './pages/NotificationsPage.tsx';
import { ParentInvitationPublicPage } from './pages/ParentInvitationPublicPage.tsx';
import { ParentSharingPage } from './pages/ParentSharingPage.tsx';
import { ReportsPage } from './pages/ReportsPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';
import { AppScreen } from './types/domain.ts';

function AppContent() {
  const { student, loading, logout } = useAuth();
  const [authView, setAuthView] = useState<'landing' | 'login' | 'register'>(
    'landing'
  );
  const [activeScreen, setActiveScreen] = useState<AppScreen>('dashboard');
  const [expenseInitialView, setExpenseInitialView] = useState<'history' | 'add'>(
    'history'
  );

  // Support public no-login parent invitation acceptance via /?invite=<token>
  const [inviteToken, setInviteToken] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('invite');
  });

  useEffect(() => {
    const handlePop = () => {
      const params = new URLSearchParams(window.location.search);
      setInviteToken(params.get('invite'));
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  const exitInviteView = useCallback(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete('invite');
    window.history.replaceState({}, '', url.toString());
    setInviteToken(null);
  }, []);

  if (inviteToken) {
    return (
      <ParentInvitationPublicPage
        token={inviteToken}
        onExitToApp={exitInviteView}
      />
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F9FC] p-6 sm:p-10 max-w-4xl mx-auto space-y-6">
        <SkeletonBlock className="h-12 w-56" />
        <SkeletonBlock className="h-64" />
      </div>
    );
  }

  if (!student) {
    if (authView === 'landing') {
      return (
        <LandingPage
          onOpenLogin={() => setAuthView('login')}
          onOpenRegister={() => setAuthView('register')}
        />
      );
    }
    return (
      <AuthPages
        initialMode={authView}
        onBackToHome={() => setAuthView('landing')}
      />
    );
  }

  return (
    <AppShell
      student={student}
      activeScreen={activeScreen}
      onNavigate={(screen) => {
        setExpenseInitialView('history');
        setActiveScreen(screen);
      }}
      onLogout={() => void logout()}
    >
      {activeScreen === 'dashboard' && (
        <DashboardPage
          onNavigate={setActiveScreen}
          onQuickAddExpense={() => {
            setExpenseInitialView('add');
            setActiveScreen('expenses');
          }}
        />
      )}
      {activeScreen === 'allowance' && <AllowancePage />}
      {activeScreen === 'expenses' && (
        <ExpensesPage
          initialSubView={expenseInitialView}
          onClearSubView={() => setExpenseInitialView('history')}
        />
      )}
      {activeScreen === 'reports' && <ReportsPage />}
      {activeScreen === 'parent-sharing' && <ParentSharingPage />}
      {activeScreen === 'notifications' && <NotificationsPage />}
      {activeScreen === 'settings' && <SettingsPage />}
    </AppShell>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
