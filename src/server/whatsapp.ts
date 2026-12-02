import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  fetchAppKvConfigFromDb,
  fetchWhatsAppCloudConfigFromFirestore,
  upsertAppKvConfigInDb,
  upsertWhatsAppCloudConfigInFirestore,
} from '../db/appStore.ts';

export type WhatsAppTemplateKey =
  | 'signup'
  | 'reset_password'
  | 'welcome'
  | 'password_changed'
  | 'new_login'
  | 'match_reminder'
  | 'vip_activated';

export interface WhatsAppAutoEvents {
  sendWelcomeOnRegister: boolean;
  sendNewLoginAlert: boolean;
  sendPasswordChangedAlert: boolean;
  sendVipActivatedAlert: boolean;
}

export type WhatsAppTemplatesMap = Record<WhatsAppTemplateKey, string>;

export const DEFAULT_WHATSAPP_TEMPLATES: WhatsAppTemplatesMap = {
  signup: `⚽ *ديربي لايف — تفعيل الحساب*
أهلاً بك! رمز تأكيد رقمك هو:
*\${code}*
⏳ صالح لمدة 5 دقائق فقط.
🔒 حفاظاً على أمانك، لا تشارك هذا الرمز مع أي شخص.`,

  reset_password: `🔐 *ديربي لايف — استعادة كلمة المرور*
تلقّينا طلباً لإعادة تعيين كلمة مرور حسابك.
رمز الاستعادة هو:
*\${code}*
⏳ صالح لمدة 5 دقائق.
⚠️ إذا لم تطلب أنت هذا الإجراء، يرجى تجاهل الرسالة فوراً وعدم مشاركة الرمز.`,

  welcome: `🎉 *أهلاً بك يا \${name} في ديربي لايف!*
تم تفعيل حسابك بنجاح ✅
استمتع بمتابعة المباريات المباشرة، النتائج اللحظية، والملخصات أولاً بأول ⚽🔥
نتمنى لك مشاهدة ممتعة!`,

  password_changed: `✅ *ديربي لايف — تحديث الأمان*
تم تغيير كلمة المرور الخاصة بحسابك بنجاح.
🛡 إذا لم تقم بهذا التغيير، يرجى التواصل مع الدعم فوراً لحماية حسابك.`,

  new_login: `🔔 *ديربي لايف — تنبيه أمني*
تم تسجيل الدخول إلى حسابك من جهاز جديد بتاريخ *\${time}*.
إذا كنت أنت، يمكنك تجاهل هذه الرسالة. وإذا لم تكن أنت، نرجو تغيير كلمة المرور فوراً.`,

  match_reminder: `🏟 *ديربي لايف — تذكير بموعد القمة*
⚽ *\${homeTeam}* 🆚 *\${awayTeam}*
⏱ تنطلق بعد 15 دقيقة!
🏆 \${league}
افتح التطبيق الآن وتابع البث المباشر والنتيجة لحظة بلحظة 🔥`,

  vip_activated: `⭐ *ديربي لايف — تم تفعيل باقتك*
مبروك يا *\${name}*! تم تفعيل باقة *\${planName}* بنجاح حتى *\${expiryDate}*.
استمتع بتجربة مشاهدة فائقة الجودة بدون انقطاع 🎬⚽`,
};

export const DEFAULT_AUTO_EVENTS: WhatsAppAutoEvents = {
  sendWelcomeOnRegister: true,
  sendNewLoginAlert: true,
  sendPasswordChangedAlert: true,
  sendVipActivatedAlert: true,
};

export interface WhatsAppGatewayConfig {
  enabled: boolean;
  gatewayUrl: string;
  apiKey: string;
  defaultCountryCode: string;
  templates: WhatsAppTemplatesMap;
  autoEvents: WhatsAppAutoEvents;
  updatedAt?: string;
}

const WA_CONFIG_PATH = path.resolve(process.cwd(), 'whatsapp-gateway-config.json');
const WA_BACKUP_PATH = path.resolve(process.cwd(), 'whatsapp-gateway-config.backup.json');
const WA_KV_DB_KEY = 'whatsapp_gateway_config';
const RUNTIME_OTP_SIGNING_SECRET = crypto.randomBytes(32).toString('hex');

function getOtpSigningSecret(): string {
  return String(process.env.APP_SESSION_SECRET || '').trim() || RUNTIME_OTP_SIGNING_SECRET;
}

