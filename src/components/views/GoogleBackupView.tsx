import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  Download,
  HardDrive,
  Mail,
  RefreshCw,
  Send,
  Upload,
} from 'lucide-react';
import { AppDatabase, AppSettings } from '../../types/models';
import { formatDate, formatINR, getTodayISO } from '../../utils/formatters';
import { exportJSONBackup } from '../../utils/exportUtils';
import { ConfirmDialog } from '../common/ConfirmDialog';

interface GoogleBackupViewProps {
  db: AppDatabase;
  prefilledEmail?: { nonce: number; subject: string; body: string } | null;
  onUpdateGoogleBackup: (partial: Partial<AppSettings['googleBackup']>) => void;
  onRestoreDatabase: (restored: AppDatabase) => void;
}

export const GoogleBackupView: React.FC<GoogleBackupViewProps> = ({
  db,
  prefilledEmail,
  onUpdateGoogleBackup,
  onRestoreDatabase,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'info' | 'success' | 'warning';
    text: string;
  } | null>(null);

  const [pendingRestore, setPendingRestore] = useState<AppDatabase | null>(null);
  const [confirmGmailOpen, setConfirmGmailOpen] = useState(false);

  // Email composer state
  const [selectedBookingId, setSelectedBookingId] = useState(
    db.bookings[0]?.id || ''
  );
  const [toEmail, setToEmail] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');

  useEffect(() => {
    if (prefilledEmail && prefilledEmail.nonce > 0) {
      setEmailSubject(prefilledEmail.subject);
      setEmailBody(prefilledEmail.body);
      setStatusBanner({
        type: 'info',
        text: 'Report summary loaded into the Gmail composer below.',
      });
    }
  }, [prefilledEmail]);

  const loadBookingIntoComposer = (bookingId: string) => {
    setSelectedBookingId(bookingId);
    const bk = db.bookings.find((b) => b.id === bookingId);
    if (!bk) return;
    const cust = db.customers.find((c) => c.id === bk.customerId);
    const drv = db.drivers.find((d) => d.id === bk.driverId);
    const veh = db.vehicles.find((v) => v.id === bk.vehicleId);
    setEmailSubject(`${db.settings.businessName} Booking Summary — ${bk.id}`);
    setEmailBody(
      [
        `Hello,`,
        ``,
        `Here is the booking summary from ${db.settings.businessName}:`,
        `Booking ID: ${bk.id}`,
        `Customer: ${cust?.fullName || 'N/A'} (${cust?.mobileNumber || 'N/A'})`,
        `Travel Date: ${formatDate(bk.travelDate, db.settings.dateFormat)} at ${bk.pickupTime}`,
        `Route: ${bk.pickupAddress} -> ${bk.dropAddress}`,
        `Trip Type: ${bk.tripType} (${bk.totalKm} km)`,
        `Vehicle: ${veh ? `${veh.name} (${veh.registrationNumber})` : 'Pending'}`,
        `Driver: ${drv ? `${drv.name} (${drv.mobileNumber})` : 'Pending'}`,
        `Total Amount: ${formatINR(bk.bookingAmount)}`,
        `Status: ${bk.status}`,
        ``,
        `Regards,`,
        `${db.settings.businessName} (${db.settings.phoneNumber})`,
      ].join('\n')
    );
  };

  useEffect(() => {
    if (!emailSubject && db.bookings[0]) {
      loadBookingIntoComposer(db.bookings[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGoogleSignIn = () => {
    setStatusBanner({
      type: 'warning',
      text: 'Google Workspace OAuth has not been finalized in the setup card yet. Once you confirm Google Drive & Gmail access in AI Studio, live Google Sign-In, Drive upload, and Gmail sending activate here. You can still use Local JSON Backup & Restore right now.',
    });
  };

  const handleManualLocalBackup = () => {
    const today = getTodayISO();
    const filename = `mg-travels-backup-${today}.json`;
    exportJSONBackup(db, filename);
    onUpdateGoogleBackup({
      lastBackupAt: new Date().toISOString(),
      lastBackupStatus: 'Simulated',
      lastBackupFileName: filename,
    });
    setStatusBanner({
      type: 'success',
      text: `Local backup file "${filename}" downloaded. Demo backup status updated (not uploaded to live Google Drive until Google sign-in is connected).`,
    });
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppDatabase;
        if (
          parsed &&
          Array.isArray(parsed.bookings) &&
          Array.isArray(parsed.customers) &&
          Array.isArray(parsed.vehicles)
        ) {
          setPendingRestore(parsed);
        } else {
          setStatusBanner({
            type: 'warning',
            text: 'Invalid backup file format. Please select a valid MG TRAVELS JSON backup.',
          });
        }
      } catch {
        setStatusBanner({
          type: 'warning',
          text: 'Could not parse JSON backup file.',
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmSendGmail = () => {
    setConfirmGmailOpen(false);
    setStatusBanner({
      type: 'warning',
      text: `Gmail send preview ready for ${toEmail || 'recipient'}, but live Gmail API delivery requires completing Google Workspace sign-in first.`,
    });
  };

  const gb = db.settings.googleBackup;

  return (
    <div className="space-y-5">
      {statusBanner ? (
        <div
          className={`rounded-2xl border p-4 flex items-start gap-3 text-xs ${
            statusBanner.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
              : statusBanner.type === 'warning'
                ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                : 'bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300'
          }`}
        >
          {statusBanner.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span className="leading-relaxed">{statusBanner.text}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Google Account & Drive Backup Card */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-5">
          <div className="text-center space-y-2 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="w-14 h-14 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center mx-auto shadow-xs">
              <svg viewBox="0 0 48 48" className="w-8 h-8">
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
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {gb.connectedEmail ? 'Connected with Google' : 'Google Drive & Gmail Backup'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
              {gb.connectedEmail || 'Local / Demo Backup Mode'}
            </p>
            <div className="pt-1 flex justify-center">
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:bg-slate-50 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center gap-2.5 shadow-xs"
              >
                <Cloud className="w-4 h-4 text-blue-600" />
                <span>{gb.connectedEmail ? 'Switch Google Account' : 'Sign in with Google'}</span>
              </button>
            </div>
          </div>

          {/* Checklist matching reference screenshot */}
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Automatic Backup ({gb.autoBackupEnabled ? gb.backupFrequency : 'Paused'})
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Shared schema for Android & Windows</span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Backup Last:{' '}
                <span className="font-mono">
                  {gb.lastBackupAt
                    ? new Date(gb.lastBackupAt).toLocaleString('en-IN')
                    : 'Never'}
                </span>{' '}
                ({gb.lastBackupStatus})
              </span>
            </div>
          </div>

          {/* Automatic Backup Settings */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5 border border-slate-200/80 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Enable Automatic Schedule
              </div>
              <input
                type="checkbox"
                checked={gb.autoBackupEnabled}
                onChange={(e) =>
                  onUpdateGoogleBackup({ autoBackupEnabled: e.target.checked })
                }
                className="w-4 h-4 accent-blue-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Frequency
                </label>
                <select
                  value={gb.backupFrequency}
                  onChange={(e) =>
                    onUpdateGoogleBackup({
                      backupFrequency: e.target.value as 'Daily' | 'Weekly' | 'Manual',
                    })
                  }
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  <option value="Daily">Daily</option>
                  <option value="Weekly">Weekly</option>
                  <option value="Manual">Manual Only</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Drive Folder
                </label>
                <input
                  type="text"
                  value={gb.driveFolderName}
                  onChange={(e) =>
                    onUpdateGoogleBackup({ driveFolderName: e.target.value })
                  }
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Prominent Backup Now & Restore Data Buttons */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={handleManualLocalBackup}
              className="w-full min-h-[44px] px-4 rounded-xl bg-[#1D63ED] hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-xs"
            >
              <Download className="w-4 h-4" />
              <span>Backup Now (.json)</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[44px] px-4 rounded-xl bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300 text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              <Upload className="w-4 h-4" />
              <span>Restore Data</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileSelect}
              className="hidden"
            />
          </div>

          <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <HardDrive className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>
              {gb.lastBackupFileName
                ? `Latest local snapshot: ${gb.lastBackupFileName}`
                : 'Your data is stored safely in local persistence and exportable anytime.'}
            </span>
          </p>
        </section>

        {/* Gmail Integration Card */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <Mail className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Gmail Booking & Report Dispatch
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Prepare and send booking summaries or accounting reports
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedBookingId}
              onChange={(e) => loadBookingIntoComposer(e.target.value)}
              className="flex-1 min-w-[200px] h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              {db.bookings.map((b) => (
                <option key={b.id} value={b.id}>
                  Load Booking {b.id} ({formatDate(b.travelDate, db.settings.dateFormat)})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => loadBookingIntoComposer(selectedBookingId)}
              className="h-10 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reload Summary</span>
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Recipient Email *
            </label>
            <input
              type="email"
              value={toEmail}
              onChange={(e) => setToEmail(e.target.value)}
              placeholder="client@company.com"
              className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Subject
            </label>
            <input
              type="text"
              value={emailSubject}
              onChange={(e) => setEmailSubject(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Message Body
            </label>
            <textarea
              rows={8}
              value={emailBody}
              onChange={(e) => setEmailBody(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs leading-relaxed font-mono"
            />
          </div>

          <button
            type="button"
            onClick={() => setConfirmGmailOpen(true)}
            className="w-full min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
          >
            <Send className="w-4 h-4" />
            <span>Preview & Send via Gmail</span>
          </button>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(pendingRestore)}
        title="Restore database from backup file?"
        description={`This will replace your current bookings (${db.bookings.length}), customers (${db.customers.length}), and ledger entries with the uploaded snapshot (${pendingRestore?.bookings.length || 0} bookings).`}
        confirmLabel="Restore Snapshot"
        destructive={false}
        onConfirm={() => {
          if (pendingRestore) {
            onRestoreDatabase(pendingRestore);
            setPendingRestore(null);
            setStatusBanner({
              type: 'success',
              text: 'Database successfully restored from JSON backup file.',
            });
          }
        }}
        onCancel={() => setPendingRestore(null)}
      />

      <ConfirmDialog
        open={confirmGmailOpen}
        title="Confirm Gmail Dispatch"
        description={`Send "${emailSubject}" to ${toEmail || '(no email entered)'}?`}
        confirmLabel="Send Email"
        destructive={false}
        onConfirm={handleConfirmSendGmail}
        onCancel={() => setConfirmGmailOpen(false)}
      />
    </div>
  );
};
