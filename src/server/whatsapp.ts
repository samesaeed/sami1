import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface WhatsAppGatewayConfig {
  enabled: boolean;
  gatewayUrl: string;
  apiKey: string;
  defaultCountryCode: string;
  updatedAt?: string;
}

const WA_CONFIG_PATH = path.resolve(process.cwd(), 'whatsapp-gateway-config.json');

function isSafeGatewayUrl(rawUrl: string): string {
  const clean = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!clean) return '';
  try {
    const u = new URL(clean);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
    const host = u.hostname.toLowerCase();
    // Block cloud metadata & private LAN ranges to prevent SSRF
    if (
      host === '169.254.169.254' ||
      host.startsWith('169.254.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host === '0.0.0.0' ||
      host === '::1'
    ) {
      return '';
    }
    return `${u.protocol}//${u.host}${u.pathname === '/' ? '' : u.pathname}`.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

let cachedFileConfig: WhatsAppGatewayConfig | null = null;

function loadFileConfig(): WhatsAppGatewayConfig {
  if (cachedFileConfig) return cachedFileConfig;
  try {
    if (fs.existsSync(WA_CONFIG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(WA_CONFIG_PATH, 'utf8'));
      cachedFileConfig = {
        enabled: parsed?.enabled !== false,
        gatewayUrl: isSafeGatewayUrl(parsed?.gatewayUrl || ''),
        apiKey: String(parsed?.apiKey || '').trim(),
        defaultCountryCode: String(parsed?.defaultCountryCode || '967').replace(/\D/g, '') || '967',
        updatedAt: parsed?.updatedAt,
      };
      return cachedFileConfig;
    }
  } catch {}
  cachedFileConfig = {
    enabled: true,
    gatewayUrl: '',
    apiKey: '',
    defaultCountryCode: '967',
  };
  return cachedFileConfig;
}

export function getWhatsAppGatewayConfig(): WhatsAppGatewayConfig {
  const fileCfg = loadFileConfig();
  const envUrl = isSafeGatewayUrl(process.env.WA_GATEWAY_URL || '');
  const envKey = String(process.env.WA_GATEWAY_API_KEY || '').trim();
  const envCountry = String(process.env.WA_DEFAULT_COUNTRY_CODE || '').replace(/\D/g, '');

  const gatewayUrl = envUrl || fileCfg.gatewayUrl;
  const apiKey = envKey || fileCfg.apiKey;
  return {
    enabled: Boolean(gatewayUrl && apiKey && fileCfg.enabled),
    gatewayUrl,
    apiKey,
    defaultCountryCode: envCountry || fileCfg.defaultCountryCode || '967',
    updatedAt: fileCfg.updatedAt,
  };
}

export function saveWhatsAppGatewayConfig(patch: {
  enabled?: boolean;
  gatewayUrl?: string;
  apiKey?: string;
  defaultCountryCode?: string;
}): WhatsAppGatewayConfig {
  const current = loadFileConfig();
  const nextGatewayUrl =
    patch.gatewayUrl !== undefined
      ? isSafeGatewayUrl(patch.gatewayUrl)
      : current.gatewayUrl;
  if (patch.gatewayUrl !== undefined && patch.gatewayUrl.trim() && !nextGatewayUrl) {
    throw new Error('رابط بوابة الواتساب غير صالح (يجب أن يبدأ بـ https://)');
  }

  const next: WhatsAppGatewayConfig = {
    enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : current.enabled,
    gatewayUrl: nextGatewayUrl,
    apiKey:
      patch.apiKey !== undefined && String(patch.apiKey).trim()
        ? String(patch.apiKey).trim()
        : current.apiKey,
    defaultCountryCode:
      patch.defaultCountryCode !== undefined
        ? String(patch.defaultCountryCode).replace(/\D/g, '') || '967'
        : current.defaultCountryCode,
    updatedAt: new Date().toISOString(),
  };

  cachedFileConfig = next;
  const tmpPath = `${WA_CONFIG_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), 'utf8');
  fs.renameSync(tmpPath, WA_CONFIG_PATH);
  return getWhatsAppGatewayConfig();
}

export function normalizeWhatsAppPhone(rawPhone: string, countryCode?: string): string {
  const cc = (countryCode || getWhatsAppGatewayConfig().defaultCountryCode || '967').replace(/\D/g, '');
  let digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0') && cc) {
    digits = cc + digits.slice(1);
  }
  if (digits.length === 9 && digits.startsWith('7') && cc === '967') {
    digits = `967${digits}`;
  }
  if (digits.length < 8 || digits.length > 15) return '';
  return digits;
}

export async function getWhatsAppGatewayStatus() {
  const cfg = getWhatsAppGatewayConfig();
  if (!cfg.gatewayUrl || !cfg.apiKey) {
    return {
      configured: false,
      enabled: false,
      connected: false,
      status: 'unconfigured',
      gatewayUrl: cfg.gatewayUrl,
      hasApiKey: Boolean(cfg.apiKey),
      defaultCountryCode: cfg.defaultCountryCode,
    };
  }

  try {
    const res = await fetch(`${cfg.gatewayUrl}/status`, {
      headers: { 'X-API-Key': cfg.apiKey },
      signal: AbortSignal.timeout(4500),
    });
    const data: any = await res.json().catch(() => ({}));
    return {
      configured: true,
      enabled: cfg.enabled,
      gatewayUrl: cfg.gatewayUrl,
      hasApiKey: true,
      defaultCountryCode: cfg.defaultCountryCode,
      connected: Boolean(res.ok && data?.connected),
      status: String(data?.status || (res.ok ? 'unknown' : `http_${res.status}`)),
      phone: String(data?.phone || ''),
      messagesSent: Number(data?.messagesSent || 0),
      uptimeSeconds: Number(data?.uptimeSeconds || 0),
      lastError: data?.lastError || (!res.ok ? data?.error || `HTTP ${res.status}` : null),
    };
  } catch (err: any) {
    return {
      configured: true,
      enabled: cfg.enabled,
      gatewayUrl: cfg.gatewayUrl,
      hasApiKey: true,
      defaultCountryCode: cfg.defaultCountryCode,
      connected: false,
      status: 'unreachable',
      lastError: err?.message || 'تعذر الوصول لبوابة الواتساب',
    };
  }
}

export async function sendWhatsAppMessage(params: {
  to: string;
  message: string;
}): Promise<{ ok: true; to: string; messageId: string | null; warning?: string } | { ok: false; error: string }> {
  const cfg = getWhatsAppGatewayConfig();
  if (!cfg.enabled || !cfg.gatewayUrl || !cfg.apiKey) {
    return { ok: false, error: 'بوابة الواتساب غير مفعلة على السيرفر بعد' };
  }

  const cleanPhone = normalizeWhatsAppPhone(params.to, cfg.defaultCountryCode);
  const cleanMessage = String(params.message || '').trim();
  if (!cleanPhone) {
    return { ok: false, error: 'رقم الواتساب غير صالح' };
  }
  if (!cleanMessage || cleanMessage.length > 2000) {
    return { ok: false, error: 'نص الرسالة غير صالح' };
  }

  try {
    const res = await fetch(`${cfg.gatewayUrl}/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': cfg.apiKey,
      },
      body: JSON.stringify({ to: cleanPhone, message: cleanMessage }),
      signal: AbortSignal.timeout(12000),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error || `فشل الإرسال (HTTP ${res.status})` };
    }
    return {
      ok: true,
      to: cleanPhone,
      messageId: data?.messageId || null,
      warning: typeof data?.warning === 'string' ? data.warning : undefined,
    };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'تعذر الاتصال ببوابة الواتساب' };
  }
}