function isSafeGatewayUrl(rawUrl: string): string {
  const clean = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!clean) return '';
  try {
    const u = new URL(clean);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
    const host = u.hostname.toLowerCase();
    // Block loopback, cloud metadata & private LAN ranges
    if (
      host === 'localhost' ||
      host.startsWith('127.') ||
      host === '169.254.169.254' ||
      host.startsWith('169.254.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('fc') ||
      host.startsWith('fd')
    ) {
      return '';
    }
    return `${u.protocol}//${u.host}${u.pathname === '/' ? '' : u.pathname}`.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

function normalizeTemplates(raw?: Partial<Record<string, unknown>>): WhatsAppTemplatesMap {
  const merged: WhatsAppTemplatesMap = { ...DEFAULT_WHATSAPP_TEMPLATES };
  if (!raw || typeof raw !== 'object') return merged;
  for (const key of Object.keys(DEFAULT_WHATSAPP_TEMPLATES) as WhatsAppTemplateKey[]) {
    const val = raw[key];
    if (typeof val === 'string' && val.trim().length > 0 && val.trim().length <= 1800) {
      merged[key] = val.trim();
    }
  }
  return merged;
}

function normalizeAutoEvents(
  raw?: Partial<WhatsAppAutoEvents> | Partial<Record<string, unknown>>
): WhatsAppAutoEvents {
  return {
    sendWelcomeOnRegister:
      raw?.sendWelcomeOnRegister !== undefined
        ? Boolean(raw.sendWelcomeOnRegister)
        : DEFAULT_AUTO_EVENTS.sendWelcomeOnRegister,
    sendNewLoginAlert:
      raw?.sendNewLoginAlert !== undefined
        ? Boolean(raw.sendNewLoginAlert)
        : DEFAULT_AUTO_EVENTS.sendNewLoginAlert,
    sendPasswordChangedAlert:
      raw?.sendPasswordChangedAlert !== undefined
        ? Boolean(raw.sendPasswordChangedAlert)
        : DEFAULT_AUTO_EVENTS.sendPasswordChangedAlert,
    sendVipActivatedAlert:
      raw?.sendVipActivatedAlert !== undefined
        ? Boolean(raw.sendVipActivatedAlert)
        : DEFAULT_AUTO_EVENTS.sendVipActivatedAlert,
  };
}

let cachedFileConfig: WhatsAppGatewayConfig | null = null;
let lastWaCloudSyncAt = 0;
let activeWaCloudSyncPromise: Promise<WhatsAppGatewayConfig> | null = null;

function toEpochMs(iso?: string): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

function writeLocalWaFiles(cfg: WhatsAppGatewayConfig) {
  try {
    const json = JSON.stringify(cfg, null, 2);
    const tmpPath = `${WA_CONFIG_PATH}.tmp`;
    fs.writeFileSync(tmpPath, json, 'utf8');
    fs.renameSync(tmpPath, WA_CONFIG_PATH);
    fs.writeFileSync(WA_BACKUP_PATH, json, 'utf8');
  } catch (err) {
    console.error('Failed to write local WhatsApp config backup:', err);
  }
}

function parseRawWaConfig(parsed: any): WhatsAppGatewayConfig {
  return {
    enabled: parsed?.enabled !== false,
    gatewayUrl: isSafeGatewayUrl(parsed?.gatewayUrl || ''),
    apiKey: String(parsed?.apiKey || '').trim(),
    defaultCountryCode: String(parsed?.defaultCountryCode || '967').replace(/\D/g, '') || '967',
    templates: normalizeTemplates(parsed?.templates),
    autoEvents: normalizeAutoEvents(parsed?.autoEvents),
    updatedAt: typeof parsed?.updatedAt === 'string' ? parsed.updatedAt : undefined,
  };
}

function loadFileConfig(): WhatsAppGatewayConfig {
  if (cachedFileConfig) return cachedFileConfig;
  for (const candidatePath of [WA_CONFIG_PATH, WA_BACKUP_PATH]) {
    try {
      if (fs.existsSync(candidatePath)) {
        const parsed = JSON.parse(fs.readFileSync(candidatePath, 'utf8'));
        cachedFileConfig = parseRawWaConfig(parsed);
        return cachedFileConfig;
      }
    } catch {}
  }
  cachedFileConfig = {
    enabled: true,
    gatewayUrl: '',
    apiKey: '',
    defaultCountryCode: '967',
    templates: { ...DEFAULT_WHATSAPP_TEMPLATES },
    autoEvents: { ...DEFAULT_AUTO_EVENTS },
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
    templates: fileCfg.templates || { ...DEFAULT_WHATSAPP_TEMPLATES },
    autoEvents: fileCfg.autoEvents || { ...DEFAULT_AUTO_EVENTS },
    updatedAt: fileCfg.updatedAt,
  };
}

export async function persistWhatsAppGatewayConfigToCloud(
  cfg?: WhatsAppGatewayConfig
): Promise<void> {
  const target = cfg || loadFileConfig();
  await Promise.all([
    upsertWhatsAppCloudConfigInFirestore({
      enabled: target.enabled,
      gatewayUrl: target.gatewayUrl,
      defaultCountryCode: target.defaultCountryCode,
      templates: target.templates,
      autoEvents: target.autoEvents,
      updatedAt: target.updatedAt || new Date().toISOString(),
    }),
    upsertAppKvConfigInDb(WA_KV_DB_KEY, target),
  ]);
}

export async function syncWhatsAppConfigFromCloud(
  force: boolean = false
): Promise<WhatsAppGatewayConfig> {
  const now = Date.now();
  if (!force && now - lastWaCloudSyncAt < 30_000) {
    return getWhatsAppGatewayConfig();
  }
  if (!activeWaCloudSyncPromise) {
    activeWaCloudSyncPromise = (async () => {
      try {
        const local = loadFileConfig();
        const [fsCfg, dbCfgRaw] = await Promise.all([
          fetchWhatsAppCloudConfigFromFirestore(),
          fetchAppKvConfigFromDb<WhatsAppGatewayConfig>(WA_KV_DB_KEY),
        ]);

        const dbCfg = dbCfgRaw ? parseRawWaConfig(dbCfgRaw) : null;
        const fsParsed = fsCfg
          ? {
              enabled: fsCfg.enabled,
              gatewayUrl: isSafeGatewayUrl(fsCfg.gatewayUrl || ''),
              defaultCountryCode:
                String(fsCfg.defaultCountryCode || '967').replace(/\D/g, '') || '967',
              templates: normalizeTemplates(fsCfg.templates),
              autoEvents: normalizeAutoEvents(fsCfg.autoEvents),
              updatedAt: fsCfg.updatedAt,
            }
          : null;

        const localTs = toEpochMs(local.updatedAt);
        const dbTs = toEpochMs(dbCfg?.updatedAt);
        const fsTs = toEpochMs(fsParsed?.updatedAt);

        let merged: WhatsAppGatewayConfig = { ...local };
        let cloudUpdated = false;

        // Apply newest public settings (Firestore vs PostgreSQL vs Local)
        const newestNonSecret =
          dbTs >= fsTs && dbCfg ? dbCfg : fsParsed ? fsParsed : null;
        const newestTs = Math.max(dbTs, fsTs);

        if (newestNonSecret && (newestTs > localTs || !local.updatedAt)) {
          merged = {
            ...merged,
            enabled: newestNonSecret.enabled,
            gatewayUrl: newestNonSecret.gatewayUrl || merged.gatewayUrl,
            defaultCountryCode:
              newestNonSecret.defaultCountryCode || merged.defaultCountryCode,
            templates: newestNonSecret.templates,
            autoEvents: newestNonSecret.autoEvents,
            updatedAt: newestNonSecret.updatedAt || merged.updatedAt,
          };
          cloudUpdated = true;
        }

        // Preserve/recover apiKey from PostgreSQL if local file lost it on container redeploy
        if (dbCfg?.apiKey && (!merged.apiKey || dbTs >= localTs)) {
          merged.apiKey = dbCfg.apiKey;
          cloudUpdated = true;
        }

        if (cloudUpdated) {
          cachedFileConfig = merged;
          writeLocalWaFiles(merged);
        }

        // If local has newer edits or cloud doesn't have Firestore/DB copy yet, backfill cloud
        if (
          local.updatedAt &&
          (!fsParsed || localTs > fsTs || !dbCfg || localTs > dbTs)
        ) {
          persistWhatsAppGatewayConfigToCloud(merged).catch(() => {});
        }

        lastWaCloudSyncAt = Date.now();
      } catch (err) {
        console.error('Fallback to local WhatsApp config during cloud sync:', err);
      } finally {
        activeWaCloudSyncPromise = null;
      }
      return getWhatsAppGatewayConfig();
    })();
  }
  return activeWaCloudSyncPromise;
}

export function saveWhatsAppGatewayConfig(patch: {
  enabled?: boolean;
  gatewayUrl?: string;
  apiKey?: string;
  defaultCountryCode?: string;
  templates?: Partial<Record<WhatsAppTemplateKey, string>>;
  autoEvents?: Partial<WhatsAppAutoEvents>;
}): WhatsAppGatewayConfig {
  const current = loadFileConfig();
  const nextGatewayUrl =
    patch.gatewayUrl !== undefined
      ? isSafeGatewayUrl(patch.gatewayUrl)
      : current.gatewayUrl;
  if (patch.gatewayUrl !== undefined && patch.gatewayUrl.trim() && !nextGatewayUrl) {
    throw new Error('رابط بوابة الواتساب غير صالح (يجب أن يبدأ بـ https://)');
  }

  let nextTemplates = current.templates;
  if (patch.templates && typeof patch.templates === 'object') {
    const combined: Record<string, string> = { ...current.templates };
    for (const key of Object.keys(DEFAULT_WHATSAPP_TEMPLATES) as WhatsAppTemplateKey[]) {
      const candidate = patch.templates[key];
      if (typeof candidate === 'string') {
        combined[key] = candidate.trim() || DEFAULT_WHATSAPP_TEMPLATES[key];
      }
    }
    nextTemplates = normalizeTemplates(combined);
  }

  const nextAutoEvents =
    patch.autoEvents && typeof patch.autoEvents === 'object'
      ? normalizeAutoEvents({ ...current.autoEvents, ...patch.autoEvents })
      : current.autoEvents;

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
    templates: nextTemplates,
    autoEvents: nextAutoEvents,
    updatedAt: new Date().toISOString(),
  };

  cachedFileConfig = next;
  writeLocalWaFiles(next);
  persistWhatsAppGatewayConfigToCloud(next).catch(() => {});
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

function sanitizeTemplateVar(value: unknown, fallback: string = ''): string {
  const clean = String(value ?? fallback)
    .replace(/[\r\n\t\u0000-\u001f]+/g, ' ')
    .trim()
    .slice(0, 120);
  return clean || fallback;
}

export function renderWhatsAppTemplate(
  templateKey: WhatsAppTemplateKey,
  vars: Record<string, string | number | undefined> = {}
): string {
  const cfg = getWhatsAppGatewayConfig();
  const rawTemplate = cfg.templates?.[templateKey] || DEFAULT_WHATSAPP_TEMPLATES[templateKey];
  const safeMap: Record<string, string> = {
    appName: sanitizeTemplateVar(vars.appName, 'ديربي لايف'),
    code: sanitizeTemplateVar(vars.code, ''),
    name: sanitizeTemplateVar(vars.name, 'مشتركنا العزيز'),
    time: sanitizeTemplateVar(vars.time, new Date().toLocaleString('ar-YE')),
    homeTeam: sanitizeTemplateVar(vars.homeTeam, 'الفريق الأول'),
    awayTeam: sanitizeTemplateVar(vars.awayTeam, 'الفريق الثاني'),
    league: sanitizeTemplateVar(vars.league, 'البطولة'),
    planName: sanitizeTemplateVar(vars.planName, 'VIP'),
    expiryDate: sanitizeTemplateVar(vars.expiryDate, '30 يوماً'),
  };

  return rawTemplate.replace(/\$\{([a-zA-Z0-9_]+)\}|\{([a-zA-Z0-9_]+)\}/g, (_match, k1, k2) => {
    const key = String(k1 || k2 || '');
    return key in safeMap ? safeMap[key] : '';
  });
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
      templates: cfg.templates,
      defaultTemplates: DEFAULT_WHATSAPP_TEMPLATES,
      autoEvents: cfg.autoEvents,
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
      templates: cfg.templates,
      defaultTemplates: DEFAULT_WHATSAPP_TEMPLATES,
      autoEvents: cfg.autoEvents,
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
      templates: cfg.templates,
      defaultTemplates: DEFAULT_WHATSAPP_TEMPLATES,
      autoEvents: cfg.autoEvents,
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

export async function sendTemplatedWhatsAppMessage(params: {
  to: string;
  templateKey: WhatsAppTemplateKey;
  vars?: Record<string, string | number | undefined>;
}) {
  const message = renderWhatsAppTemplate(params.templateKey, params.vars);
  return sendWhatsAppMessage({ to: params.to, message });
}

export type OtpPurpose = 'signup' | 'reset_password';

interface OtpEntry {
  codeHash: string;
  salt: string;
  purpose: OtpPurpose;
  expiresAt: number;
  failedAttempts: number;
}

const otpStore = new Map<string, OtpEntry>();
const otpSendHistory = new Map<string, number[]>();
const consumedResetTokenHashes = new Map<string, number>();

function hashOtp(code: string, salt: string): string {
  return crypto.createHash('sha256').update(`${salt}:${code}`).digest('hex');
}

function issueResetToken(phone: string, purpose: OtpPurpose): string {
  const payload = {
    phone,
    purpose,
    exp: Date.now() + 10 * 60_000,
    jti: crypto.randomBytes(10).toString('hex'),
  };
  const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getOtpSigningSecret()).update(b64).digest('base64url');
  return `wrst_${b64}.${sig}`;
}

function verifyAndConsumeResetToken(rawToken: string, expectedPhone: string): boolean {
  const clean = String(rawToken || '').trim();
  if (!clean.startsWith('wrst_')) return false;

  const tokenHash = crypto.createHash('sha256').update(clean).digest('hex');
  if (consumedResetTokenHashes.has(tokenHash)) return false;

  const body = clean.slice('wrst_'.length);
  const dotIdx = body.indexOf('.');
  if (dotIdx <= 0) return false;
  const b64 = body.slice(0, dotIdx);
  const sigB64 = body.slice(dotIdx + 1);

  const expectedSig = crypto.createHmac('sha256', getOtpSigningSecret()).update(b64).digest();
  let providedSig: Buffer;
  try {
    providedSig = Buffer.from(sigB64, 'base64url');
  } catch {
    return false;
  }
  if (providedSig.length !== expectedSig.length || !crypto.timingSafeEqual(providedSig, expectedSig)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(b64, 'base64url').toString('utf8'));
    if (!parsed || parsed.phone !== expectedPhone || typeof parsed.exp !== 'number') {
      return false;
    }
    if (Date.now() > parsed.exp) return false;
    consumedResetTokenHashes.set(tokenHash, parsed.exp);
    if (consumedResetTokenHashes.size > 2000) {
      const now = Date.now();
      for (const [k, exp] of consumedResetTokenHashes.entries()) {
        if (exp <= now) consumedResetTokenHashes.delete(k);
      }
    }
    return true;
  } catch {
    return false;
  }
}

export function normalizeOtpPurpose(rawType?: unknown): OtpPurpose {
  const t = String(rawType || '').trim().toLowerCase();
  if (t === 'reset_password' || t === 'reset' || t === 'forgot_password') {
    return 'reset_password';
  }
  return 'signup';
}

export async function requestWhatsAppOtp(
  rawPhone: string,
  appNameOrOptions: string | { appName?: string; type?: unknown } = 'ديربي لايف'
): Promise<{ ok: true; phone: string; type: OtpPurpose; expiresInSeconds: number } | { ok: false; status: number; error: string }> {
  const phone = normalizeWhatsAppPhone(rawPhone);
  if (!phone) {
    return { ok: false, status: 400, error: 'رقم الهاتف غير صالح' };
  }

  const opts = typeof appNameOrOptions === 'string' ? { appName: appNameOrOptions } : appNameOrOptions;
  const purpose = normalizeOtpPurpose(opts?.type);
  const appName = opts?.appName || 'ديربي لايف';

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

  const msgText = renderWhatsAppTemplate(purpose, { code, appName });
  const sent = await sendWhatsAppMessage({ to: phone, message: msgText });
  if (sent.ok === false) {
    return { ok: false, status: 503, error: sent.error };
  }

  recent.push(now);
  otpSendHistory.set(phone, recent);
  otpStore.set(phone, {
    codeHash: hashOtp(code, salt),
    salt,
    purpose,
    expiresAt: now + 5 * 60_000,
    failedAttempts: 0,
  });

  if (otpStore.size > 2000) {
    for (const [k, v] of otpStore.entries()) {
      if (v.expiresAt <= now) otpStore.delete(k);
    }
  }

  return { ok: true, phone, type: purpose, expiresInSeconds: 300 };
}

export function verifyWhatsAppOtp(
  rawPhone: string,
  rawCode: string
): { ok: true; phone: string; type: OtpPurpose; resetToken: string } | { ok: false; status: number; error: string } {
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

  const purpose = entry.purpose;
  otpStore.delete(phone);
  const resetToken = issueResetToken(phone, purpose);
  return { ok: true, phone, type: purpose, resetToken };
}

export function consumeResetPasswordVerification(params: {
  phone: string;
  code?: string;
  resetToken?: string;
}): { ok: true; phone: string } | { ok: false; status: number; error: string } {
  const phone = normalizeWhatsAppPhone(params.phone);
  if (!phone) {
    return { ok: false, status: 400, error: 'رقم الهاتف غير صالح' };
  }

  if (params.resetToken && verifyAndConsumeResetToken(params.resetToken, phone)) {
    return { ok: true, phone };
  }

  if (params.code) {
    const verified = verifyWhatsAppOtp(phone, params.code);
    if (verified.ok === false) {
      return verified;
    }
    return { ok: true, phone: verified.phone };
  }

  return { ok: false, status: 400, error: 'يرجى إدخال رمز التحقق الصحيح أو إتمام خطوة التحقق أولاً' };
}
