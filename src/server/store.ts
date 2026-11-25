import fs from 'fs';
import path from 'path';
import { Request, Response } from 'express';
import { fileURLToPath } from 'url';
import {
  SubscriberRecord,
  ContentOverride,
  ServerSettings,
  ServerDatabase,
  NetworkLockMeta,
  GlobalServerControlConfig,
} from './types.ts';
import {
  fetchAllSubscriptionsFromDb,
  fetchSubscriptionByCodeFromDb,
  upsertSubscriptionInDb,
  updateSubscriptionByIdInDb,
  fetchPortalSettingsFromDb,
  upsertPortalSettingsInDb,
  fetchAllOverridesFromDb,
} from '../db/portal.ts';
import { isSqlConfigured } from '../db/index.ts';
import { verifyAppUserFromRequest } from './appUsers.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_FILE_PATH = path.join(process.cwd(), 'server-data.json');

const DEFAULT_DB: ServerDatabase = {
  settings: {
    brandName: 'نَبض البث المباشر',
    announcement: '',
    requireSubscription: true,
    whatsappNumber: '776668370',
    defaultFgCode: '232425',
    adminPin: '1234',
  },
  subscriptions: [
    {
      id: 'sub_shabab_net',
      code: 'SHABAB-NET',
      clientName: 'شبكة شباب نت اللاسلكية (SHABAB-NET)',
      phone: '734440107',
      planName: 'استراحة وبث شبكة (مفتوح)',
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
      maxDevices: 500,
      activeDevices: ['__CFG:UNLOCKED__'],
      status: 'active',
      notes: 'صفحة البث والاستراحة الرسمية لشبكة شباب نت (live.html)',
    },
    {
      id: 'sub_net_2654',
      code: 'NET-2654',
      clientName: 'شبكة NET-2654',
      phone: '',
      planName: 'باقة بث شبكة',
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
      maxDevices: 500,
      activeDevices: ['__CFG:UNLOCKED__'],
      status: 'active',
      notes: '',
    },
    {
      id: 'sub_vip_demo',
      code: 'VIP-2026',
      clientName: 'حساب تجريبي VIP',
      phone: '',
      planName: 'باقة سنوية مفتوحة',
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
      maxDevices: 50,
      activeDevices: ['__CFG:UNLOCKED__'],
      status: 'active',
      notes: 'كود افتراضي جاهز للتجربة والربط مع المشروع الثاني',
    },
  ],
  overrides: {},
};

export let serverDb: ServerDatabase = structuredClone(DEFAULT_DB);
let lastSqlSyncAt = 0;
const deletedSubIds = new Set<string>();
const deletedSubCodes = new Set<string>();

export function markSubscriptionDeleted(id: string, code?: string) {
  if (id) deletedSubIds.add(id);
  if (code) deletedSubCodes.add(code.trim().toUpperCase());
}

interface ViewerSession {
  timestamp: number;
  ip: string;
  netHost: string;
}
const networkHeartbeats = new Map<string, Map<string, ViewerSession>>();

function getNetworkSessionMap(code: string): Map<string, ViewerSession> {
  const upper = code.toUpperCase();
  let map = networkHeartbeats.get(upper);
  if (!map) {
    map = new Map();
    networkHeartbeats.set(upper, map);
  }
  return map;
}

setInterval(() => {
  const now = Date.now();
  for (const [code, map] of networkHeartbeats.entries()) {
    for (const [k, session] of map.entries()) {
      if (now - session.timestamp > 120_000) {
        map.delete(k);
      }
    }
    if (map.size === 0) {
      networkHeartbeats.delete(code);
    }
  }
}, 30_000).unref();

export function recordNetworkViewerHeartbeat(
  code: string,
  clientKey: string,
  ip: string = 'viewer',
  netHost: string = ''
) {
  const map = getNetworkSessionMap(code);
  map.set(clientKey, { timestamp: Date.now(), ip, netHost });
}

export function getOnlineViewersCount(code: string): number {
  return getNetworkSessionMap(code).size;
}

export function getActiveNetworkIps(code: string): string[] {
  const map = getNetworkSessionMap(code);
  const ips = new Set<string>();
  const now = Date.now();
  for (const session of map.values()) {
    if (
      now - session.timestamp <= 120_000 &&
      session.ip &&
      session.ip !== 'viewer' &&
      session.ip !== '::1' &&
      session.ip !== '127.0.0.1'
    ) {
      ips.add(session.ip);
    }
  }
  return Array.from(ips);
}

