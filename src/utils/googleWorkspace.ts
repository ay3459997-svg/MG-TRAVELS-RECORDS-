import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import type { AppDatabase } from '../types/models';

export const GOOGLE_WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/drive.file',
] as const;

export interface GoogleAuthUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
}

export interface DriveBackupFile {
  id: string;
  name: string;
  modifiedTime: string;
  size?: string;
}

export interface GmailBackupMessage {
  id: string;
  subject: string;
  date: string;
  snippet: string;
  attachmentId?: string;
  filename?: string;
}

const firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);

function createGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of GOOGLE_WORKSPACE_SCOPES) {
    provider.addScope(scope);
  }
  provider.setCustomParameters({
    prompt: 'select_account',
  });
  return provider;
}

// Strict in-memory token cache & persistent UID reference
let cachedAccessToken: string | null = null;
const AUTH_USER_KEY = 'mg_travels_google_user_v1';

function mapFirebaseUser(user: User): GoogleAuthUser {
  const mapped: GoogleAuthUser = {
    uid: user.uid,
    email: user.email || '',
    displayName: user.displayName || user.email?.split('@')[0] || 'Google User',
    photoURL: user.photoURL || null,
  };
  try {
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(mapped));
  } catch {
    // Ignore storage quota errors
  }
  return mapped;
}

export function initGoogleAuth(
  onChange: (state: { user: GoogleAuthUser | null; hasLiveToken: boolean }) => void
): () => void {
  // Check cached user immediately on mount for instant state recovery
  try {
    const cachedRaw = localStorage.getItem(AUTH_USER_KEY);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw) as GoogleAuthUser;
      if (parsed && parsed.email) {
        onChange({ user: parsed, hasLiveToken: Boolean(cachedAccessToken) });
      }
    }
  } catch {
    // Ignore storage parse errors
  }

  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedAccessToken = null;
      try {
        localStorage.removeItem(AUTH_USER_KEY);
      } catch {
        // Ignore
      }
      onChange({ user: null, hasLiveToken: false });
      return;
    }
    onChange({
      user: mapFirebaseUser(user),
      hasLiveToken: Boolean(cachedAccessToken),
    });
  });
}

export async function googleSignIn(): Promise<{
  user: GoogleAuthUser;
  accessToken: string;
}> {
  const provider = createGoogleProvider();
  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error(
      'Google sign-in completed, but no Workspace access token was returned. Please try again and grant Gmail & Drive permissions.'
    );
  }
  cachedAccessToken = credential.accessToken;
  return {
    user: mapFirebaseUser(result.user),
    accessToken: cachedAccessToken,
  };
}

export async function googleSignOut(): Promise<void> {
  cachedAccessToken = null;
  try {
    localStorage.removeItem(AUTH_USER_KEY);
  } catch {
    // Ignore
  }
  await signOut(auth);
}

export function getAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearAccessToken(): void {
  cachedAccessToken = null;
}

async function parseGoogleApiError(res: Response, fallback: string): Promise<Error> {
  if (res.status === 401) {
    cachedAccessToken = null;
    return new Error(
      'Your Google session token has expired. Please click "Reconnect Google Account" to refresh access.'
    );
  }
  try {
    const data = (await res.json()) as { error?: { message?: string } };
    const msg = data?.error?.message;
    if (msg) {
      return new Error(msg);
    }
  } catch {
    // Ignore JSON parse failures
  }
  return new Error(`${fallback} (HTTP ${res.status})`);
}

function escapeDriveQueryValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

async function ensureDriveBackupFolder(
  accessToken: string,
  folderName: string
): Promise<string> {
  const safeName = folderName.trim() || 'MG TRAVELS Backups';
  const query = `name='${escapeDriveQueryValue(safeName)}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const searchUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
    query
  )}&fields=files(id,name)&spaces=drive`;

  const searchRes = await fetch(searchUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!searchRes.ok) {
    throw await parseGoogleApiError(searchRes, 'Unable to search Google Drive folders');
  }
  const searchData = (await searchRes.json()) as {
    files?: Array<{ id: string; name: string }>;
  };
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id;
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: safeName,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  if (!createRes.ok) {
    throw await parseGoogleApiError(createRes, 'Unable to create Google Drive backup folder');
  }
  const created = (await createRes.json()) as { id: string };
  return created.id;
}

export async function uploadBackupToDrive(
  accessToken: string,
  folderName: string,
  db: AppDatabase,
  filename: string
): Promise<DriveBackupFile> {
  const folderId = await ensureDriveBackupFolder(accessToken, folderName);
  const boundary = `mgtravels_${Date.now().toString(36)}`;
  const metadata = JSON.stringify({
    name: filename,
    mimeType: 'application/json',
    parents: [folderId],
    description: `${db.settings.businessName} backup snapshot (${db.bookings.length} bookings)`,
  });
  const payloadJson = JSON.stringify(db, null, 2);

  const multipartBody = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    metadata,
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    payloadJson,
    `--${boundary}--`,
  ].join('\r\n');

  const uploadRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime,size',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );
  if (!uploadRes.ok) {
    throw await parseGoogleApiError(uploadRes, 'Failed to upload backup to Google Drive');
  }
  return (await uploadRes.json()) as DriveBackupFile;
}

