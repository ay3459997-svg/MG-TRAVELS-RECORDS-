import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  CloudUpload,
  Download,
  FolderSync,
  HardDrive,
  LogOut,
  Mail,
  RefreshCw,
  RotateCcw,
  Send,
  Upload,
} from 'lucide-react';
import { AppDatabase, AppSettings } from '../../types/models';
import { formatDate, formatINR, getTodayISO } from '../../utils/formatters';
import { exportJSONBackup } from '../../utils/exportUtils';
import {
  DriveBackupFile,
  GmailBackupMessage,
  GoogleAuthUser,
  downloadDriveBackup,
  downloadGmailBackup,
  getAccessToken,
  listDriveBackups,
  listGmailBackups,
  sendBackupToGmail,
  sendGmailMessage,
  uploadBackupToDrive,
  validateAppDatabaseBackup,
} from '../../utils/googleWorkspace';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { GoogleSignInButton } from '../common/GoogleSignInButton';

interface GoogleBackupViewProps {
  db: AppDatabase;
  prefilledEmail?: { nonce: number; subject: string; body: string } | null;
  googleUser: GoogleAuthUser | null;
  hasLiveToken: boolean;
  authLoading: boolean;
  onGoogleSignIn: () => Promise<string | null>;
  onGoogleSignOut: () => Promise<void>;
  onUpdateGoogleBackup: (partial: Partial<AppSettings['googleBackup']>) => void;
  onRestoreDatabase: (restored: AppDatabase) => void;
}

type PendingCloudAction =
  | { kind: 'gmail-backup'; filename: string }
  | { kind: 'drive-backup'; filename: string }
  | { kind: 'gmail-send'; to: string; subject: string; body: string }
  | { kind: 'restore-drive'; file: DriveBackupFile }
  | { kind: 'restore-gmail'; msg: GmailBackupMessage }
  | null;

