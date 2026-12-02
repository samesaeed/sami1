import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Request } from 'express';
import { ensurePostgresSchema, isSqlConfigured } from '../db/index.ts';
import { isSupabaseRestConfigured } from '../db/supabaseRest.ts';
import {
  deleteAppUserFromDb,
  fetchAllAppPredictionsFromDb,
  fetchAllAppUsersFromDb,
  upsertAppPredictionInDb,
  upsertAppUserInDb,
} from '../db/appStore.ts';

export interface AppUserRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatar: string;
  provider: 'manual' | 'google';
  googleSub?: string;
  passwordHash?: string;
  role: 'user';
  status: 'active' | 'suspended';
  planName: string;
  favorites: string[];
  devices: string[];
  points?: number;
  correctPredictions?: number;
  predictionsCount?: number;
  pushTokens?: Array<{ token: string; platform: string; updatedAt: string }>;
  createdAt: string;
  lastLoginAt: string;
}

export interface PublicAppUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatar: string;
  provider: 'manual' | 'google';
  role: 'user';
  status: 'active' | 'suspended';
  planName: string;
  favorites: string[];
  points: number;
  correctPredictions: number;
  predictionsCount: number;
  createdAt: string;
  lastLoginAt: string;
}

export interface AppPredictionRecord {
  id: string;
  userId: string;
  matchId: string;
  gameId: number;
  homeTeam: string;
  awayTeam: string;
  homeLogo: string;
  awayLogo: string;
  tournament: string;
  matchStartTime: string;
  predictedHomeScore: number;
  predictedAwayScore: number;
  predictedOutcome: 'home' | 'draw' | 'away';
  status: 'pending' | 'exact' | 'outcome' | 'wrong';
  pointsAwarded: number;
  actualHomeScore?: number;
  actualAwayScore?: number;
  createdAt: string;
  updatedAt: string;
  settledAt?: string;
}

const APP_USERS_FILE = path.join(process.cwd(), 'app-users.json');
const APP_USERS_BACKUP_FILE = path.join(process.cwd(), 'app-users.backup.json');
const APP_PREDICTIONS_FILE = path.join(process.cwd(), 'app-predictions.json');
const APP_PREDICTIONS_BACKUP_FILE = path.join(process.cwd(), 'app-predictions.backup.json');

const RUNTIME_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');
function getSessionSecret(): string {
  const configured = String(process.env.APP_SESSION_SECRET || '').trim();
  return configured || RUNTIME_FALLBACK_SECRET;
}

let appUsersList: AppUserRecord[] = [];
const revokedTokenHashes = new Map<string, number>();
const authRateLimiter = new Map<string, { failedCount: number; lockedUntil: number; lastAt: number }>();

function loadAppUsersDb(): AppUserRecord[] {
  try {
    if (fs.existsSync(APP_USERS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(APP_USERS_FILE, 'utf8'));
      if (Array.isArray(parsed)) {
        appUsersList = parsed;
        return appUsersList;
      }
    }
    if (fs.existsSync(APP_USERS_BACKUP_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(APP_USERS_BACKUP_FILE, 'utf8'));
      if (Array.isArray(parsed)) {
        appUsersList = parsed;
        return appUsersList;
      }
    }
  } catch (err) {
    console.error('Failed to load app-users.json:', err);
  }
  appUsersList = [];
  return appUsersList;
}

export function saveAppUsersDb() {
  try {
    const json = JSON.stringify(appUsersList, null, 2);
    const tmpFile = `${APP_USERS_FILE}.tmp`;
    fs.writeFileSync(tmpFile, json, 'utf8');
    fs.renameSync(tmpFile, APP_USERS_FILE);
    fs.writeFileSync(APP_USERS_BACKUP_FILE, json, 'utf8');
  } catch (err) {
    console.error('Failed to save app-users.json:', err);
  }
}

loadAppUsersDb();

let appPredictionsList: AppPredictionRecord[] = [];

function loadPredictionsDb(): AppPredictionRecord[] {
  try {
    if (fs.existsSync(APP_PREDICTIONS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(APP_PREDICTIONS_FILE, 'utf8'));
      if (Array.isArray(parsed)) {
        appPredictionsList = parsed;
        return appPredictionsList;
      }
    }
    if (fs.existsSync(APP_PREDICTIONS_BACKUP_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(APP_PREDICTIONS_BACKUP_FILE, 'utf8'));
      if (Array.isArray(parsed)) {
        appPredictionsList = parsed;
        return appPredictionsList;
      }
    }
  } catch (err) {
    console.error('Failed to load app-predictions.json:', err);
  }
  appPredictionsList = [];
  return appPredictionsList;
}