interface OtpEntry {
  codeHash: string;
  salt: string;
  expiresAt: number;
  failedAttempts: number;
  verified: boolean;
}

const otpStore = new Map<string, OtpEntry>();
const otpSendHistory = new Map<string, number[]>();

function hashOtp(code: string, salt: string): string {
  return crypto.createHash('sha256').update(`${salt}:${code}`).digest('hex');
}

export async function requestWhatsAppOtp(
  rawPhone: string,
  appName = 'تطبيق الرياضة'
): Promise<{ ok: true; phone: string; expiresInSeconds: number } | { ok: false; status: number; error: string }> {
  const phone = normalizeWhatsAppPhone(rawPhone);
  if (!phone) {
    return { ok: false, status: 400, error: 'رقم الهاتف غير صالح' };
  }

  const now = Date.now();
  const recent = (otpSendHistory.get(phone) || []).filter((ts) => now - ts < 10 * 60_000);
  if (recent.length >= 3) {
    return {
      ok: false,
      status: 429,
      error: 'تم إرسال عدة رموز لهذا الرقم مؤخراً، يرجى الانتظار 10 دقائق',
    };
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const salt = crypto.randomBytes(12).toString('hex');

  const msgText = `رمز التحقق الخاص بك في ${appName}: *${code}*\nصالح لمدة 5 دقائق.`;
  const sent = await sendWhatsAppMessage({ to: phone, message: msgText });
  if (sent.ok === false) {
    return { ok: false, status: 503, error: sent.error };
  }

  recent.push(now);
  otpSendHistory.set(phone, recent);
  otpStore.set(phone, {
    codeHash: hashOtp(code, salt),
    salt,
    expiresAt: now + 5 * 60_000,
    failedAttempts: 0,
    verified: false,
  });

  if (otpStore.size > 2000) {
    for (const [k, v] of otpStore.entries()) {
      if (v.expiresAt <= now) otpStore.delete(k);
    }
  }

  return { ok: true, phone, expiresInSeconds: 300 };
}

export function verifyWhatsAppOtp(
  rawPhone: string,
  rawCode: string
): { ok: true; phone: string } | { ok: false; status: number; error: string } {
  const phone = normalizeWhatsAppPhone(rawPhone);
  const code = String(rawCode || '').replace(/\D/g, '');
  if (!phone || code.length < 4) {
    return { ok: false, status: 400, error: 'يرجى إدخال رقم الهاتف ورمز التحقق' };
  }

  const entry = otpStore.get(phone);
  if (!entry || Date.now() > entry.expiresAt) {
    otpStore.delete(phone);
    return { ok: false, status: 400, error: 'انتهت صلاحية رمز التحقق أو غير موجود' };
  }

  if (entry.failedAttempts >= 5) {
    otpStore.delete(phone);
    return { ok: false, status: 429, error: 'تم تجاوز عدد محاولات التحقق المسموح' };
  }

  const expectedBuf = Buffer.from(entry.codeHash, 'hex');
  const providedBuf = Buffer.from(hashOtp(code, entry.salt), 'hex');
  const matches =
    expectedBuf.length === providedBuf.length && crypto.timingSafeEqual(expectedBuf, providedBuf);

  if (!matches) {
    entry.failedAttempts += 1;
    return { ok: false, status: 400, error: 'رمز التحقق غير صحيح' };
  }

  otpStore.delete(phone);
  return { ok: true, phone };
}
