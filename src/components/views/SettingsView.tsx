import React, { useState } from 'react';
import {
  CheckCircle2,
  CloudCog,
  Monitor,
  RotateCcw,
  Shield,
  Smartphone,
  Upload,
} from 'lucide-react';
import {
  AppDatabase,
  AppSection,
  AppSettings,
  DateFormatOption,
  PlatformViewMode,
  UserRole,
} from '../../types/models';
import { BrandLogo } from '../common/BrandLogo';
import { ConfirmDialog } from '../common/ConfirmDialog';

interface SettingsViewProps {
  db: AppDatabase;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onResetDemoData: () => void;
  onNavigate: (section: AppSection) => void;
}

const DEFAULT_LOGO_PATH = '/assets/aistudio/Screenshot_20261206_125948_62b9cee0.jpg';

export const SettingsView: React.FC<SettingsViewProps> = ({
  db,
  onUpdateSettings,
  onResetDemoData,
  onNavigate,
}) => {
  const s = db.settings;
  const [savedNotice, setSavedNotice] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateSettings({ businessLogo: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const triggerSaved = () => {
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="space-y-5 max-w-5xl">
      {savedNotice ? (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-4 py-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>Settings saved automatically to local storage.</span>
        </div>
      ) : null}

      {/* Business Identity & Logo */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Business Profile & Branding
          </h2>
          <button
            type="button"
            onClick={triggerSaved}
            className="px-3.5 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold"
          >
            Save Settings
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <BrandLogo
            src={s.businessLogo}
            businessName={s.businessName}
            size="xl"
          />
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Business Logo
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="min-h-[38px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Custom Logo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>
              {s.businessLogo !== DEFAULT_LOGO_PATH ? (
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ businessLogo: DEFAULT_LOGO_PATH })}
                  className="min-h-[38px] px-3 rounded-xl text-xs font-medium text-blue-600 hover:bg-blue-50"
                >
                  Restore MG TRAVELS Logo
                </button>
              ) : null}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Business Name
            </label>
            <input
              type="text"
              value={s.businessName}
              onChange={(e) => onUpdateSettings({ businessName: e.target.value })}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Business Phone Number
            </label>
            <input
              type="tel"
              value={s.phoneNumber}
              onChange={(e) => onUpdateSettings({ phoneNumber: e.target.value })}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            Business Address
          </label>
          <input
            type="text"
            value={s.businessAddress}
            onChange={(e) => onUpdateSettings({ businessAddress: e.target.value })}
            className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          />
        </div>
      </section>

      {/* Regional, GST & Receipt Customization */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-3">
          Currency, GST & Receipt Customization
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Currency
            </label>
            <input
              type="text"
              readOnly
              value="INR (₹)"
              className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Date Format
            </label>
            <select
              value={s.dateFormat}
              onChange={(e) =>
                onUpdateSettings({ dateFormat: e.target.value as DateFormatOption })
              }
              className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            >
              <option value="DD MMM YYYY">06 Dec 2026</option>
              <option value="DD/MM/YYYY">06/12/2026</option>
              <option value="YYYY-MM-DD">2026-12-06</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              GSTIN Number
            </label>
            <input
              type="text"
              value={s.gstNumber}
              onChange={(e) =>
                onUpdateSettings({ gstNumber: e.target.value.toUpperCase() })
              }
              className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              GST Rate (%)
            </label>
            <input
              type="number"
              min={0}
              max={28}
              value={s.gstRate}
              onChange={(e) =>
                onUpdateSettings({ gstRate: Number(e.target.value) || 0 })
              }
              className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={s.showGstOnReceipt}
            onChange={(e) => onUpdateSettings({ showGstOnReceipt: e.target.checked })}
            className="w-4 h-4 accent-blue-600"
          />
          <span>Show GSTIN & GST tax breakdown on printed booking receipts</span>
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Receipt Header Tagline
            </label>
            <input
              type="text"
              value={s.receiptHeaderNote}
              onChange={(e) =>
                onUpdateSettings({ receiptHeaderNote: e.target.value })
              }
              className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Receipt Footer Note
            </label>
            <input
              type="text"
              value={s.receiptFooterNote}
              onChange={(e) =>
                onUpdateSettings({ receiptFooterNote: e.target.value })
              }
              className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
        </div>
      </section>

      {/* Platform Mode, Theme & Permissions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-3">
            Appearance & Platform Layout
          </h2>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
              Theme Selection
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['light', 'dark'] as const).map((th) => (
                <button
                  key={th}
                  type="button"
                  onClick={() => onUpdateSettings({ theme: th })}
                  className={`min-h-[42px] rounded-xl text-xs font-semibold capitalize border transition-colors ${
                    s.theme === th
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {th} Mode
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
              Platform Interface Layout (Windows + Android)
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'auto', label: 'Auto', icon: Monitor },
                  { id: 'windows', label: 'Windows', icon: Monitor },
                  { id: 'android', label: 'Android', icon: Smartphone },
                ] as Array<{
                  id: PlatformViewMode;
                  label: string;
                  icon: React.ComponentType<{ className?: string }>;
                }>
              ).map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onUpdateSettings({ platformView: m.id })}
                    className={`min-h-[42px] px-2 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 transition-colors ${
                      s.platformView === m.id
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Google Account & Drive Backups
              </div>
              <div className="text-[11px] text-slate-500">
                Status: {s.googleBackup.lastBackupStatus}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('google')}
              className="min-h-[38px] px-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <CloudCog className="w-4 h-4" />
              <span>Manage Backup</span>
            </button>
          </div>
        </section>

        {/* User Permissions & Demo Data */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            <Shield className="w-4 h-4 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              User Role & Permissions
            </h2>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Active Staff Role
            </label>
            <select
              value={s.userRole}
              onChange={(e) => {
                const role = e.target.value as UserRole;
                const rolePermissions =
                  role === 'Owner / Admin'
                    ? {
                        canDeleteBookings: true,
                        canManageAccounting: true,
                        canExportReports: true,
                        canManageStaff: true,
                      }
                    : role === 'Dispatcher'
                      ? {
                          canDeleteBookings: false,
                          canManageAccounting: false,
                          canExportReports: true,
                          canManageStaff: true,
                        }
                      : {
                          canDeleteBookings: false,
                          canManageAccounting: true,
                          canExportReports: true,
                          canManageStaff: false,
                        };
                onUpdateSettings({ userRole: role, permissions: rolePermissions });
              }}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            >
              <option value="Owner / Admin">Owner / Admin</option>
              <option value="Dispatcher">Dispatcher</option>
              <option value="Accountant">Accountant</option>
            </select>
          </div>

          <div className="space-y-2.5 text-xs">
            {(
              [
                {
                  key: 'canDeleteBookings',
                  label: 'Allow deleting bookings',
                },
                {
                  key: 'canManageAccounting',
                  label: 'Allow editing income & expense ledger',
                },
                {
                  key: 'canExportReports',
                  label: 'Allow CSV, Excel & PDF report exports',
                },
                {
                  key: 'canManageStaff',
                  label: 'Allow adding/editing drivers & vehicles',
                },
              ] as const
            ).map((perm) => (
              <label
                key={perm.key}
                className="flex items-center justify-between py-1 cursor-pointer"
              >
                <span className="text-slate-700 dark:text-slate-300">
                  {perm.label}
                </span>
                <input
                  type="checkbox"
                  checked={s.permissions[perm.key]}
                  onChange={(e) =>
                    onUpdateSettings({
                      permissions: {
                        ...s.permissions,
                        [perm.key]: e.target.checked,
                      },
                    })
                  }
                  className="w-4 h-4 accent-blue-600"
                />
              </label>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setResetConfirmOpen(true)}
              className="w-full min-h-[40px] px-4 rounded-xl bg-red-50 dark:bg-red-950/30 hover:bg-red-100 text-red-600 dark:text-red-400 text-xs font-semibold inline-flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Sample Demo Data</span>
            </button>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={resetConfirmOpen}
        title="Reset all demo data?"
        description="This restores the default Indian sample customers, drivers, vehicles, bookings, and transactions."
        confirmLabel="Reset Demo Data"
        onConfirm={() => {
          onResetDemoData();
          setResetConfirmOpen(false);
        }}
        onCancel={() => setResetConfirmOpen(false)}
      />
    </div>
  );
};