function savePredictionsDb() {
  try {
    const json = JSON.stringify(appPredictionsList, null, 2);
    const tmpFile = `${APP_PREDICTIONS_FILE}.tmp`;
    fs.writeFileSync(tmpFile, json, 'utf8');
    fs.renameSync(tmpFile, APP_PREDICTIONS_FILE);
    fs.writeFileSync(APP_PREDICTIONS_BACKUP_FILE, json, 'utf8');
  } catch (err) {
    console.error('Failed to save app-predictions.json:', err);
  }
}

loadPredictionsDb();

const deletedAppUserIds = new Set<string>();
let lastAppDbSyncAt = 0;
let activeAppDbSyncPromise: Promise<void> | null = null;

function toEpochMs(iso?: string): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

export async function syncAppUsersAndPredictionsFromDb(force: boolean = false): Promise<void> {
  if (!isSqlConfigured && !isSupabaseRestConfigured) return;
  const now = Date.now();
  if (!force && now - lastAppDbSyncAt < 30_000) {
    return;
  }
  if (!activeAppDbSyncPromise) {
    activeAppDbSyncPromise = (async () => {
      try {
        if (isSqlConfigured) {
          const ready = await ensurePostgresSchema();
          if (!ready && !isSupabaseRestConfigured) return;
        }

        const [dbUsers, dbPredictions] = await Promise.all([
          fetchAllAppUsersFromDb(),
          fetchAllAppPredictionsFromDb(),
        ]);

        const mergedUsers = new Map<string, AppUserRecord>();
        const dbUserIds = new Set<string>();
        for (const u of dbUsers) {
          if (!u?.id || deletedAppUserIds.has(u.id)) continue;
          dbUserIds.add(u.id);
          mergedUsers.set(u.id, u);
        }

        const missingUsersInDb: AppUserRecord[] = [];
        for (const localU of appUsersList) {
          if (!localU?.id || deletedAppUserIds.has(localU.id)) continue;
          const existing = mergedUsers.get(localU.id);
          if (!existing) {
            mergedUsers.set(localU.id, localU);
            missingUsersInDb.push(localU);
          } else {
            const localTs = Math.max(toEpochMs(localU.lastLoginAt), toEpochMs(localU.createdAt));
            const dbTs = Math.max(toEpochMs(existing.lastLoginAt), toEpochMs(existing.createdAt));
            if (localTs > dbTs) {
              mergedUsers.set(localU.id, localU);
              missingUsersInDb.push(localU);
            }
          }
        }

        if (mergedUsers.size > 0 || dbUsers.length > 0) {
          appUsersList = Array.from(mergedUsers.values()).sort(
            (a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt)
          );
          saveAppUsersDb();
        }

        const mergedPreds = new Map<string, AppPredictionRecord>();
        for (const p of dbPredictions) {
          if (!p?.id || deletedAppUserIds.has(p.userId)) continue;
          mergedPreds.set(p.id, p);
        }

        const missingPredsInDb: AppPredictionRecord[] = [];
        for (const localP of appPredictionsList) {
          if (!localP?.id || deletedAppUserIds.has(localP.userId)) continue;
          const existing = mergedPreds.get(localP.id);
          if (!existing) {
            mergedPreds.set(localP.id, localP);
            missingPredsInDb.push(localP);
          } else {
            const localTs = Math.max(toEpochMs(localP.updatedAt), toEpochMs(localP.createdAt));
            const dbTs = Math.max(toEpochMs(existing.updatedAt), toEpochMs(existing.createdAt));
            if (localTs > dbTs) {
              mergedPreds.set(localP.id, localP);
              missingPredsInDb.push(localP);
            }
          }
        }

        if (mergedPreds.size > 0 || dbPredictions.length > 0) {
          appPredictionsList = Array.from(mergedPreds.values()).sort(
            (a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt)
          );
          savePredictionsDb();
        }

        for (const u of missingUsersInDb) {
          upsertAppUserInDb(u).catch(() => {});
        }
        for (const p of missingPredsInDb) {
          upsertAppPredictionInDb(p).catch(() => {});
        }

        lastAppDbSyncAt = Date.now();
      } catch (err) {
        console.error('Fallback to local appUsers/predictions cache during DB sync:', err);
      } finally {
        activeAppDbSyncPromise = null;
      }
    })();
  }
  return activeAppDbSyncPromise;
}

