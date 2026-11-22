import crypto from 'crypto';
import { Request } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';

export interface AdminSession {
  token: string;
  createdAt: number;
  expiresAt: number;
  ip: string;
  userAgent: string;
}

export interface LoginAttemptInfo {
  failedCount: number;
  lockedUntil: number;
  lastAttemptAt: number;
}

export interface SecurityAuditLog {
  id: string;
  timestamp: string;
  event: 'LOGIN_SUCCESS' | 'LOGIN_FAILED' | 'LOCKOUT_TRIGGERED' | 'SESSION_LOGOUT' | 'PASSWORD_CHANGED' | 'UNAUTHORIZED_ACCESS';
  ip: string;
  details: string;
}

export const activeAdminSessions = new Map<string, AdminSession>();
export const loginAttemptsByIp = new Map<string, LoginAttemptInfo>();
export const securityAuditLogs: SecurityAuditLog[] = [
  {
    id: 'sec_boot',
    timestamp: new Date().toISOString(),
    event: 'LOGIN_SUCCESS',
    ip: '127.0.0.1',
    details: 'تم تشغيل جدار الحماية ونظام حماية السيرفر ضد التخمين بنجاح (Shield Active)',
  },
];

export function getClientIp(req: Request): string {
  const forwarded = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim();
  return forwarded || req.socket.remoteAddress || '127.0.0.1';
}