export const GoogleBackupView: React.FC<GoogleBackupViewProps> = ({
  db,
  prefilledEmail,
  googleUser,
  hasLiveToken,
  authLoading,
  onGoogleSignIn,
  onGoogleSignOut,
  onUpdateGoogleBackup,
  onRestoreDatabase,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'info' | 'success' | 'warning';
    text: string;
  } | null>(null);

  const [pendingRestore, setPendingRestore] = useState<AppDatabase | null>(null);
  const [pendingCloudAction, setPendingCloudAction] =
    useState<PendingCloudAction>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const [cloudSourceTab, setCloudSourceTab] = useState<'gmail' | 'drive'>('gmail');
  const [gmailBackups, setGmailBackups] = useState<GmailBackupMessage[]>([]);
  const [driveBackups, setDriveBackups] = useState<DriveBackupFile[]>([]);
  const [loadingCloudList, setLoadingCloudList] = useState(false);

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

  const fetchCloudBackups = async (source: 'gmail' | 'drive', explicitToken?: string | null) => {
    const token = explicitToken ?? getAccessToken();
    if (!token) {
      setStatusBanner({
        type: 'warning',
        text: 'Click "Sign in with Google" or "Reconnect Session" to load your Gmail and Google Drive backups.',
      });
      return;
    }
    setLoadingCloudList(true);
    try {
      if (source === 'gmail') {
        const items = await listGmailBackups(token);
        setGmailBackups(items);
      } else {
        const items = await listDriveBackups(token, db.settings.googleBackup.driveFolderName);
        setDriveBackups(items);
      }
    } catch (err) {
      setStatusBanner({
        type: 'warning',
        text: err instanceof Error ? err.message : 'Unable to load cloud backups.',
      });
    } finally {
      setLoadingCloudList(false);
    }
  };

  const handleConnectClick = async () => {
    setStatusBanner(null);
    const token = await onGoogleSignIn();
    if (token) {
      setStatusBanner({
        type: 'success',
        text: 'Google account connected! Live Gmail backup, Google Drive sync, and email dispatch are ready.',
      });
      void fetchCloudBackups(cloudSourceTab, token);
    }
  };

  const handleDisconnectClick = async () => {
    await onGoogleSignOut();
    setGmailBackups([]);
    setDriveBackups([]);
    setStatusBanner({
      type: 'info',
      text: 'Signed out of Google account. Local data remains safely stored on this device.',
    });
  };

  const ensureTokenOrPrompt = async (): Promise<string | null> => {
    const current = getAccessToken();
    if (current) return current;
    const refreshed = await onGoogleSignIn();
    if (!refreshed) {
      setStatusBanner({
        type: 'warning',
        text: 'Please sign in with your Google / Gmail account first to continue.',
      });
      return null;
    }
    return refreshed;
  };

  const handleRequestGmailBackup = async () => {
    const token = await ensureTokenOrPrompt();
    if (!token) return;
    const timestamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    setPendingCloudAction({
      kind: 'gmail-backup',
      filename: `mg-travels-backup-${timestamp}.json`,
    });
  };

  const handleRequestDriveBackup = async () => {
    const token = await ensureTokenOrPrompt();
    if (!token) return;
    const timestamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    setPendingCloudAction({
      kind: 'drive-backup',
      filename: `mg-travels-backup-${timestamp}.json`,
    });
  };

  const handleRequestSendGmail = async () => {
    const cleanTo = toEmail.trim();
    if (!cleanTo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanTo)) {
      setStatusBanner({
        type: 'warning',
        text: 'Please enter a valid recipient email address before sending.',
      });
      return;
    }
    const token = await ensureTokenOrPrompt();
    if (!token) return;
    setPendingCloudAction({
      kind: 'gmail-send',
      to: cleanTo,
      subject: emailSubject.trim() || `${db.settings.businessName} Dispatch`,
      body: emailBody,
    });
  };

  const executePendingCloudAction = async () => {
    if (!pendingCloudAction) return;
    const action = pendingCloudAction;
    setPendingCloudAction(null);

    const token = getAccessToken();
    if (!token) {
      setStatusBanner({
        type: 'warning',
        text: 'Google session expired. Please reconnect your Google account and try again.',
      });
      return;
    }

    setBusyAction(action.kind);
    try {
      if (action.kind === 'gmail-backup') {
        const targetEmail = googleUser?.email || db.settings.googleBackup.connectedEmail;
        if (!targetEmail) {
          throw new Error('Could not determine your connected Gmail address.');
        }
        await sendBackupToGmail(token, targetEmail, db, action.filename);
        onUpdateGoogleBackup({
          connectedEmail: targetEmail,
          lastBackupAt: new Date().toISOString(),
          lastBackupStatus: 'Synced',
          lastBackupFileName: action.filename,
        });
        setStatusBanner({
          type: 'success',
          text: `Backup "${action.filename}" sent to your Gmail account (${targetEmail}).`,
        });
        if (cloudSourceTab === 'gmail') {
          void fetchCloudBackups('gmail', token);
        }
      } else if (action.kind === 'drive-backup') {
        const uploaded = await uploadBackupToDrive(
          token,
          db.settings.googleBackup.driveFolderName,
          db,
          action.filename
        );
        onUpdateGoogleBackup({
          connectedEmail: googleUser?.email || db.settings.googleBackup.connectedEmail,
          lastBackupAt: new Date().toISOString(),
          lastBackupStatus: 'Synced',
          lastBackupFileName: uploaded.name || action.filename,
        });
        setStatusBanner({
          type: 'success',
          text: `Backup "${uploaded.name}" uploaded to Google Drive folder "${db.settings.googleBackup.driveFolderName}".`,
        });
        if (cloudSourceTab === 'drive') {
          void fetchCloudBackups('drive', token);
        }
      } else if (action.kind === 'gmail-send') {
        await sendGmailMessage(token, {
          to: action.to,
          subject: action.subject,
          bodyText: action.body,
        });
        setStatusBanner({
          type: 'success',
          text: `Email "${action.subject}" sent via Gmail to ${action.to}.`,
        });
      } else if (action.kind === 'restore-drive') {
        const restored = await downloadDriveBackup(token, action.file.id);
        onRestoreDatabase(restored);
        setStatusBanner({
          type: 'success',
          text: `Database restored from Google Drive backup "${action.file.name}".`,
        });
      } else if (action.kind === 'restore-gmail') {
        const restored = await downloadGmailBackup(
          token,
          action.msg.id,
          action.msg.attachmentId
        );
        onRestoreDatabase(restored);
        setStatusBanner({
          type: 'success',
          text: `Database restored from Gmail backup "${action.msg.filename || action.msg.subject}".`,
        });
      }
    } catch (err) {
      if (action.kind === 'gmail-backup' || action.kind === 'drive-backup') {
        onUpdateGoogleBackup({ lastBackupStatus: 'Error' });
      }
      setStatusBanner({
        type: 'warning',
        text: err instanceof Error ? err.message : 'Google Workspace action failed.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleManualLocalBackup = () => {
    const today = getTodayISO();
    const filename = `mg-travels-backup-${today}.json`;
    exportJSONBackup(db, filename);
    onUpdateGoogleBackup({
      lastBackupAt: new Date().toISOString(),
      lastBackupStatus: hasLiveToken ? db.settings.googleBackup.lastBackupStatus : 'Simulated',
      lastBackupFileName: filename,
    });
    setStatusBanner({
      type: 'success',
      text: `Local backup file "${filename}" downloaded to your device.`,
    });
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed: unknown = JSON.parse(String(reader.result));
        if (validateAppDatabaseBackup(parsed)) {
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

  const gb = db.settings.googleBackup;
  const activeEmail = googleUser?.email || gb.connectedEmail;

  const confirmDialogConfig = (() => {
    if (!pendingCloudAction) return null;
    switch (pendingCloudAction.kind) {
      case 'gmail-backup':
        return {
          title: 'Send Backup Snapshot to Your Gmail?',
          description: `This will email a full JSON backup (${pendingCloudAction.filename}) containing ${db.bookings.length} bookings, ${db.customers.length} customers, and ${db.transactions.length} ledger entries to ${activeEmail}.`,
          confirmLabel: 'Send Backup Email',
        };
      case 'drive-backup':
        return {
          title: 'Upload Backup to Google Drive?',
          description: `This will save ${pendingCloudAction.filename} (${db.bookings.length} bookings) inside your Google Drive folder "${gb.driveFolderName}".`,
          confirmLabel: 'Upload to Drive',
        };
      case 'gmail-send':
        return {
          title: 'Confirm Gmail Dispatch',
          description: `Send email "${pendingCloudAction.subject}" to ${pendingCloudAction.to} from ${activeEmail || 'your Gmail account'}?`,
          confirmLabel: 'Send Email',
        };
      case 'restore-drive':
        return {
          title: 'Restore from Google Drive Backup?',
          description: `This will overwrite your current local bookings (${db.bookings.length}), customers (${db.customers.length}), and ledger entries with "${pendingCloudAction.file.name}".`,
          confirmLabel: 'Restore from Drive',
        };
      case 'restore-gmail':
        return {
          title: 'Restore from Gmail Backup?',
          description: `This will overwrite your current local bookings (${db.bookings.length}), customers (${db.customers.length}), and ledger entries with "${pendingCloudAction.msg.filename || pendingCloudAction.msg.subject}".`,
          confirmLabel: 'Restore from Gmail',
        };
    }
  })();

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
        {/* Google Account Login + Gmail & Drive Backup Card */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-5">
          <div className="text-center space-y-2.5 pb-4 border-b border-slate-200 dark:border-slate-800">
            {googleUser?.photoURL ? (
              <img
                src={googleUser.photoURL}
                alt={googleUser.displayName}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-full mx-auto border-2 border-blue-500/30 shadow-xs object-cover"
              />
            ) : (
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
            )}

            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {googleUser
                  ? `Signed in as ${googleUser.displayName}`
                  : activeEmail
                    ? `Gmail Account: ${activeEmail}`
                    : 'Gmail Account Login & Cloud Backup'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                {activeEmail || 'Not signed in — Local Backup Mode'}
              </p>
              {googleUser ? (
                <div className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      hasLiveToken ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                  <span>
                    {hasLiveToken
                      ? 'Live Gmail & Drive session active'
                      : 'Signed in — click Reconnect for live sync'}
                  </span>
                </div>
              ) : null}
            </div>

            <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
              <GoogleSignInButton
                onClick={handleConnectClick}
                loading={authLoading}
                label={
                  googleUser
                    ? hasLiveToken
                      ? 'Switch Gmail Account'
                      : 'Reconnect Gmail & Drive'
                    : 'Sign in with Google'
                }
              />
              {googleUser ? (
                <button
                  type="button"
                  onClick={handleDisconnectClick}
                  className="h-10 px-3.5 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              ) : null}
            </div>
          </div>

          {/* Checklist */}
          <div className="space-y-2 text-xs">
            <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Account Login via Google & Gmail ({activeEmail || 'Optional'})
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Automatic Schedule ({gb.autoBackupEnabled ? gb.backupFrequency : 'Paused'})
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Last Backup:{' '}
                <span className="font-mono">
                  {gb.lastBackupAt
                    ? new Date(gb.lastBackupAt).toLocaleString('en-IN')
                    : 'Never'}
                </span>{' '}
                ({gb.lastBackupStatus})
              </span>
            </div>
          </div>

          {/* Backup Schedule & Folder Settings */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5 border border-slate-200/80 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Enable Backup Schedule Reminder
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
                  Google Drive Folder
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

          {/* Cloud & Local Backup Actions */}
          <div className="space-y-2.5 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleRequestGmailBackup}
                className="min-h-[44px] px-4 rounded-xl bg-[#1D63ED] hover:bg-blue-700 disabled:opacity-55 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 shadow-xs"
              >
                <Mail className="w-4 h-4" />
                <span>
                  {busyAction === 'gmail-backup' ? 'Sending...' : 'Back Up to Gmail'}
                </span>
              </button>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleRequestDriveBackup}
                className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-55 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 shadow-xs"
              >
                <CloudUpload className="w-4 h-4" />
                <span>
                  {busyAction === 'drive-backup'
                    ? 'Uploading...'
                    : 'Back Up to Drive'}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleManualLocalBackup}
                className="min-h-[42px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Download Local .json</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[42px] px-4 rounded-xl bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300 text-xs font-semibold inline-flex items-center justify-center gap-2"
              >
                <Upload className="w-4 h-4" />
                <span>Restore Local .json</span>
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileSelect}
              className="hidden"
            />
          </div>

          {/* Cloud Backup History & Restore */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setCloudSourceTab('gmail');
                    if (hasLiveToken && gmailBackups.length === 0) {
                      void fetchCloudBackups('gmail');
                    }
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                    cloudSourceTab === 'gmail'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Gmail Backups
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCloudSourceTab('drive');
                    if (hasLiveToken && driveBackups.length === 0) {
                      void fetchCloudBackups('drive');
                    }
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                    cloudSourceTab === 'drive'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Drive Backups
                </button>
              </div>
              <button
                type="button"
                disabled={loadingCloudList}
                onClick={async () => {
                  const token = await ensureTokenOrPrompt();
                  if (token) {
                    void fetchCloudBackups(cloudSourceTab, token);
                  }
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
              >
                <FolderSync className={`w-3.5 h-3.5 ${loadingCloudList ? 'animate-spin' : ''}`} />
                <span>Load Cloud Backups</span>
              </button>
            </div>

            {cloudSourceTab === 'gmail' ? (
              gmailBackups.length === 0 ? (
                <p className="text-[11px] text-slate-500">
                  {hasLiveToken
                    ? 'Click "Load Cloud Backups" to check your Gmail for saved MG TRAVELS backup emails.'
                    : 'Sign in with Google above to browse and restore backup snapshots from your Gmail.'}
                </p>
              ) : (
                <div className="space-y-2 max-h-44 overflow-y-auto">
                  {gmailBackups.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {item.filename || item.subject}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">{item.date}</div>
                      </div>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => setPendingCloudAction({ kind: 'restore-gmail', msg: item })}
                        className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Restore</span>
                      </button>
                    </div>
                  ))}
                </div>
              )
            ) : driveBackups.length === 0 ? (
              <p className="text-[11px] text-slate-500">
                {hasLiveToken
                  ? `Click "Load Cloud Backups" to list snapshots inside "${gb.driveFolderName}".`
                  : 'Sign in with Google above to browse and restore backup snapshots from Google Drive.'}
              </p>
            ) : (
              <div className="space-y-2 max-h-44 overflow-y-auto">
                {driveBackups.map((file) => (
                  <div
                    key={file.id}
                    className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {file.name}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {new Date(file.modifiedTime).toLocaleString('en-IN')}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => setPendingCloudAction({ kind: 'restore-drive', file })}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Restore</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <HardDrive className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>
              {gb.lastBackupFileName
                ? `Latest snapshot: ${gb.lastBackupFileName}`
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
                  Send booking summaries or accounting reports directly from your Gmail
                </p>
              </div>
            </div>
            {activeEmail ? (
              <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-full shrink-0">
                <Cloud className="w-3 h-3 inline mr-1" />
                Ready
              </span>
            ) : null}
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
              rows={9}
              value={emailBody}
              onChange={(e) => setEmailBody(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs leading-relaxed font-mono"
            />
          </div>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleRequestSendGmail}
            className="w-full min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-55 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
          >
            <Send className="w-4 h-4" />
            <span>
              {busyAction === 'gmail-send' ? 'Sending via Gmail...' : 'Send via Gmail'}
            </span>
          </button>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(pendingRestore)}
        title="Restore database from local backup file?"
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
        open={Boolean(confirmDialogConfig)}
        title={confirmDialogConfig?.title || ''}
        description={confirmDialogConfig?.description || ''}
        confirmLabel={confirmDialogConfig?.confirmLabel || 'Confirm'}
        destructive={false}
        onConfirm={executePendingCloudAction}
        onCancel={() => setPendingCloudAction(null)}
      />
    </div>
  );
};