setInterval(() => {
  const now = Date.now();
  for (const [k, exp] of revokedTokenHashes.entries()) {
    if (now > exp) revokedTokenHashes.delete(k);
  }
  for (const [ip, rec] of authRateLimiter.entries()) {
    if (now > rec.lockedUntil && now - rec.lastAt > 900_000) {
      authRateLimiter.delete(ip);
    }
  }
}, 60_000).unref();

export function toPublicAppUser(user: AppUserRecord): PublicAppUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    avatar: user.avatar,
    provider: user.provider,
    role: user.role,
    status: user.status,
    planName: user.planName,
    favorites: Array.isArray(user.favorites) ? user.favorites : [],
    points: Number(user.points || 0),
    correctPredictions: Number(user.correctPredictions || 0),
    predictionsCount: Number(user.predictionsCount || 0),
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
  };
}

export function normalizeEmail(raw: string | undefined | null): string {
  return String(raw || '').trim().toLowerCase();
}

export function normalizePhone(raw: string | undefined | null): string {
  return String(raw || '').replace(/[^\d+]/g, '').trim();
}

export function hashAppPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyAppPassword(password: string, storedHash: string | undefined): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function signAppUserToken(user: AppUserRecord, ttlDays: number = 30): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload = {
    uid: user.id,
    prov: user.provider,
    iat: nowSec,
    exp: nowSec + ttlDays * 24 * 60 * 60,
    jti: crypto.randomBytes(8).toString('hex'),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('base64url');
  return `spapp_${payloadB64}.${sig}`;
}

export function verifyAppUserToken(rawToken: string | undefined | null): {
  valid: boolean;
  user?: AppUserRecord;
  expMs?: number;
  reason?: string;
} {
  const clean = String(rawToken || '').trim();
  if (!clean.startsWith('spapp_')) {
    return { valid: false, reason: 'Invalid token format' };
  }
  const tokenHash = crypto.createHash('sha256').update(clean).digest('hex');
  if (revokedTokenHashes.has(tokenHash)) {
    return { valid: false, reason: 'Session has been logged out' };
  }

  const body = clean.slice('spapp_'.length);
  const dotIdx = body.indexOf('.');
  if (dotIdx <= 0) return { valid: false, reason: 'Malformed token' };

  const payloadB64 = body.slice(0, dotIdx);
  const sigB64 = body.slice(dotIdx + 1);

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest();

  let providedSig: Buffer;
  try {
    providedSig = Buffer.from(sigB64, 'base64url');
  } catch {
    return { valid: false, reason: 'Invalid signature encoding' };
  }
  if (providedSig.length !== expectedSig.length || !crypto.timingSafeEqual(providedSig, expectedSig)) {
    return { valid: false, reason: 'Invalid token signature' };
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.uid !== 'string' || typeof parsed.exp !== 'number') {
      return { valid: false, reason: 'Invalid token payload' };
    }
    const expMs = parsed.exp * 1000;
    if (Date.now() > expMs) {
      return { valid: false, reason: 'Token expired' };
    }
    const user = appUsersList.find((u) => u.id === parsed.uid);
    if (!user) {
      return { valid: false, reason: 'Account not found' };
    }
    if (user.status === 'suspended') {
      return { valid: false, reason: 'تم إيقاف هذا الحساب مؤقتاً من قِبل الإدارة' };
    }
    return { valid: true, user, expMs };
  } catch {
    return { valid: false, reason: 'Failed to decode token' };
  }
}

export function extractAppTokenFromRequest(req: Request): string {
  const authHeader = String(req.headers.authorization || '').trim();
  if (authHeader.startsWith('Bearer ')) {
    const candidate = authHeader.slice(7).trim();
    if (candidate.startsWith('spapp_')) return candidate;
  }
  const hToken = String(req.headers['x-app-token'] || '').trim();
  if (hToken.startsWith('spapp_')) return hToken;
  const qToken = String(req.query.appToken || '').trim();
  if (qToken.startsWith('spapp_')) return qToken;
  return '';
}

export function verifyAppUserFromRequest(req: Request) {
  const token = extractAppTokenFromRequest(req);
  if (!token) return { valid: false as const, token: '' };
  const verified = verifyAppUserToken(token);
  return { ...verified, token };
}

