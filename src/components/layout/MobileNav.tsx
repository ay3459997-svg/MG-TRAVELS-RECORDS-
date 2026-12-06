import React, { useState } from 'react';
import {
  CalendarCheck,
  Car,
  IndianRupee,
  LayoutDashboard,
  Menu,
  Plus,
  UserPlus,
  UserCog,
  Receipt,
  Wallet,
  X,
} from 'lucide-react';
import { AppSection } from '../../types/models';

export type QuickActionType =
  | 'new-booking'
  | 'add-customer'
  | 'add-driver'
  | 'add-vehicle'
  | 'receive-payment'
  | 'add-expense';

interface MobileNavProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  onOpenMoreSheet: () => void;
  onQuickAction: (action: QuickActionType) => void;
}

export const MobileNav: React.FC<MobileNavProps> = ({
  activeSection,
  onSelectSection,
  onOpenMoreSheet,
  onQuickAction,
}) => {
  const [fabOpen, setFabOpen] = useState(false);

  const tabs: Array<{
    id: AppSection | 'more';
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
    { id: 'bookings', label: 'Bookings', icon: CalendarCheck },
    { id: 'vehicles', label: 'Fleet', icon: Car },
    { id: 'money', label: 'Money', icon: IndianRupee },
    { id: 'more', label: 'More', icon: Menu },
  ];

  const quickItems: Array<{
    id: QuickActionType;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'new-booking', label: 'New Booking', icon: CalendarCheck },
    { id: 'receive-payment', label: 'Receive Payment', icon: Receipt },
    { id: 'add-expense', label: 'Add Expense', icon: Wallet },
    { id: 'add-customer', label: 'Add Customer', icon: UserPlus },
    { id: 'add-driver', label: 'Add Driver', icon: UserCog },
    { id: 'add-vehicle', label: 'Add Vehicle', icon: Car },
  ];

  return (
    <>
      {fabOpen ? (
        <div
          className="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-xs"
          onClick={() => setFabOpen(false)}
        >
          <div
            className="fixed bottom-36 right-4 z-50 w-56 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-2 space-y-1"
            onClick={(e) => e.stopPropagation()}
          >
            {quickItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setFabOpen(false);
                    onQuickAction(item.id);
                  }}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center gap-3 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <Icon className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => setFabOpen((v) => !v)}
        aria-label="Quick Actions"
        className="no-print fixed bottom-20 right-4 z-40 w-14 h-14 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/30 flex items-center justify-center active:scale-95 transition-transform"
      >
        {fabOpen ? <X className="w-6 h-6" /> : <Plus className="w-6 h-6" />}
      </button>

      <nav className="no-print fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 h-16 px-2 grid grid-cols-5 items-center">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isMore = tab.id === 'more';
          const moreSections: AppSection[] = [
            'agent',
            'reports',
            'google',
            'notifications',
            'settings',
          ];
          const isActive = isMore
            ? moreSections.includes(activeSection)
            : activeSection === tab.id ||
              (tab.id === 'vehicles' &&
                (activeSection === 'drivers' || activeSection === 'customers'));

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (isMore) onOpenMoreSheet();
                else onSelectSection(tab.id as AppSection);
              }}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
                isActive
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-medium leading-none">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
