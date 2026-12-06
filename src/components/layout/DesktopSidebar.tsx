import React from 'react';
import {
  BarChart3,
  Bell,
  Bot,
  CalendarCheck,
  Car,
  CloudCog,
  IndianRupee,
  LayoutDashboard,
  Monitor,
  Settings,
  Smartphone,
  UserCog,
  Users,
} from 'lucide-react';
import { AppSection, AppSettings } from '../../types/models';
import { BrandLogo } from '../common/BrandLogo';

interface DesktopSidebarProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  settings: AppSettings;
  unreadNotifications: number;
  onTogglePlatformPreview: () => void;
}

const NAV_ITEMS: Array<{
  id: AppSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'agent', label: 'AI Agent', icon: Bot },
  { id: 'bookings', label: 'Bookings', icon: CalendarCheck },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'drivers', label: 'Drivers', icon: UserCog },
  { id: 'vehicles', label: 'Vehicles', icon: Car },
  { id: 'money', label: 'Accounts', icon: IndianRupee },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'google', label: 'Google Backup', icon: CloudCog },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({
  activeSection,
  onSelectSection,
  settings,
  unreadNotifications,
  onTogglePlatformPreview,
}) => {
  return (
    <aside className="no-print w-64 shrink-0 bg-gradient-to-b from-[#0E3B8A] via-[#0B2E6E] to-[#081F4D] text-white flex flex-col h-screen sticky top-0 select-none">
      {/* Brand Lockup */}
      <div className="px-5 py-5 border-b border-white/10 flex items-center gap-3">
        <BrandLogo
          src={settings.businessLogo}
          businessName={settings.businessName}
          size="md"
          className="border-white/30"
        />
        <div className="min-w-0">
          <div className="font-display font-bold text-base tracking-tight text-white truncate">
            {settings.businessName}
          </div>
          <div className="text-[11px] text-blue-200/80 truncate">
            Car Booking System
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl flex items-center justify-between text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white text-[#0E3B8A] shadow-sm font-semibold'
                  : 'text-blue-100/85 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 truncate">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-blue-600' : 'text-blue-200'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'notifications' && unreadNotifications > 0 ? (
                <span
                  className={`text-xs font-mono tabular-nums font-semibold ${
                    active ? 'text-blue-600' : 'text-blue-200'
                  }`}
                >
                  {unreadNotifications}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Admin Profile & Platform Switch */}
      <div className="p-3.5 border-t border-white/10 space-y-2.5">
        <div className="px-2.5 py-2 rounded-xl bg-white/8 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-blue-500/40 border border-white/25 flex items-center justify-center text-xs font-bold text-white shrink-0">
            {settings.userRole.slice(0, 1)}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-white truncate">Admin</div>
            <div className="text-[11px] text-blue-200/80 truncate">
              {settings.userRole}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onTogglePlatformPreview}
          className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-white/12 hover:bg-white/20 text-xs font-medium text-white flex items-center justify-center gap-2 transition-colors"
        >
          {settings.platformView === 'android' ? (
            <>
              <Monitor className="w-3.5 h-3.5" />
              <span>Windows View</span>
            </>
          ) : (
            <>
              <Smartphone className="w-3.5 h-3.5" />
              <span>Preview Android View</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
};