export function revokeAppUserToken(rawToken: string) {
  const clean = String(rawToken || '').trim();
  if (!clean.startsWith('spapp_')) return;
  const tokenHash = crypto.createHash('sha256').update(clean).digest('hex');
  revokedTokenHashes.set(tokenHash, Date.now() + 31 * 24 * 60 * 60 * 1000);
}

export function checkLoginRateLimit(ip: string): { allowed: boolean; remainingSeconds?: number } {
  const rec = authRateLimiter.get(ip);
  const now = Date.now();
  if (rec && rec.lockedUntil > now) {
    return { allowed: false, remainingSeconds: Math.ceil((rec.lockedUntil - now) / 1000) };
  }
  return { allowed: true };
}

export function recordLoginFailure(ip: string) {
  const now = Date.now();
  let rec = authRateLimiter.get(ip);
  if (!rec) {
    rec = { failedCount: 1, lockedUntil: 0, lastAt: now };
    authRateLimiter.set(ip, rec);
  } else {
    rec.failedCount += 1;
    rec.lastAt = now;
  }
  if (rec.failedCount >= 10) {
    rec.lockedUntil = now + 120_000;
  }
}

export function clearLoginFailures(ip: string) {
  authRateLimiter.delete(ip);
}

export function registerManualAppUser(params: {
  name: string;
  email?: string;
  phone?: string;
  password: string;
  deviceId?: string;
}): { ok: true; user: AppUserRecord; token: string } | { ok: false; status: number; error: string } {
  const cleanName = String(params.name || '').trim();
  const cleanEmail = normalizeEmail(params.email);
  const cleanPhone = normalizePhone(params.phone);
  const password = String(params.password || '');

  if (cleanName.length < 2 || cleanName.length > 80) {
    return { ok: false, status: 400, error: 'يرجى إدخال اسم صحيح (من 2 إلى 80 حرفاً)' };
  }
  if (!cleanEmail && !cleanPhone) {
    return { ok: false, status: 400, error: 'يرجى إدخال البريد الإلكتروني أو رقم الهاتف' };
  }
  if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { ok: false, status: 400, error: 'صيغة البريد الإلكتروني غير صحيحة' };
  }
  if (cleanPhone && cleanPhone.replace(/\D/g, '').length < 7) {
    return { ok: false, status: 400, error: 'يرجى إدخال رقم هاتف صحيح (7 أرقام على الأقل)' };
  }
  if (password.length < 6 || password.length > 128) {
    return { ok: false, status: 400, error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' };
  }

  const duplicate = appUsersList.find(
    (u) =>
      (cleanEmail && u.email && u.email === cleanEmail) ||
      (cleanPhone && u.phone && u.phone.replace(/\D/g, '') === cleanPhone.replace(/\D/g, ''))
  );
  if (duplicate) {
    return { ok: false, status: 409, error: 'يوجد حساب مسجل بالفعل بهذا البريد الإلكتروني أو رقم الهاتف' };
  }

  const nowIso = new Date().toISOString();
  const deviceId = String(params.deviceId || '').trim().slice(0, 120);
  const newUser: AppUserRecord = {
    id: `usr_${crypto.randomBytes(8).toString('hex')}`,
    name: cleanName,
    email: cleanEmail,
    phone: cleanPhone,
    avatar: '',
    provider: 'manual',
    passwordHash: hashAppPassword(password),
    role: 'user',
    status: 'active',
    planName: 'الباقة المجانية',
    favorites: [],
    devices: deviceId ? [deviceId] : [],
    createdAt: nowIso,
    lastLoginAt: nowIso,
  };

  appUsersList.unshift(newUser);
  saveAppUsersDb();
  upsertAppUserInDb(newUser).catch(() => {});

  const token = signAppUserToken(newUser);
  return { ok: true, user: newUser, token };
}