export function recordSecurityAudit(event: SecurityAuditLog['event'], ip: string, details: string) {
  const maskedIp = ip.length > 7 && ip.includes('.') ? ip.replace(/\.\d+$/, '.***') : ip;
  securityAuditLogs.unshift({
    id: `sec_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    timestamp: new Date().toISOString(),
    event,
    ip: maskedIp,
    details,
  });
  if (securityAuditLogs.length > 40) {
    securityAuditLogs.pop();
  }
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const hashA = crypto.createHash('sha256').update(String(a).trim()).digest();
  const hashB = crypto.createHash('sha256').update(String(b).trim()).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

setInterval(() => {
  const now = Date.now();
  for (const [token, sess] of activeAdminSessions.entries()) {
    if (now > sess.expiresAt) {
      activeAdminSessions.delete(token);
    }
  }
  for (const [ip, attempt] of loginAttemptsByIp.entries()) {
    if (now > attempt.lockedUntil && now - attempt.lastAttemptAt > 600_000) {
      loginAttemptsByIp.delete(ip);
    }
  }
}, 60_000).unref();

export async function verifyAdminAccess(req: Request): Promise<{ authorized: boolean; reason?: string; user?: any }> {
  const authHeader = req.headers.authorization;
  const rawToken = (
    authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : (req.headers['x-server-token'] as string)
  )?.trim();

  if (rawToken) {
    const session = activeAdminSessions.get(rawToken);
    if (session) {
      if (Date.now() <= session.expiresAt) {
        return { authorized: true, user: { role: 'admin', type: 'session' } };
      }
      activeAdminSessions.delete(rawToken);
    }

    try {
      const decoded = await adminAuth.verifyIdToken(rawToken);
      if (decoded && decoded.uid) {
        return { authorized: true, user: decoded };
      }
    } catch {}
  }

  return { authorized: false, reason: 'جلسة السيرفر غير مصرح بها أو منتهية. يرجى تسجيل الدخول أولاً.' };
}

// ============================================================================
// AES-256-GCM STREAM PROXY ENCRYPTION & ANTI-SCRAPER FIREWALL SHIELD
// ============================================================================
const STREAM_CIPHER_KEY = crypto
  .createHash('sha256')
  .update(process.env.STREAM_SECRET_KEY || 'streampulse_aes256_gcm_iron_dome_key_v2_2026')
  .digest();

export interface EncryptedStreamPayload {
  u: string; // upstream URL
  h?: Record<string, string>; // custom headers
  w?: Record<string, string>; // swap rules
}

export function encryptStreamProxyUrl(options: {
  url: string;
  headers?: Record<string, string>;
  swap?: Record<string, string>;
  code?: string;
  onlyLowest?: boolean;
  download?: boolean;
  isVod?: boolean;
  filename?: string;
}): string {
  const cleanUrl = String(options.url || '').trim();
  if (!cleanUrl) return '';
  if (cleanUrl.startsWith('/api/stream-proxy?')) {
    return cleanUrl;
  }

  const payloadObj: EncryptedStreamPayload = {
    u: cleanUrl,
  };
  if (options.headers && Object.keys(options.headers).length > 0) {
    payloadObj.h = options.headers;
  }
  if (options.swap && Object.keys(options.swap).length > 0) {
    payloadObj.w = options.swap;
  }

  const plaintext = Buffer.from(JSON.stringify(payloadObj), 'utf8');
  // Deterministic 12-byte IV derived from HMAC of plaintext so identical segments remain cache-friendly while 100% opaque
  const iv = crypto.createHmac('sha256', STREAM_CIPHER_KEY).update(plaintext).digest().subarray(0, 12);
  const cipher = crypto.createCipheriv('aes-256-gcm', STREAM_CIPHER_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const packed = Buffer.concat([iv, authTag, encrypted]).toString('base64url');

  const lower = cleanUrl.toLowerCase();
  const extHint =
    lower.includes('.mp4') || lower.includes('.mkv')
      ? 'video.mp4'
      : lower.includes('.ts')
      ? 'seg.ts'
      : 'live.m3u8';

  const qs = new URLSearchParams();
  qs.set('s', packed);
  if (options.onlyLowest) qs.set('onlyLowest', '1');
  if (options.download) qs.set('download', '1');
  if (options.isVod) qs.set('isVod', '1');
  if (options.filename) qs.set('filename', options.filename);
  if (options.code) qs.set('code', options.code);
  qs.set('ext', extHint);

  return `/api/stream-proxy?${qs.toString()}`;
}

export function decryptStreamProxyToken(token: string): {
  url: string;
  headers: Record<string, string>;
  swap: Record<string, string>;
} | null {
  try {
    const raw = Buffer.from(String(token || '').trim(), 'base64url');
    if (raw.length < 29) return null; // 12-byte IV + 16-byte AuthTag + >=1 byte ciphertext
    const iv = raw.subarray(0, 12);
    const authTag = raw.subarray(12, 28);
    const ciphertext = raw.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', STREAM_CIPHER_KEY, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    const parsed = JSON.parse(decrypted) as EncryptedStreamPayload;
    if (!parsed || typeof parsed.u !== 'string' || !parsed.u.startsWith('http')) {
      return null;
    }
    return {
      url: parsed.u,
      headers: parsed.h && typeof parsed.h === 'object' ? parsed.h : {},
      swap: parsed.w && typeof parsed.w === 'object' ? parsed.w : {},
    };
  } catch {
    return null;
  }
}

export function isSafeUpstreamUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '[::1]' ||
      host.startsWith('127.') ||
      host.startsWith('169.254.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.endsWith('.internal') ||
      host.endsWith('.local')
    ) {
      return false;
    }
    const parts = host.split('.').map((p) => Number(p));
    if (parts.length === 4 && parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

const ipApiRateWindow = new Map<string, { count: number; resetAt: number }>();

const BLOCKED_SCRAPER_UA_REGEX =
  /\b(sqlmap|nikto|nmap|masscan|nuclei|gobuster|dirbuster|wfuzz|ffuf|zgrab|scrapy|httrack|python-requests|python-urllib|libwww-perl|go-http-client|java\/1\.|wget\/)\b/i;

export function checkAndEnforceApiShield(req: Request): { allowed: boolean; status?: number; error?: string } {
  const ua = String(req.headers['user-agent'] || '').trim();
  const pathStr = req.path || req.url || '';

  // Allow internal health checks
  if (pathStr === '/api/health' || pathStr === '/api.json') {
    return { allowed: true };
  }

  // Block automated offensive scanners and bulk scrapers
  if (ua && BLOCKED_SCRAPER_UA_REGEX.test(ua)) {
    const ip = getClientIp(req);
    recordSecurityAudit('UNAUTHORIZED_ACCESS', ip, `حظر أداة سحب/فحص آلية (${ua.slice(0, 45)}) على ${pathStr}`);
    return { allowed: false, status: 403, error: 'تم حظر الطلب بواسطة جدار الحماية (Anti-Scraper Shield)' };
  }

  // Apply rate limiting on resolution & catalog APIs (excluding high-frequency video segments in /api/stream-proxy)
  if (
    pathStr.startsWith('/api/resolve-channel') ||
    pathStr.startsWith('/api/vod/resolve') ||
    pathStr.startsWith('/api/admin/') ||
    pathStr.startsWith('/api/subscriptions/verify') ||
    pathStr.startsWith('/api/network-portal/')
  ) {
    const ip = getClientIp(req);
    const now = Date.now();
    const bucketKey = `${ip}::${pathStr.startsWith('/api/admin/') ? 'admin' : 'api'}`;
    let entry = ipApiRateWindow.get(bucketKey);
    if (!entry || now > entry.resetAt) {
      entry = { count: 1, resetAt: now + 60_000 };
      ipApiRateWindow.set(bucketKey, entry);
    } else {
      entry.count++;
    }

    if (ipApiRateWindow.size > 2000) {
      for (const [k, v] of ipApiRateWindow.entries()) {
        if (now > v.resetAt) ipApiRateWindow.delete(k);
      }
    }

    if (entry.count > 180) {
      recordSecurityAudit('LOCKOUT_TRIGGERED', ip, `تجاوز الحد المسموح للطلبات (${entry.count}/دقيقة) على ${pathStr}`);
      return {
        allowed: false,
        status: 429,
        error: 'تم تجاوز الحد المسموح للطلبات في الدقيقة. يرجى الانتظار قليلاً.',
      };
    }
  }

  return { allowed: true };
}

