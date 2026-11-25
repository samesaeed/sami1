import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Request } from 'express';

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
  createdAt: string;
  lastLoginAt: string;
}

const APP_USERS_FILE = path.join(process.cwd(), 'app-users.json');
const APP_USERS_BACKUP_FILE = path.join(process.cwd(), 'app-users.backup.json');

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

  const token = signAppUserToken(newUser);
  return { ok: true, user: newUser, token };
}

export function loginManualAppUser(params: {
  identifier: string;
  password: string;
  deviceId?: string;
}): { ok: true; user: AppUserRecord; token: string } | { ok: false; status: number; error: string } {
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
  if (deviceId && !user.devices.includes(deviceId)) {
    user.devices = [deviceId, ...user.devices].slice(0, 10);
  }
  saveAppUsersDb();

  const token = signAppUserToken(user);
  return { ok: true, user, token };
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
  return toPublicAppUser(user);
}

export function deleteAppUserById(userId: string): boolean {
  const before = appUsersList.length;
  appUsersList = appUsersList.filter((u) => u.id !== userId);
  if (appUsersList.length !== before) {
    saveAppUsersDb();
    return true;
  }
  return false;
}