export function loginManualAppUser(params: {
  identifier: string;
  password: string;
  deviceId?: string;
}): { ok: true; user: AppUserRecord; token: string; isNewDevice: boolean } | { ok: false; status: number; error: string } {
  const rawIdentifier = String(params.identifier || '').trim();
  const password = String(params.password || '');
  if (!rawIdentifier || !password) {
    return { ok: false, status: 400, error: 'يرجى إدخال البريد/الهاتف وكلمة المرور' };
  }

  const normEmail = normalizeEmail(rawIdentifier);
  const normDigits = rawIdentifier.replace(/\D/g, '');

  const user = appUsersList.find((u) => {
    if (u.email && u.email === normEmail) return true;
    if (normDigits.length >= 7 && u.phone && u.phone.replace(/\D/g, '') === normDigits) return true;
    if (
      normDigits.length >= 9 &&
      u.phone &&
      u.phone.replace(/\D/g, '').length >= 9 &&
      u.phone.replace(/\D/g, '').slice(-9) === normDigits.slice(-9)
    ) {
      return true;
    }
    return false;
  });

  if (!user) {
    return { ok: false, status: 401, error: 'بيانات الدخول غير صحيحة' };
  }

  if (user.provider === 'google' && !user.passwordHash) {
    return {
      ok: false,
      status: 400,
      error: 'هذا الحساب مسجل عبر Google. يرجى تسجيل الدخول بزر Google.',
    };
  }

  if (!verifyAppPassword(password, user.passwordHash)) {
    return { ok: false, status: 401, error: 'بيانات الدخول غير صحيحة' };
  }

  if (user.status === 'suspended') {
    return { ok: false, status: 403, error: 'تم إيقاف هذا الحساب مؤقتاً من قِبل الإدارة' };
  }

  user.lastLoginAt = new Date().toISOString();
  const deviceId = String(params.deviceId || '').trim().slice(0, 120);
  const hadDevicesBefore = Array.isArray(user.devices) && user.devices.length > 0;
  const isNewDevice = Boolean(deviceId && hadDevicesBefore && !user.devices.includes(deviceId));
  if (deviceId && !user.devices.includes(deviceId)) {
    user.devices = [deviceId, ...user.devices].slice(0, 10);
  }
  saveAppUsersDb();
  upsertAppUserInDb(user).catch(() => {});

  const token = signAppUserToken(user);
  return { ok: true, user, token, isNewDevice };
}

export async function loginOrRegisterGoogleAppUser(params: {
  idToken?: string;
  accessToken?: string;
  deviceId?: string;
}): Promise<{ ok: true; user: AppUserRecord; token: string; isNewUser: boolean } | { ok: false; status: number; error: string }> {
  const idToken = String(params.idToken || '').trim();
  const accessToken = String(params.accessToken || '').trim();

  if (!idToken && !accessToken) {
    return { ok: false, status: 400, error: 'يرجى إرسال idToken أو accessToken من حساب Google' };
  }

  let googleSub = '';
  let email = '';
  let emailVerified = false;
  let name = '';
  let avatar = '';
  let aud = '';

  try {
    if (idToken) {
      const resp = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
      );
      if (!resp.ok) {
        return { ok: false, status: 401, error: 'توكن Google غير صالح أو منتهي الصلاحية' };
      }
      const info: any = await resp.json();
      googleSub = String(info.sub || '').trim();
      email = normalizeEmail(info.email);
      emailVerified = info.email_verified === true || info.email_verified === 'true';
      name = String(info.name || info.given_name || '').trim();
      avatar = String(info.picture || '').trim();
      aud = String(info.aud || '').trim();
    } else {
      const resp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!resp.ok) {
        return { ok: false, status: 401, error: 'توكن وصول Google غير صالح أو منتهي الصلاحية' };
      }
      const info: any = await resp.json();
      googleSub = String(info.sub || '').trim();
      email = normalizeEmail(info.email);
      emailVerified = info.email_verified === true || info.email_verified === 'true';
      name = String(info.name || info.given_name || '').trim();
      avatar = String(info.picture || '').trim();
    }
  } catch {
    return { ok: false, status: 502, error: 'تعذر التحقق من حساب Google حالياً' };
  }

  if (!googleSub || !email || !emailVerified) {
    return { ok: false, status: 401, error: 'حساب Google غير موثق أو يفتقد البريد الإلكتروني' };
  }

  const configuredClientIds = String(process.env.GOOGLE_CLIENT_ID || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (idToken && configuredClientIds.length > 0 && aud && !configuredClientIds.includes(aud)) {
    return { ok: false, status: 401, error: 'Google Client ID غير مطابق لإعدادات السيرفر' };
  }

  const nowIso = new Date().toISOString();
  const deviceId = String(params.deviceId || '').trim().slice(0, 120);

  let user = appUsersList.find((u) => u.googleSub === googleSub || (u.email && u.email === email));
  let isNewUser = false;

  if (user) {
    if (user.status === 'suspended') {
      return { ok: false, status: 403, error: 'تم إيقاف هذا الحساب مؤقتاً من قِبل الإدارة' };
    }
    user.googleSub = googleSub;
    if (!user.name && name) user.name = name;
    if (avatar) user.avatar = avatar;
    user.lastLoginAt = nowIso;
    if (deviceId && !user.devices.includes(deviceId)) {
      user.devices = [deviceId, ...user.devices].slice(0, 10);
    }
  } else {
    isNewUser = true;
    user = {
      id: `usr_${crypto.randomBytes(8).toString('hex')}`,
      name: name || email.split('@')[0] || 'مستخدم Google',
      email,
      phone: '',
      avatar,
      provider: 'google',
      googleSub,
      role: 'user',
      status: 'active',
      planName: 'الباقة المجانية',
      favorites: [],
      devices: deviceId ? [deviceId] : [],
      createdAt: nowIso,
      lastLoginAt: nowIso,
    };
    appUsersList.unshift(user);
  }

  saveAppUsersDb();
  upsertAppUserInDb(user).catch(() => {});
  const token = signAppUserToken(user);
  return { ok: true, user, token, isNewUser };
}