export function parseNetworkLockMeta(activeDevices: string[] = []): NetworkLockMeta {
  let networkLockEnabled = false;
  let boundIp = '';
  let boundHost = '';
  let sharedAlert = '';
  let announcement = '';
  let whatsapp = '';
  let portalPin = '';
  let pinnedMatch = '';
  let freeMatchesOnly = false;
  const realDevices: string[] = [];

  for (const entry of activeDevices) {
    if (entry === '__CFG:LOCKED__') {
      networkLockEnabled = true;
    } else if (entry === '__CFG:UNLOCKED__') {
      networkLockEnabled = false;
    } else if (entry.startsWith('__CFG:BOUND_IP:')) {
      boundIp = entry.slice('__CFG:BOUND_IP:'.length);
    } else if (entry.startsWith('__CFG:BOUND_HOST:')) {
      boundHost = entry.slice('__CFG:BOUND_HOST:'.length);
    } else if (entry.startsWith('__CFG:ALERT:')) {
      sharedAlert = entry.slice('__CFG:ALERT:'.length);
    } else if (entry.startsWith('__CFG:ANN:')) {
      try {
        announcement = decodeURIComponent(entry.slice('__CFG:ANN:'.length));
      } catch {
        announcement = entry.slice('__CFG:ANN:'.length);
      }
    } else if (entry.startsWith('__CFG:WA:')) {
      whatsapp = entry.slice('__CFG:WA:'.length);
    } else if (entry.startsWith('__CFG:PIN:')) {
      portalPin = entry.slice('__CFG:PIN:'.length);
    } else if (entry.startsWith('__CFG:MATCH:')) {
      try {
        pinnedMatch = decodeURIComponent(entry.slice('__CFG:MATCH:'.length));
      } catch {
        pinnedMatch = entry.slice('__CFG:MATCH:'.length);
      }
    } else if (entry === '__CFG:FREE_MATCHES:TRUE__') {
      freeMatchesOnly = true;
    } else if (entry === '__CFG:FREE_MATCHES:FALSE__') {
      freeMatchesOnly = false;
    } else if (!entry.startsWith('__CFG:')) {
      realDevices.push(entry);
    }
  }

  return {
    networkLockEnabled,
    boundIp,
    boundHost,
    sharedAlert,
    announcement,
    whatsapp,
    portalPin,
    pinnedMatch,
    freeMatchesOnly,
    realDevices,
  };
}

export function buildActiveDevicesWithMeta(meta: NetworkLockMeta): string[] {
  const result: string[] = [...meta.realDevices];
  if (meta.networkLockEnabled) {
    result.push('__CFG:LOCKED__');
  } else {
    result.push('__CFG:UNLOCKED__');
  }
  if (meta.boundIp && meta.networkLockEnabled) {
    result.push(`__CFG:BOUND_IP:${meta.boundIp}`);
  }
  if (meta.boundHost) {
    result.push(`__CFG:BOUND_HOST:${normalizeHotspotHost(meta.boundHost)}`);
  }
  if (meta.sharedAlert) {
    result.push(`__CFG:ALERT:${meta.sharedAlert}`);
  }
  if (meta.announcement) {
    result.push(`__CFG:ANN:${encodeURIComponent(meta.announcement)}`);
  }
  if (meta.whatsapp) {
    result.push(`__CFG:WA:${meta.whatsapp}`);
  }
  if (meta.portalPin) {
    result.push(`__CFG:PIN:${meta.portalPin}`);
  }
  if (meta.pinnedMatch) {
    result.push(`__CFG:MATCH:${encodeURIComponent(meta.pinnedMatch)}`);
  }
  if (meta.freeMatchesOnly !== undefined) {
    result.push(meta.freeMatchesOnly ? '__CFG:FREE_MATCHES:TRUE__' : '__CFG:FREE_MATCHES:FALSE__');
  }
  return result;
}