export async function listDriveBackups(
  accessToken: string,
  folderName: string
): Promise<DriveBackupFile[]> {
  const safeName = folderName.trim() || 'MG TRAVELS Backups';
  const folderQuery = `name='${escapeDriveQueryValue(safeName)}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const folderRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      folderQuery
    )}&fields=files(id)&spaces=drive`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!folderRes.ok) {
    throw await parseGoogleApiError(folderRes, 'Failed to access Google Drive folder');
  }
  const folderData = (await folderRes.json()) as { files?: Array<{ id: string }> };
  const folderId = folderData.files?.[0]?.id;
  if (!folderId) {
    return [];
  }

  const filesQuery = `'${escapeDriveQueryValue(folderId)}' in parents and trashed=false and mimeType='application/json'`;
  const filesRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      filesQuery
    )}&orderBy=modifiedTime desc&pageSize=15&fields=files(id,name,modifiedTime,size)`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!filesRes.ok) {
    throw await parseGoogleApiError(filesRes, 'Failed to list Google Drive backups');
  }
  const filesData = (await filesRes.json()) as { files?: DriveBackupFile[] };
  return filesData.files || [];
}

export function validateAppDatabaseBackup(parsed: unknown): parsed is AppDatabase {
  if (!parsed || typeof parsed !== 'object') return false;
  const candidate = parsed as Partial<AppDatabase>;
  return (
    Array.isArray(candidate.bookings) &&
    Array.isArray(candidate.customers) &&
    Array.isArray(candidate.vehicles) &&
    Array.isArray(candidate.drivers) &&
    Array.isArray(candidate.transactions) &&
    Boolean(candidate.settings)
  );
}

export async function downloadDriveBackup(
  accessToken: string,
  fileId: string
): Promise<AppDatabase> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    throw await parseGoogleApiError(res, 'Failed to download backup from Google Drive');
  }
  const parsed: unknown = await res.json();
  if (!validateAppDatabaseBackup(parsed)) {
    throw new Error('The selected Drive file is not a valid MG TRAVELS backup snapshot.');
  }
  return parsed;
}

function encodeBase64UrlUtf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeBase64StandardUtf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function decodeBase64UrlUtf8(base64Url: string): string {
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function encodeSubjectRfc2047(subject: string): string {
  const clean = sanitizeHeaderValue(subject);
  if (/^[\x20-\x7E]*$/.test(clean)) {
    return clean;
  }
  return `=?UTF-8?B?${encodeBase64StandardUtf8(clean)}?=`;
}

export async function sendGmailMessage(
  accessToken: string,
  params: {
    to: string;
    subject: string;
    bodyText: string;
    attachment?: {
      filename: string;
      mimeType: string;
      content: string;
    };
  }
): Promise<{ id: string }> {
  const cleanTo = sanitizeHeaderValue(params.to);
  if (!cleanTo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanTo)) {
    throw new Error('Please enter a valid recipient email address.');
  }

  const encodedSubject = encodeSubjectRfc2047(params.subject || 'MG TRAVELS Dispatch');
  let rawMime = '';

  if (params.attachment) {
    const boundary = `mg_mime_${Date.now().toString(36)}`;
    const attachmentBase64 = encodeBase64StandardUtf8(params.attachment.content);
    const wrappedAttachment = attachmentBase64.replace(/.{1,76}/g, '$&\r\n').trimEnd();
    const safeFileName = sanitizeHeaderValue(params.attachment.filename).replace(/"/g, '');

    rawMime = [
      `To: ${cleanTo}`,
      `Subject: ${encodedSubject}`,
      'MIME-Version: 1.0',
      `Content-Type: multipart/mixed; boundary="${boundary}"`,
      '',
      `--${boundary}`,
      'Content-Type: text/plain; charset="UTF-8"',
      'Content-Transfer-Encoding: 7bit',
      '',
      params.bodyText,
      '',
      `--${boundary}`,
      `Content-Type: ${params.attachment.mimeType}; name="${safeFileName}"`,
      `Content-Disposition: attachment; filename="${safeFileName}"`,
      'Content-Transfer-Encoding: base64',
      '',
      wrappedAttachment,
      `--${boundary}--`,
    ].join('\r\n');
  } else {
    rawMime = [
      `To: ${cleanTo}`,
      `Subject: ${encodedSubject}`,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset="UTF-8"',
      '',
      params.bodyText,
    ].join('\r\n');
  }

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      raw: encodeBase64UrlUtf8(rawMime),
    }),
  });

  if (!res.ok) {
    throw await parseGoogleApiError(res, 'Failed to send email via Gmail');
  }

  return (await res.json()) as { id: string };
}

export async function sendBackupToGmail(
  accessToken: string,
  userEmail: string,
  db: AppDatabase,
  filename: string
): Promise<{ id: string }> {
  const backupJson = JSON.stringify(db, null, 2);
  const summaryBody = [
    `${db.settings.businessName} — Automated Cloud Backup Snapshot`,
    ``,
    `Backup File: ${filename}`,
    `Created At: ${new Date().toLocaleString('en-IN')}`,
    `Bookings: ${db.bookings.length}`,
    `Customers: ${db.customers.length}`,
    `Drivers: ${db.drivers.length}`,
    `Vehicles: ${db.vehicles.length}`,
    `Ledger Entries: ${db.transactions.length}`,
    ``,
    `The complete JSON backup is attached to this email and can be restored anytime inside MG TRAVELS > Gmail & Drive Backup.`,
  ].join('\n');

  return sendGmailMessage(accessToken, {
    to: userEmail,
    subject: `[MG TRAVELS Backup] ${filename}`,
    bodyText: summaryBody,
    attachment: {
      filename,
      mimeType: 'application/json',
      content: backupJson,
    },
  });
}

interface GmailMessagePart {
  filename?: string;
  mimeType?: string;
  body?: {
    attachmentId?: string;
    data?: string;
  };
  parts?: GmailMessagePart[];
}

interface GmailMessageResponse {
  id: string;
  snippet?: string;
  payload?: {
    headers?: Array<{ name: string; value: string }>;
    parts?: GmailMessagePart[];
    body?: { data?: string };
  };
}

function findJsonAttachmentPart(parts?: GmailMessagePart[]): GmailMessagePart | null {
  if (!parts) return null;
  for (const part of parts) {
    if (
      part.filename &&
      part.filename.toLowerCase().endsWith('.json') &&
      (part.body?.attachmentId || part.body?.data)
    ) {
      return part;
    }
    const nested = findJsonAttachmentPart(part.parts);
    if (nested) return nested;
  }
  return null;
}

export async function listGmailBackups(
  accessToken: string
): Promise<GmailBackupMessage[]> {
  const query = encodeURIComponent('subject:"MG TRAVELS Backup" has:attachment');
  const listRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${query}&maxResults=10`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!listRes.ok) {
    throw await parseGoogleApiError(listRes, 'Failed to list Gmail backup emails');
  }
  const listData = (await listRes.json()) as {
    messages?: Array<{ id: string }>;
  };
  if (!listData.messages || listData.messages.length === 0) {
    return [];
  }

  const results = await Promise.all(
    listData.messages.map(async (m): Promise<GmailBackupMessage | null> => {
      const msgRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
          m.id
        )}?format=full`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );
      if (!msgRes.ok) return null;
      const msgData = (await msgRes.json()) as GmailMessageResponse;
      const headers = msgData.payload?.headers || [];
      const subject =
        headers.find((h) => h.name.toLowerCase() === 'subject')?.value ||
        'MG TRAVELS Backup';
      const date = headers.find((h) => h.name.toLowerCase() === 'date')?.value || '';
      const attachmentPart = findJsonAttachmentPart(msgData.payload?.parts);
      if (!attachmentPart) return null;
      return {
        id: msgData.id,
        subject,
        date,
        snippet: msgData.snippet || '',
        attachmentId: attachmentPart.body?.attachmentId,
        filename: attachmentPart.filename,
      };
    })
  );

  return results.filter((item): item is GmailBackupMessage => item !== null);
}

export async function downloadGmailBackup(
  accessToken: string,
  messageId: string,
  attachmentId?: string
): Promise<AppDatabase> {
  let rawData: string | undefined;

  if (attachmentId) {
    const attRes = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
        messageId
      )}/attachments/${encodeURIComponent(attachmentId)}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (!attRes.ok) {
      throw await parseGoogleApiError(attRes, 'Failed to fetch Gmail backup attachment');
    }
    const attJson = (await attRes.json()) as { data?: string };
    rawData = attJson.data;
  } else {
    const msgRes = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
        messageId
      )}?format=full`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (!msgRes.ok) {
      throw await parseGoogleApiError(msgRes, 'Failed to load Gmail backup message');
    }
    const msgData = (await msgRes.json()) as GmailMessageResponse;
    const part = findJsonAttachmentPart(msgData.payload?.parts);
    if (part?.body?.attachmentId) {
      return downloadGmailBackup(accessToken, messageId, part.body.attachmentId);
    }
    rawData = part?.body?.data;
  }

  if (!rawData) {
    throw new Error('No JSON backup attachment was found in this Gmail message.');
  }

  const decodedText = decodeBase64UrlUtf8(rawData);
  const parsed: unknown = JSON.parse(decodedText);
  if (!validateAppDatabaseBackup(parsed)) {
    throw new Error('The Gmail attachment is not a valid MG TRAVELS backup file.');
  }
  return parsed;
}