export function updateAppUserFavorites(userId: string, favorites: string[]): PublicAppUser | null {
  const user = appUsersList.find((u) => u.id === userId);
  if (!user) return null;
  const cleaned = Array.from(
    new Set(
      favorites
        .map((f) => String(f || '').trim())
        .filter((f) => f.length > 0 && f.length <= 120)
    )
  ).slice(0, 200);
  user.favorites = cleaned;
  saveAppUsersDb();
  upsertAppUserInDb(user).catch(() => {});
  return toPublicAppUser(user);
}

export function listAllAppUsers(): PublicAppUser[] {
  return appUsersList.map(toPublicAppUser);
}

export function updateAppUserAdmin(
  userId: string,
  updates: { status?: 'active' | 'suspended'; planName?: string }
): PublicAppUser | null {
  const user = appUsersList.find((u) => u.id === userId);
  if (!user) return null;
  if (updates.status === 'active' || updates.status === 'suspended') {
    user.status = updates.status;
  }
  if (typeof updates.planName === 'string' && updates.planName.trim()) {
    user.planName = updates.planName.trim().slice(0, 80);
  }
  saveAppUsersDb();
  upsertAppUserInDb(user).catch(() => {});
  return toPublicAppUser(user);
}

export function findAppUserById(userId: string): AppUserRecord | undefined {
  return appUsersList.find((u) => u.id === userId);
}

export function resetAppUserPasswordByPhone(
  rawPhone: string,
  newPassword: string
): { ok: true; user: PublicAppUser } | { ok: false; status: number; error: string } {
  const normDigits = String(rawPhone || '').replace(/\D/g, '');
  if (normDigits.length < 7) {
    return { ok: false, status: 400, error: 'رقم الهاتف غير صالح' };
  }
  const cleanPassword = String(newPassword || '');
  if (cleanPassword.length < 6 || cleanPassword.length > 128) {
    return { ok: false, status: 400, error: 'كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل' };
  }

  const user = appUsersList.find((u) => {
    const uDigits = String(u.phone || '').replace(/\D/g, '');
    if (!uDigits) return false;
    if (uDigits === normDigits) return true;
    if (uDigits.length >= 9 && normDigits.length >= 9 && uDigits.slice(-9) === normDigits.slice(-9)) {
      return true;
    }
    return false;
  });

  if (!user) {
    return { ok: false, status: 404, error: 'لا يوجد حساب مسجل بهذا الرقم' };
  }

  user.passwordHash = hashAppPassword(cleanPassword);
  user.lastLoginAt = new Date().toISOString();
  saveAppUsersDb();
  upsertAppUserInDb(user).catch(() => {});
  return { ok: true, user: toPublicAppUser(user) };
}

export function deleteAppUserById(userId: string): boolean {
  const before = appUsersList.length;
  appUsersList = appUsersList.filter((u) => u.id !== userId);
  deletedAppUserIds.add(userId);
  deleteAppUserFromDb(userId).catch(() => {});
  if (appUsersList.length !== before) {
    saveAppUsersDb();
    return true;
  }
  return false;
}

export function saveUserPushToken(
  userId: string,
  pushToken: string,
  platform: string = 'android'
): boolean {
  const cleanToken = String(pushToken || '').trim();
  if (!cleanToken || cleanToken.length < 10 || cleanToken.length > 512) return false;
  const user = appUsersList.find((u) => u.id === userId);
  if (!user) return false;
  const list = Array.isArray(user.pushTokens) ? user.pushTokens : [];
  const filtered = list.filter((p) => p.token !== cleanToken);
  filtered.unshift({
    token: cleanToken,
    platform: String(platform || 'android').trim().slice(0, 32),
    updatedAt: new Date().toISOString(),
  });
  user.pushTokens = filtered.slice(0, 8);
  saveAppUsersDb();
  upsertAppUserInDb(user).catch(() => {});
  return true;
}

