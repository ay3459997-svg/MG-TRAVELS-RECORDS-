import React from 'react';
import { Bell, Bot, CheckCircle2, Monitor, Moon, Plus, Search, Sun } from 'lucide-react';
import { AppSection, AppSettings } from '../../types/models';
import type { GoogleAuthUser } from '../../utils/googleWorkspace';
import { BrandLogo } from '../common/BrandLogo';
import { GoogleSignInButton } from '../common/GoogleSignInButton';

interface TopHeaderProps {
  isMobileMode: boolean;
  activeSection: AppSection;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  settings: AppSettings;
  unreadNotifications: number;
  googleUser: GoogleAuthUser | null;
  hasLiveToken: boolean;
  authLoading: boolean;
  onGoogleSignIn: () => void;
  onOpenNotifications: () => void;
  onOpenGoogleBackup: () => void;
  onOpenAiAgent: () => void;
  onNewBooking: () => void;
  onToggleTheme: () => void;
  onSwitchToWindows?: () => void;
}

const SECTION_TITLES: Record<AppSection, string> = {
  dashboard: 'Dashboard',
  agent: 'AI Operations Agent',
  bookings: 'Bookings',
  customers: 'Customer Management',
  drivers: 'Driver Management',
  vehicles: 'Fleet Vehicles',
  money: 'Accounts & Ledger',
  reports: 'Reports & Analytics',
  google: 'Gmail & Drive Backup',
  notifications: 'Notifications',
  settings: 'Settings',
};

export const TopHeader: React.FC<TopHeaderProps> = ({
  isMobileMode,
  activeSection,
  searchQuery,
  onSearchChange,
  settings,
  unreadNotifications,
  googleUser,
  hasLiveToken,
  authLoading,
  onGoogleSignIn,
  onOpenNotifications,
  onOpenGoogleBackup,
  onOpenAiAgent,
  onNewBooking,
  onToggleTheme,
  onSwitchToWindows,
}) => {
  const activeEmail = googleUser?.email || settings.googleBackup.connectedEmail;
  const isGoogleConnected = Boolean(activeEmail);

  if (isMobileMode) {
    return (
      <header className="no-print sticky top-0 z-20 h-14 px-4 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandLogo
            src={settings.businessLogo}
            businessName={settings.businessName}
            size="sm"
          />
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate leading-tight">
              {activeSection === 'dashboard'
                ? settings.businessName
                : SECTION_TITLES[activeSection]}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate leading-tight">
              {activeEmail || 'Car Booking Management'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {settings.platformView === 'android' && onSwitchToWindows ? (
            <button
              type="button"
              onClick={onSwitchToWindows}
              className="min-h-[38px] px-2.5 rounded-xl text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800 inline-flex items-center gap-1"
              title="Back to Windows Desktop View"
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>Desktop</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={isGoogleConnected ? onOpenGoogleBackup : onGoogleSignIn}
            className="min-h-[36px] min-w-[36px] px-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center gap-1"
            title={activeEmail ? `Google Account: ${activeEmail}` : 'Sign in with Google'}
          >
            {googleUser?.photoURL ? (
              <img
                src={googleUser.photoURL}
                alt={googleUser.displayName}
                referrerPolicy="no-referrer"
                className="w-5 h-5 rounded-full object-cover"
              />
            ) : (
              <svg viewBox="0 0 48 48" className="w-4 h-4 shrink-0" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenAiAgent}
            className="min-h-[38px] px-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 text-xs font-semibold"
            aria-label="Open AI Agent"
            title="MG TRAVELS AI Agent"
          >
            <Bot className="w-4 h-4" />
            <span>AI</span>
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Toggle theme"
          >
            {settings.theme === 'dark' ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenNotifications}
            className="relative min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadNotifications > 0 ? (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-blue-600 text-white text-[10px] font-mono font-bold flex items-center justify-center">
                {unreadNotifications > 9 ? '9+' : unreadNotifications}
              </span>
            ) : null}
          </button>
        </div>
      </header>
    );
  }

  return (
    <header className="no-print sticky top-0 z-20 h-16 px-6 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-6">
      <div className="flex items-center gap-5 min-w-0 flex-1">
        <div className="relative max-w-md w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search bookings, customers, drivers..."
            className="w-full h-10 pl-10 pr-4 rounded-xl bg-[#F4F7FC] dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none transition-colors"
          />
        </div>
        <h1 className="hidden xl:block text-sm font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
          {SECTION_TITLES[activeSection]}
        </h1>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {isGoogleConnected ? (
          <button
            type="button"
            onClick={onOpenGoogleBackup}
            className="min-h-[38px] px-3 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            title={`Signed in as ${activeEmail} — Manage Gmail & Google Drive Backup`}
          >
            {googleUser?.photoURL ? (
              <img
                src={googleUser.photoURL}
                alt={googleUser.displayName}
                referrerPolicy="no-referrer"
                className="w-5 h-5 rounded-full object-cover"
              />
            ) : (
              <CheckCircle2
                className={`w-3.5 h-3.5 ${
                  hasLiveToken ? 'text-emerald-600' : 'text-amber-600'
                }`}
              />
            )}
            <span className="max-w-[160px] truncate">{activeEmail}</span>
          </button>
        ) : (
          <GoogleSignInButton
            compact
            loading={authLoading}
            onClick={onGoogleSignIn}
            label="Sign in with Google"
          />
        )}

        <button
          type="button"
          onClick={onOpenAiAgent}
          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-xs font-semibold text-blue-700 dark:text-blue-300 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          title="Open MG TRAVELS AI Agent"
        >
          <Bot className="w-4 h-4" />
          <span>AI Agent</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          aria-label="Toggle theme"
        >
          {settings.theme === 'dark' ? (
            <Sun className="w-4 h-4" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenNotifications}
          className="relative min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          aria-label="Notifications"
        >
          <Bell className="w-4 h-4" />
          {unreadNotifications > 0 ? (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-blue-600 text-white text-[10px] font-mono font-bold flex items-center justify-center">
              {unreadNotifications > 9 ? '9+' : unreadNotifications}
            </span>
          ) : null}
        </button>

        <button
          type="button"
          onClick={onNewBooking}
          className="min-h-[38px] px-4 py-2 rounded-xl bg-[#1D63ED] hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>New Booking</span>
        </button>
      </div>
    </header>
  );
};