export function normalizeHotspotHost(raw: string | undefined | null): string {
  if (!raw || typeof raw !== 'string') return '';
  let s = raw.trim().toLowerCase();
  s = s.replace(/^https?:\/\//i, '');
  s = s.split('/')[0].split('?')[0].split('#')[0].trim();
  return s;
}

export function isCustomMikrotikHost(hostStr: string): boolean {
  if (!hostStr) return false;
  const h = hostStr.trim().toLowerCase();
  if (
    !h ||
    h === 'local_router' ||
    h === 'localhost' ||
    h.startsWith('127.0.0.1') ||
    h.startsWith('localhost:') ||
    h.includes('.ai.studio') ||
    h.includes('.run.app')
  ) {
    return false;
  }
  return true;
}

export function loadServerDb(): ServerDatabase {
  try {
    const backupPath = path.join(process.cwd(), 'server-data.backup.json');
    let loaded = false;
    if (fs.existsSync(DATA_FILE_PATH)) {
      try {
        const raw = fs.readFileSync(DATA_FILE_PATH, 'utf8');
        const parsed = JSON.parse(raw);
        const subs: SubscriberRecord[] = Array.isArray(parsed.subscriptions)
          ? parsed.subscriptions
          : DEFAULT_DB.subscriptions;
        if (!subs.some((s) => s.code.toUpperCase() === 'SHABAB-NET')) {
          subs.unshift(structuredClone(DEFAULT_DB.subscriptions[0]));
        }
        if (!subs.some((s) => s.code.toUpperCase() === 'NET-2654') && !deletedSubCodes.has('NET-2654')) {
          const net2654 = DEFAULT_DB.subscriptions.find((s) => s.code === 'NET-2654');
          if (net2654) subs.push(structuredClone(net2654));
        }
        serverDb = {
          settings: { ...DEFAULT_DB.settings, ...(parsed.settings || {}) },
          subscriptions: subs,
          overrides: parsed.overrides && typeof parsed.overrides === 'object' ? parsed.overrides : {},
        };
        loaded = true;
      } catch (parseErr) {
        console.error('Error parsing primary server-data.json:', parseErr);
      }
    }

    if (!loaded && fs.existsSync(backupPath)) {
      try {
        const raw = fs.readFileSync(backupPath, 'utf8');
        const parsed = JSON.parse(raw);
        serverDb = {
          settings: { ...DEFAULT_DB.settings, ...(parsed.settings || {}) },
          subscriptions: Array.isArray(parsed.subscriptions) ? parsed.subscriptions : DEFAULT_DB.subscriptions,
          overrides: parsed.overrides && typeof parsed.overrides === 'object' ? parsed.overrides : {},
        };
        loaded = true;
      } catch (backupErr) {
        console.error('Error parsing backup server-data.backup.json:', backupErr);
      }
    }

    if (!loaded) {
      saveServerDb();
    }
  } catch (err) {
    console.error('Using in-memory server DB:', err);
  }
  return serverDb;
}

export function saveServerDb() {
  try {
    const payload = JSON.stringify(serverDb, null, 2);
    fs.writeFileSync(DATA_FILE_PATH, payload, 'utf8');
    const backupPath = path.join(process.cwd(), 'server-data.backup.json');
    fs.writeFileSync(backupPath, payload, 'utf8');
  } catch (err) {
    console.error('Could not persist server-data.json synchronously:', err);
  }
}

loadServerDb();

let activeSyncPromise: Promise<ServerDatabase> | null = null;
export async function syncServerDbFromPostgres(force: boolean = false): Promise<ServerDatabase> {
  const now = Date.now();
  if (!force && now - lastSqlSyncAt < 30_000) {
    return serverDb;
  }
  if (!activeSyncPromise) {
    activeSyncPromise = (async () => {
      try {
        const [dbSettings, dbSubs, dbOverrides] = await Promise.all([
          fetchPortalSettingsFromDb(),
          fetchAllSubscriptionsFromDb(),
          fetchAllOverridesFromDb(),
        ]);

        if (dbSettings) {
          serverDb.settings = dbSettings;
        } else {
          await upsertPortalSettingsInDb(serverDb.settings);
        }

        const mergedByCode = new Map<string, SubscriberRecord>();
        const dbCodeSet = new Set<string>();

        for (const s of dbSubs) {
          const upper = s.code.trim().toUpperCase();
          if (deletedSubIds.has(s.id) || deletedSubCodes.has(upper)) continue;
          dbCodeSet.add(upper);
          mergedByCode.set(upper, s);
        }

        const missingInCloud: SubscriberRecord[] = [];
        for (const localSub of serverDb.subscriptions) {
          const upper = localSub.code.trim().toUpperCase();
          if (deletedSubIds.has(localSub.id) || deletedSubCodes.has(upper)) continue;
          if (!mergedByCode.has(upper)) {
            mergedByCode.set(upper, localSub);
            missingInCloud.push(localSub);
          }
        }

        if (mergedByCode.size > 0) {
          serverDb.subscriptions = Array.from(mergedByCode.values());
        }

        for (const s of missingInCloud) {
          upsertSubscriptionInDb(s).catch(() => {});
        }

        if (dbOverrides && Object.keys(dbOverrides).length > 0) {
          serverDb.overrides = { ...serverDb.overrides, ...dbOverrides };
        }
        lastSqlSyncAt = Date.now();
        saveServerDb();
      } catch (err) {
        console.error('Fallback to local serverDb cache during cloud DB sync:', err);
      } finally {
        activeSyncPromise = null;
      }
      return serverDb;
    })();
  }
  if (!force && lastSqlSyncAt > 0) {
    return serverDb;
  }
  return activeSyncPromise;
}

export interface NetworkAccessCheck {
  allowed: boolean;
  status:
    | 'active'
    | 'suspended'
    | 'expired'
    | 'invalid'
    | 'missing'
    | 'public'
    | 'network_shared'
    | 'max_devices'
    | 'portal_required';
  reason?: string;
  boundHost?: string;
  subscription?: SubscriberRecord;
}

export function extractRequestCode(req: Request): string {
  const qCode = (req.query.code as string) || (req.query.net as string) || '';
  const hCode = (req.headers['x-subscription-code'] as string) || '';
  const bCode = (req.body && (req.body.code || req.body.networkCode)) || '';
  let raw = String(qCode || hCode || bCode || '').trim();
  if (!raw) {
    const referer = String(req.headers.referer || req.headers.referrer || '').trim();
    if (referer) {
      try {
        const refUrl = new URL(referer, 'http://localhost');
        raw = (refUrl.searchParams.get('code') || refUrl.searchParams.get('net') || '').trim();
      } catch {
        const match = referer.match(/[?&](?:code|net)=([^&#]+)/i);
        if (match && match[1]) {
          try {
            raw = decodeURIComponent(match[1]).trim();
          } catch {
            raw = match[1].trim();
          }
        }
      }
    }
  }
  return raw.toUpperCase();
}

export async function verifyNetworkAccess(req: Request, forceDbCheck: boolean = false): Promise<NetworkAccessCheck> {
  await syncServerDbFromPostgres(forceDbCheck);
  const code = extractRequestCode(req);
  const clientIp =
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    req.socket.remoteAddress ||
    'viewer';
  const clientKey = String(req.query.deviceId || req.body?.deviceId || clientIp);
  const reqNetHost = String(req.query.netHost || req.body?.netHost || '').trim().toLowerCase();

  const referer = String(req.headers.referer || req.headers.referrer || '').toLowerCase();
  const origin = String(req.headers.origin || '').toLowerCase();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
  const secFetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();

  const isFromLiveHtml = referer.includes('/live');
  const isCrossOrigin =
    secFetchSite === 'cross-site' ||
    origin === 'null' ||
    (Boolean(origin) && Boolean(host) && !origin.includes(host));

  if (!code || code === 'MISSING-CODE') {
    const appAuth = verifyAppUserFromRequest(req);
    if (appAuth.valid && appAuth.user) {
      return { allowed: true, status: 'active' };
    }
    if (forceDbCheck || isFromLiveHtml || isCrossOrigin || serverDb.settings.requireSubscription) {
      return {
        allowed: false,
        status: 'missing',
        reason: 'خدمة البث المباشر محمية وتتطلب تسجيل الدخول أو كود اشتراك شبكة مفعل.',
      };
    }
    return { allowed: true, status: 'public' };
  }

  const cleanCode = code.toUpperCase().trim();
  const cleanDigits = code.replace(/[^0-9]/g, '');
  let sub = serverDb.subscriptions.find(
    (s) =>
      s.code.toUpperCase() === cleanCode ||
      (cleanDigits.length >= 7 && s.phone && s.phone.replace(/[^0-9]/g, '') === cleanDigits)
  );
  if (!sub) {
    try {
      const freshSub = await fetchSubscriptionByCodeFromDb(code);
      if (freshSub) {
        sub = freshSub;
        serverDb.subscriptions = [
          freshSub,
          ...serverDb.subscriptions.filter((s) => s.code.toUpperCase() !== freshSub.code.toUpperCase()),
        ];
        saveServerDb();
      } else {
        await syncServerDbFromPostgres(true);
        sub = serverDb.subscriptions.find(
          (s) =>
            s.code.toUpperCase() === cleanCode ||
            (cleanDigits.length >= 7 && s.phone && s.phone.replace(/[^0-9]/g, '') === cleanDigits)
        );
      }
    } catch {}
  }

  if (!sub) {
    return {
      allowed: false,
      status: 'invalid',
      reason: `كود الشبكة (${code}) غير مسجل أو تم إلغاؤه من السيرفر الرئيسي. يرجى التواصل مع الإدارة لتفعيل الخدمة.`,
    };
  }

  if (sub.status === 'suspended') {
    return {
      allowed: false,
      status: 'suspended',
      reason: `تم إيقاف خدمة البث المباشر والاستراحة لـ (${sub.clientName}) مؤقتاً من قِبل الإدارة — يرجى من إدارة الشبكة التواصل لتجديد الاشتراك.`,
      subscription: sub,
    };
  }

  const now = Date.now();
  const exp = new Date(sub.expiresAt).getTime();
  if (exp <= now) {
    return {
      allowed: false,
      status: 'expired',
      reason: `انتهت فترة اشتراك البث المباشر لـ (${sub.clientName}) — يرجى من إدارة الشبكة التواصل لتجديد الباقة.`,
      subscription: sub,
    };
  }

  const meta = parseNetworkLockMeta(sub.activeDevices);
  const activeSessionsMap = getNetworkSessionMap(sub.code);
  let metaDirty = false;

  const requiredHotspotHost = normalizeHotspotHost(meta.boundHost);
  if (requiredHotspotHost) {
    const incomingHost = normalizeHotspotHost(reqNetHost);
    let refererHost = '';
    if (referer) {
      try {
        refererHost = normalizeHotspotHost(new URL(referer).host);
      } catch {}
    }
    const hostMatched =
      incomingHost === requiredHotspotHost || refererHost === requiredHotspotHost;

    if (!hostMatched) {
      return {
        allowed: false,
        status: 'portal_required',
        boundHost: requiredHotspotHost,
        reason: `عذراً، لا يُسمح بفتح رابط البث المباشر بشكل مباشر. يرجى الدخول أولاً عبر صفحة كروت الشبكة (${requiredHotspotHost}) والضغط على زر البث المباشر من هناك.`,
        subscription: sub,
      };
    }
  }

  if (meta.networkLockEnabled) {
    const customHost = isCustomMikrotikHost(reqNetHost) ? reqNetHost : '';

    const isRealWanIp =
      clientIp && clientIp !== 'viewer' && clientIp !== '::1' && clientIp !== '127.0.0.1';

    if (isRealWanIp) {
      if (!meta.boundIp) {
        meta.boundIp = clientIp;
        metaDirty = true;
      } else if (meta.boundIp !== clientIp) {
        const currentActiveIps = getActiveNetworkIps(sub.code);
        const MAX_CONCURRENT_WAN_IPS = 4;

        if (currentActiveIps.length >= MAX_CONCURRENT_WAN_IPS && !currentActiveIps.includes(clientIp)) {
          const nextAlert = `تم رصد أكثر من ${MAX_CONCURRENT_WAN_IPS} شبكات/خطوط خارجية متزامنة (IP: ${clientIp}${customHost ? ' | ' + customHost : ''})`;
          if (meta.sharedAlert !== nextAlert) {
            meta.sharedAlert = nextAlert;
            sub.activeDevices = buildActiveDevicesWithMeta(meta);
            updateSubscriptionByIdInDb(sub.id, { activeDevices: sub.activeDevices }).catch(() => {});
            saveServerDb();
          }
          return {
            allowed: false,
            status: 'network_shared',
            reason: `🚫 تم حظر التشغيل: كود الاشتراك (${sub.code}) قيد الاستخدام على أكثر من ${MAX_CONCURRENT_WAN_IPS} شبكات متزامنة. يرجى التواصل مع الإدارة.`,
            subscription: sub,
          };
        } else {
          if (currentActiveIps.length <= 1) {
            meta.boundIp = clientIp;
            metaDirty = true;
          }
        }
      }
    }
  }

  const existingSession = activeSessionsMap.get(clientKey);
  const isAlreadyOnline = Boolean(existingSession && now - existingSession.timestamp <= 120_000);
  if (!isAlreadyOnline && activeSessionsMap.size >= sub.maxDevices) {
    return {
      allowed: false,
      status: 'max_devices',
      reason: `⛔ تم الوصول للحد الأقصى لعدد الأجهزة المسموح بها في باقة (${sub.clientName}) وهو (${sub.maxDevices} جهاز متصل حالياً).`,
      subscription: sub,
    };
  }

  if (metaDirty) {
    sub.activeDevices = buildActiveDevicesWithMeta(meta);
    updateSubscriptionByIdInDb(sub.id, { activeDevices: sub.activeDevices }).catch(() => {});
    saveServerDb();
  }

  recordNetworkViewerHeartbeat(sub.code, clientKey, clientIp, reqNetHost);
  return {
    allowed: true,
    status: 'active',
    subscription: sub,
  };
}

export function sendBlockedNetworkResponse(res: Response, access: NetworkAccessCheck) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  return res.status(403).json({
    result: -1,
    blocked: true,
    allowed: false,
    status: access.status,
    boundHost: access.boundHost || '',
    error: access.reason || 'الخدمة متوقفة حالياً لهذه الشبكة',
    clientName: access.subscription?.clientName || '',
    whatsappNumber: serverDb.settings.whatsappNumber || '776668370',
  });
}

export function getGlobalServerControlConfig(): GlobalServerControlConfig {
  const sysOv = serverDb.overrides['__SYS_SERVER_CONFIG__'];
  const raw: Partial<GlobalServerControlConfig> = sysOv?.serverConfig || {};
  return {
    enableMasstv: raw.enableMasstv !== undefined ? Boolean(raw.enableMasstv) : true,
    enableDramaLive: raw.enableDramaLive !== undefined ? Boolean(raw.enableDramaLive) : true,
    primarySource: raw.primarySource === 'dramalive_first' ? 'dramalive_first' : 'masstv_first',
    defaultPlayMode:
      raw.defaultPlayMode === 'proxy' || raw.defaultPlayMode === 'direct'
        ? raw.defaultPlayMode
        : 'auto',
    hiddenMainSections: Array.isArray(raw.hiddenMainSections)
      ? raw.hiddenMainSections.map((s: any) => String(s))
      : [],
    xtreamHost: raw.xtreamHost ? String(raw.xtreamHost) : undefined,
    xtreamUsername: raw.xtreamUsername ? String(raw.xtreamUsername) : undefined,
    xtreamPassword: raw.xtreamPassword ? String(raw.xtreamPassword) : undefined,
  };
}

export function applyOverrideToItem<T extends { id: string; name: string; image?: string }>(
  item: T
): T & {
  badge?: string;
  isOverridden?: boolean;
  originalName?: string;
  pinned?: boolean;
  customStreamUrl?: string;
  backupStreamUrl?: string;
  proxyMode?: 'auto' | 'proxy' | 'direct';
} {
  const ov = serverDb.overrides[String(item.id)];
  if (!ov) return item;
  return {
    ...item,
    originalName: item.name,
    name: ov.customName || item.name,
    image: ov.customImage ? ov.customImage : item.image,
    badge: ov.badge || (item as any).badge || undefined,
    pinned: Boolean(ov.pinned),
    ...(ov.customStreamUrl ? { customStreamUrl: ov.customStreamUrl, url: ov.customStreamUrl } : {}),
    ...(ov.backupStreamUrl ? { backupStreamUrl: ov.backupStreamUrl } : {}),
    ...(ov.proxyMode ? { proxyMode: ov.proxyMode } : {}),
    isOverridden: true,
  };
}