function recalculateUserPredictionStats(userId: string) {
  const user = appUsersList.find((u) => u.id === userId);
  if (!user) return;
  const userPreds = appPredictionsList.filter((p) => p.userId === userId);
  user.predictionsCount = userPreds.length;
  user.correctPredictions = userPreds.filter((p) => p.status === 'exact' || p.status === 'outcome').length;
  user.points = userPreds.reduce((sum, p) => sum + Number(p.pointsAwarded || 0), 0);
}

export function upsertUserPrediction(
  userId: string,
  params: {
    matchId?: string;
    gameId?: number;
    homeTeam?: string;
    awayTeam?: string;
    homeLogo?: string;
    awayLogo?: string;
    tournament?: string;
    matchStartTime?: string;
    predictedHomeScore: number;
    predictedAwayScore: number;
  }
): { ok: true; prediction: AppPredictionRecord } | { ok: false; status: number; error: string } {
  const user = appUsersList.find((u) => u.id === userId);
  if (!user) return { ok: false, status: 401, error: 'الحساب غير موجود' };

  const gameId = Number(params.gameId || 0);
  const matchId = String(params.matchId || (gameId ? `g365_${gameId}` : '')).trim();
  if (!gameId && !matchId) {
    return { ok: false, status: 400, error: 'يرجى تحديد معرف المباراة (gameId أو matchId)' };
  }

  const hScore = Number(params.predictedHomeScore);
  const aScore = Number(params.predictedAwayScore);
  if (!Number.isInteger(hScore) || !Number.isInteger(aScore) || hScore < 0 || hScore > 25 || aScore < 0 || aScore > 25) {
    return { ok: false, status: 400, error: 'يرجى إدخال نتيجة صحيحة بين 0 و 25' };
  }

  const startStr = String(params.matchStartTime || '').trim();
  if (startStr) {
    const startMs = new Date(startStr).getTime();
    if (!Number.isNaN(startMs) && Date.now() >= startMs) {
      return { ok: false, status: 400, error: 'انتهى وقت التوقع لأن المباراة قد بدأت بالفعل' };
    }
  }

  const outcome: 'home' | 'draw' | 'away' =
    hScore > aScore ? 'home' : hScore < aScore ? 'away' : 'draw';
  const nowIso = new Date().toISOString();

  const existing = appPredictionsList.find(
    (p) => p.userId === userId && ((gameId && p.gameId === gameId) || (matchId && p.matchId === matchId))
  );

  if (existing) {
    if (existing.status !== 'pending') {
      return { ok: false, status: 400, error: 'لا يمكن تعديل توقع لمباراة منتهية بالفعل' };
    }
    existing.predictedHomeScore = hScore;
    existing.predictedAwayScore = aScore;
    existing.predictedOutcome = outcome;
    if (params.homeTeam) existing.homeTeam = String(params.homeTeam).slice(0, 80);
    if (params.awayTeam) existing.awayTeam = String(params.awayTeam).slice(0, 80);
    if (params.homeLogo) existing.homeLogo = String(params.homeLogo).slice(0, 300);
    if (params.awayLogo) existing.awayLogo = String(params.awayLogo).slice(0, 300);
    if (params.tournament) existing.tournament = String(params.tournament).slice(0, 100);
    if (startStr) existing.matchStartTime = startStr;
    existing.updatedAt = nowIso;
    savePredictionsDb();
    upsertAppPredictionInDb(existing).catch(() => {});
    return { ok: true, prediction: existing };
  }

  const newPred: AppPredictionRecord = {
    id: `pred_${crypto.randomBytes(8).toString('hex')}`,
    userId,
    matchId,
    gameId,
    homeTeam: String(params.homeTeam || 'الفريق الأول').slice(0, 80),
    awayTeam: String(params.awayTeam || 'الفريق الثاني').slice(0, 80),
    homeLogo: String(params.homeLogo || '').slice(0, 300),
    awayLogo: String(params.awayLogo || '').slice(0, 300),
    tournament: String(params.tournament || 'مباريات اليوم').slice(0, 100),
    matchStartTime: startStr,
    predictedHomeScore: hScore,
    predictedAwayScore: aScore,
    predictedOutcome: outcome,
    status: 'pending',
    pointsAwarded: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  appPredictionsList.unshift(newPred);
  recalculateUserPredictionStats(userId);
  savePredictionsDb();
  saveAppUsersDb();
  upsertAppPredictionInDb(newPred).catch(() => {});
  upsertAppUserInDb(user).catch(() => {});
  return { ok: true, prediction: newPred };
}

export function settlePredictionsWithGames(games: any[]): number {
  if (!Array.isArray(games) || games.length === 0) return 0;
  const pendingPreds = appPredictionsList.filter((p) => p.status === 'pending');
  if (pendingPreds.length === 0) return 0;

  const gameById = new Map<number, any>();
  for (const g of games) {
    const gid = Number(g?.id || g?.gameId || g?.game365Id || 0);
    if (gid) gameById.set(gid, g);
  }

  let settledCount = 0;
  const affectedUsers = new Set<string>();
  const nowIso = new Date().toISOString();

  for (const pred of pendingPreds) {
    const g = pred.gameId ? gameById.get(pred.gameId) : undefined;
    if (!g) continue;
    const isFinished = Number(g.statusGroup) === 4 || Boolean(g.isFinished365);
    if (!isFinished) continue;

    const rawHome = g.homeCompetitor?.score ?? g.score365Home ?? g.firstTeamScore;
    const rawAway = g.awayCompetitor?.score ?? g.score365Away ?? g.secondTeamScore;
    const actualHome = Number(rawHome);
    const actualAway = Number(rawAway);
    if (Number.isNaN(actualHome) || Number.isNaN(actualAway) || actualHome < 0 || actualAway < 0) {
      continue;
    }

    const actualOutcome: 'home' | 'draw' | 'away' =
      actualHome > actualAway ? 'home' : actualHome < actualAway ? 'away' : 'draw';

    if (pred.predictedHomeScore === actualHome && pred.predictedAwayScore === actualAway) {
      pred.status = 'exact';
      pred.pointsAwarded = 10;
    } else if (pred.predictedOutcome === actualOutcome) {
      pred.status = 'outcome';
      pred.pointsAwarded = 3;
    } else {
      pred.status = 'wrong';
      pred.pointsAwarded = 0;
    }
    pred.actualHomeScore = actualHome;
    pred.actualAwayScore = actualAway;
    pred.settledAt = nowIso;
    pred.updatedAt = nowIso;
    settledCount++;
    affectedUsers.add(pred.userId);
  }

  if (settledCount > 0) {
    for (const uid of affectedUsers) {
      recalculateUserPredictionStats(uid);
      const u = appUsersList.find((item) => item.id === uid);
      if (u) upsertAppUserInDb(u).catch(() => {});
    }
    for (const p of pendingPreds) {
      if (p.status !== 'pending') {
        upsertAppPredictionInDb(p).catch(() => {});
      }
    }
    savePredictionsDb();
    saveAppUsersDb();
  }
  return settledCount;
}

export function getUserPredictions(userId: string) {
  const preds = appPredictionsList.filter((p) => p.userId === userId);
  const user = appUsersList.find((u) => u.id === userId);
  return {
    predictions: preds,
    totalPoints: Number(user?.points || 0),
    correctPredictions: Number(user?.correctPredictions || 0),
    predictionsCount: Number(user?.predictionsCount || preds.length),
  };
}

export function getPredictionsLeaderboard(limit: number = 30, currentUserId?: string) {
  const sorted = [...appUsersList]
    .filter((u) => u.status === 'active')
    .sort((a, b) => {
      const ptsDiff = Number(b.points || 0) - Number(a.points || 0);
      if (ptsDiff !== 0) return ptsDiff;
      const corrDiff = Number(b.correctPredictions || 0) - Number(a.correctPredictions || 0);
      if (corrDiff !== 0) return corrDiff;
      return Number(b.predictionsCount || 0) - Number(a.predictionsCount || 0);
    });

  const top = sorted.slice(0, limit).map((u, idx) => ({
    rank: idx + 1,
    userId: u.id,
    name: u.name,
    avatar: u.avatar,
    points: Number(u.points || 0),
    correctPredictions: Number(u.correctPredictions || 0),
    predictionsCount: Number(u.predictionsCount || 0),
  }));

  const myIndex = currentUserId ? sorted.findIndex((u) => u.id === currentUserId) : -1;
  const myRank = myIndex !== -1 ? myIndex + 1 : null;

  return { leaderboard: top, myRank };
}

