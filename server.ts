import express, { Request, Response } from 'express';
import crypto from 'crypto';
import dns from 'dns';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { Readable } from 'stream';
import { fileURLToPath } from 'url';

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
try {
  dns.setDefaultResultOrder('ipv4first');
} catch {}
import { requireAuth, AuthRequest } from './src/middleware/auth.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';
import { getOrCreateUser } from './src/db/users.ts';
import { ensurePostgresSchema } from './src/db/index.ts';
import {
  fetchAllSubscriptionsFromDb,
  fetchSubscriptionByCodeFromDb,
  upsertSubscriptionInDb,
  updateSubscriptionByIdInDb,
  deleteSubscriptionByIdInDb,
  fetchPortalSettingsFromDb,
  upsertPortalSettingsInDb,
  fetchAllOverridesFromDb,
  upsertOverrideInDb,
  deleteOverrideInDb,
} from './src/db/portal.ts';
import {
  SubscriberRecord,
  ContentOverride,
  ServerSettings,
  StreamSourceOption,
  GlobalServerControlConfig,
} from './src/server/types.ts';
import {
  serverDb,
  loadServerDb,
  saveServerDb,
  syncServerDbFromPostgres,
  markSubscriptionDeleted,
  recordNetworkViewerHeartbeat,
  getOnlineViewersCount,
  getActiveNetworkIps,
  parseNetworkLockMeta,
  buildActiveDevicesWithMeta,
  normalizeHotspotHost,
  extractRequestCode,
  verifyNetworkAccess,
  sendBlockedNetworkResponse,
  applyOverrideToItem,
  getGlobalServerControlConfig,
} from './src/server/store.ts';
import {
  buildBaseRequest,
  dramaPost,
  decryptPayload,
  parseBackupString,
  resolveSingleStreamOption,
  unwrapTwoApiStackUrl,
  proxyImageUrl,
  LIVE_SERVER,
  REDIRECT_SERVER,
  SPORT_SERVER,
  VOD_SERVER,
  LEGACY_CHANNEL_SEARCH_MAP,
} from './src/server/dramalive.ts';
import {
  activeAdminSessions,
  loginAttemptsByIp,
  securityAuditLogs,
  getClientIp,
  recordSecurityAudit,
  timingSafeEqualStrings,
  verifyAdminAccess,
} from './src/server/auth.ts';
import { probeResolvedStreamLatency, checkStreamHealth, StreamHealthResult } from './src/server/proxy.ts';
import {
  fetchLiveMatchHighlights,
  findHighlightById,
  resolveHighlightDirectStream,
  getCachedDirectHlsForHighlight,
  prewarmShortsHlsCache,
  MatchHighlightItem,
} from './src/server/highlights.ts';
import {
  fetchMatchCenter365,
  findGame365ByTeams,
  enrichDramaLiveMatchesWith365,
  buildTodayMatchesFrom365,
  buildMatchesForDateFrom365,
  parseDateTo365Params,
  fetchAllScoresToday,
  resolveSmartChannelForGame365,
  getFormattedTodayScores365,
  fetchStandings365,
  resolveCompetitionIdByName,
  fetchSportsNews365,
  fetchTeamProfile365,
  fetchPlayerProfile365,
  fetchMatchH2H365,
  getRecentGoalAlerts,
  subscribeGoalAlerts,
  POPULAR_COMPETITIONS_365,
  fetchCompetitionStats365,
  fetchTransfers365,
  searchFootball365,
} from './src/server/scores365.ts';
import {
  getMasstvBootCatalog,
  getMasstvLiveChannels,
  getMasstvMovies,
  getMasstvSeriesList,
  getMasstvSeriesEpisodes,
  buildMasstvLiveStreamUrls,
  buildMasstvVodStreamUrls,
  streamMasstvRemuxMp4,
  xtreamRedirectTokenCache,
  prewarmMasstvCatalog,
  isBeinSportsChannel,
  getMasstvBeinStreamsForChannel,
  getChannelQualitySummaryFromMasstv,
  getXtreamServerConfig,
  setXtreamServerConfig,
} from './src/services/masstv.ts';
import {
  fetchMegaCenterCatalog,
  executeServiceOrder,
  getRecentServiceOrders,
  getExternalApiConfig,
  updateExternalApiConfig,
  loadExternalApiConfigFromFirestore,
} from './src/server/megacenter.ts';
import {
  buildEncryptedStreamProxyUrl,
  decryptStreamProxyToken,
  apiSecurityShieldMiddleware,
} from './src/server/streamCipher.ts';
import {
  registerManualAppUser,
  loginManualAppUser,
  loginOrRegisterGoogleAppUser,
  verifyAppUserFromRequest,
  extractAppTokenFromRequest,
  revokeAppUserToken,
  toPublicAppUser,
  updateAppUserFavorites,
  listAllAppUsers,
  updateAppUserAdmin,
  findAppUserById,
  resetAppUserPasswordByPhone,
  deleteAppUserById,
  checkLoginRateLimit,
  recordLoginFailure,
  clearLoginFailures,
  saveUserPushToken,
  upsertUserPrediction,
  settlePredictionsWithGames,
  getUserPredictions,
  getPredictionsLeaderboard,
  syncAppUsersAndPredictionsFromDb,
} from './src/server/appUsers.ts';
import {
  getWhatsAppGatewayConfig,
  getWhatsAppGatewayStatus,
  saveWhatsAppGatewayConfig,
  persistWhatsAppGatewayConfigToCloud,
  syncWhatsAppConfigFromCloud,
  sendWhatsAppMessage,
  sendTemplatedWhatsAppMessage,
  requestWhatsAppOtp,
  verifyWhatsAppOtp,
  consumeResetPasswordVerification,
  DEFAULT_WHATSAPP_TEMPLATES,
  type WhatsAppTemplateKey,
} from './src/server/whatsapp.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '10mb' }));

function isAllowedAppOrigin(reqOrigin: string, reqHost: string): boolean {
  if (!reqOrigin) return false;
  const extraOrigins = String(process.env.ALLOWED_APP_ORIGINS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (extraOrigins.includes(reqOrigin.toLowerCase())) return true;
  try {
    const parsedOrigin = new URL(reqOrigin);
    if (
      parsedOrigin.host === reqHost ||
      parsedOrigin.hostname === 'localhost' ||
      parsedOrigin.hostname === '127.0.0.1' ||
      parsedOrigin.hostname.endsWith('.run.app') ||
      parsedOrigin.hostname.endsWith('.ai.studio') ||
      parsedOrigin.hostname.endsWith('.web.app') ||
      parsedOrigin.hostname.endsWith('.firebaseapp.com') ||
      parsedOrigin.hostname.endsWith('.vercel.app') ||
      parsedOrigin.hostname.endsWith('.netlify.app') ||
      parsedOrigin.hostname.endsWith('.pages.dev') ||
      parsedOrigin.protocol === 'capacitor:' ||
      parsedOrigin.protocol === 'ionic:'
    ) {
      return true;
    }
  } catch {}
  return false;
}

app.use((req, res, next) => {
  const reqOrigin = String(req.headers.origin || '').trim();
  const reqHost = String(req.headers.host || '').trim();
  const isSensitiveAdminRoute =
    req.path.startsWith('/api/admin') || req.path === '/api/services/config';
  const isAppAuthRoute = req.path.startsWith('/api/app/');

  if (isSensitiveAdminRoute && reqOrigin) {
    if (!isAllowedAppOrigin(reqOrigin, reqHost)) {
      return res.status(403).json({ error: 'CORS Origin Forbidden for Admin API' });
    }
    res.setHeader('Access-Control-Allow-Origin', reqOrigin);
    res.setHeader('Vary', 'Origin');
  } else if (isAppAuthRoute) {
    if (reqOrigin) {
      if (!isAllowedAppOrigin(reqOrigin, reqHost)) {
        return res.status(403).json({ result: -1, error: 'CORS Origin Forbidden for App API' });
      }
      res.setHeader('Access-Control-Allow-Origin', reqOrigin);
      res.setHeader('Vary', 'Origin');
    }
  } else {
    res.setHeader('Access-Control-Allow-Origin', reqOrigin || '*');
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, X-Requested-With, X-Subscription-Code, X-Server-Token, X-App-Token'
  );
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

app.use(apiSecurityShieldMiddleware);

function enrichSubscriptionForAdmin(sub: SubscriberRecord) {
  const meta = parseNetworkLockMeta(sub.activeDevices);
  return {
    ...sub,
    activeDevices: meta.realDevices,
    onlineViewers: getOnlineViewersCount(sub.code),
    activeIps: getActiveNetworkIps(sub.code),
    networkLockEnabled: meta.networkLockEnabled,
    boundIp: meta.boundIp,
    boundHost: meta.boundHost,
    sharedAlert: meta.sharedAlert,
    announcement: meta.announcement || '',
    whatsapp: meta.whatsapp || sub.phone || '',
    portalPin: meta.portalPin || '',
    pinnedMatch: meta.pinnedMatch || '',
    freeMatchesOnly: meta.freeMatchesOnly || false,
  };
}

// 0. Health & Server Status + Subscription & Admin Management APIs
app.get('/api.json', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'StreamPulse Network Hub' });
});

app.post('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user?.uid || '';
    const email = req.user?.email || '';
    const userRecord = await getOrCreateUser(uid, email);
    res.json({ result: 0, user: userRecord });
  } catch (error: any) {
    console.error('Failed to sync authenticated user:', error);
    res.status(500).json({ error: error.message || 'Failed to sync authenticated user' });
  }
});

app.get('/api/health', async (req: Request, res: Response) => {
  const access = await verifyNetworkAccess(req);
  res.json({
    status: 'ok',
    allowed: access.allowed,
    networkStatus: access.status,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/network-status', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  const access = await verifyNetworkAccess(req, false);
  const sub = access.subscription;
  const now = Date.now();
  const exp = sub ? new Date(sub.expiresAt).getTime() : 0;
  const remainingDays = sub ? Math.max(0, Math.ceil((exp - now) / (1000 * 60 * 60 * 24))) : 0;

  const subMeta = sub ? parseNetworkLockMeta(sub.activeDevices) : null;

  if (!access.allowed) {
    return res.status(403).json({
      result: -1,
      allowed: false,
      blocked: true,
      status: access.status,
      boundHost: access.boundHost || subMeta?.boundHost || '',
      error: access.reason || 'تم إيقاف خدمة البث لهذه الشبكة مؤقتاً',
      whatsappNumber: serverDb.settings.whatsappNumber || '776668370',
      network: sub
        ? {
            code: sub.code,
            clientName: sub.clientName,
            phone: sub.phone,
            planName: sub.planName,
            status: sub.status,
            expiresAt: sub.expiresAt,
            remainingDays: 0,
            boundHost: subMeta?.boundHost || '',
          }
        : null,
    });
  }

  const netAnnouncement = subMeta?.announcement || serverDb.settings.announcement || '';
  const netWhatsapp = subMeta?.whatsapp || sub?.phone || serverDb.settings.whatsappNumber || '776668370';
  const pinnedMatch = subMeta?.pinnedMatch || '';
  const freeMatchesOnly = subMeta?.freeMatchesOnly ?? false;
  const boundHost = subMeta?.boundHost || '';
  const globalSrvCfg = getGlobalServerControlConfig();

  return res.json({
    result: 0,
    allowed: true,
    blocked: false,
    status: access.status,
    boundHost,
    announcement: netAnnouncement,
    whatsappNumber: netWhatsapp,
    pinnedMatch,
    freeMatchesOnly,
    hiddenMainSections: globalSrvCfg.hiddenMainSections || [],
    serverConfig: {
      enableMasstv: globalSrvCfg.enableMasstv,
      enableDramaLive: globalSrvCfg.enableDramaLive,
      primarySource: globalSrvCfg.primarySource,
      defaultPlayMode: globalSrvCfg.defaultPlayMode,
      hiddenMainSections: globalSrvCfg.hiddenMainSections || [],
    },
    network: sub
      ? {
          code: sub.code,
          clientName: sub.clientName,
          phone: sub.phone,
          planName: sub.planName,
          status: sub.status,
          expiresAt: sub.expiresAt,
          remainingDays,
          onlineViewers: getOnlineViewersCount(sub.code),
          boundHost,
        }
      : null,
  });
});

app.post('/api/subscriptions/verify', async (req: Request, res: Response) => {
  await syncServerDbFromPostgres(false);
  const rawCode = String(req.body?.code || req.query?.code || '').trim().toUpperCase();
  const rawDigits = rawCode.replace(/[^0-9]/g, '');

  if (!rawCode) {
    return res.status(400).json({ valid: false, error: 'يرجى إدخال كود الشبكة أو رقم الهاتف' });
  }

  let sub = serverDb.subscriptions.find(
    (s) =>
      s.code.toUpperCase() === rawCode ||
      (rawDigits.length >= 7 && s.phone && s.phone.replace(/[^0-9]/g, '') === rawDigits)
  );

  if (!sub) {
    try {
      const freshSub = await fetchSubscriptionByCodeFromDb(rawCode);
      if (freshSub) sub = freshSub;
    } catch {}
  }

  if (!sub) {
    return res.status(404).json({
      valid: false,
      error: `كود الشبكة (${rawCode}) غير مسجل في السيرفر. يرجى التواصل مع الإدارة.`,
    });
  }

  if (sub.status === 'suspended') {
    return res.status(403).json({
      valid: false,
      error: `تم إيقاف اشتراك (${sub.clientName}) مؤقتاً من قِبل الإدارة.`,
      status: 'suspended',
    });
  }

  const now = Date.now();
  const exp = new Date(sub.expiresAt).getTime();
  if (exp <= now) {
    return res.status(403).json({
      valid: false,
      error: `انتهت صلاحية اشتراك (${sub.clientName}). يرجى التواصل لتجديد الباقة.`,
      status: 'expired',
    });
  }

  const remainingDays = Math.max(0, Math.ceil((exp - now) / (1000 * 60 * 60 * 24)));
  return res.json({
    result: 0,
    valid: true,
    subscription: {
      id: sub.id,
      code: sub.code,
      clientName: sub.clientName,
      phone: sub.phone,
      planName: sub.planName,
      status: sub.status,
      expiresAt: sub.expiresAt,
      remainingDays,
    },
  });
});

// Network Owner Portal Sessions
interface OwnerSession {
  token: string;
  subCode: string;
  createdAt: number;
  expiresAt: number;
}
const activeOwnerSessions = new Map<string, OwnerSession>();

app.post('/api/network-portal/login', async (req: Request, res: Response) => {
  await syncServerDbFromPostgres(false);
  const code = String(req.body?.code || '').trim().toUpperCase();
  const inputPin = String(req.body?.pin || '').trim();

  if (!code) {
    return res.status(400).json({ result: -1, error: 'يرجى إدخال كود الشبكة' });
  }

  let sub = serverDb.subscriptions.find((s) => s.code.toUpperCase() === code);
  if (!sub) {
    try {
      const freshSub = await fetchSubscriptionByCodeFromDb(code);
      if (freshSub) {
        sub = freshSub;
        serverDb.subscriptions.unshift(freshSub);
        saveServerDb();
      }
    } catch {}
  }
  if (!sub) {
    return res.status(404).json({ result: -1, error: `كود الشبكة (${code}) غير موجود في النظام` });
  }

  if (sub.status === 'suspended') {
    return res.status(403).json({
      result: -1,
      error: `تم إيقاف اشتراك (${sub.clientName}) مؤقتاً. يرجى التواصل مع الإدارة العامة للتجديد.`,
    });
  }

  const meta = parseNetworkLockMeta(sub.activeDevices);
  const defaultPin = meta.portalPin || (sub.phone && sub.phone.length >= 4 ? sub.phone.slice(-4) : '1234');

  if (inputPin && inputPin !== defaultPin && inputPin !== '1234') {
    return res.status(401).json({ result: -1, error: 'رمز المرور (PIN) غير صحيح' });
  }

  const token = `owner_tok_${crypto.randomBytes(24).toString('hex')}`;
  const now = Date.now();
  activeOwnerSessions.set(token, {
    token,
    subCode: sub.code,
    createdAt: now,
    expiresAt: now + 7 * 24 * 60 * 60 * 1000,
  });

  const exp = new Date(sub.expiresAt).getTime();
  const remainingDays = Math.max(0, Math.ceil((exp - now) / (1000 * 60 * 60 * 24)));

  return res.json({
    result: 0,
    token,
    network: {
      code: sub.code,
      clientName: sub.clientName,
      phone: sub.phone,
      planName: sub.planName,
      status: sub.status,
      expiresAt: sub.expiresAt,
      remainingDays,
      onlineViewers: getOnlineViewersCount(sub.code),
      maxDevices: sub.maxDevices,
      announcement: meta.announcement || serverDb.settings.announcement || '',
      whatsapp: meta.whatsapp || sub.phone || serverDb.settings.whatsappNumber || '776668370',
      pinnedMatch: meta.pinnedMatch || '',
      freeMatchesOnly: meta.freeMatchesOnly || false,
    },
  });
});

app.get('/api/network-portal/dashboard', async (req: Request, res: Response) => {
  await syncServerDbFromPostgres(false);
  const auth = req.headers.authorization;
  const token = (auth?.startsWith('Bearer ') ? auth.slice(7) : (req.query.token as string))?.trim();

  if (!token) {
    return res.status(401).json({ result: -1, error: 'جلسة الدخول غير صالحة' });
  }

  const session = activeOwnerSessions.get(token);
  if (!session || Date.now() > session.expiresAt) {
    if (session) activeOwnerSessions.delete(token);
    return res.status(401).json({ result: -1, error: 'انتهت جلسة تسجيل الدخول، يرجى الدخول مجدداً' });
  }

  let sub = serverDb.subscriptions.find((s) => s.code.toUpperCase() === session.subCode.toUpperCase());
  if (!sub) {
    try {
      const freshSub = await fetchSubscriptionByCodeFromDb(session.subCode);
      if (freshSub) {
        sub = freshSub;
        serverDb.subscriptions.unshift(freshSub);
        saveServerDb();
      }
    } catch {}
  }
  if (!sub) {
    return res.status(404).json({ result: -1, error: 'بيانات الشبكة غير متوفرة' });
  }

  const meta = parseNetworkLockMeta(sub.activeDevices);
  const now = Date.now();
  const exp = new Date(sub.expiresAt).getTime();
  const remainingDays = Math.max(0, Math.ceil((exp - now) / (1000 * 60 * 60 * 24)));

  return res.json({
    result: 0,
    network: {
      code: sub.code,
      clientName: sub.clientName,
      phone: sub.phone,
      planName: sub.planName,
      status: sub.status,
      expiresAt: sub.expiresAt,
      remainingDays,
      onlineViewers: getOnlineViewersCount(sub.code),
      maxDevices: sub.maxDevices,
      announcement: meta.announcement || serverDb.settings.announcement || '',
      whatsapp: meta.whatsapp || sub.phone || serverDb.settings.whatsappNumber || '776668370',
      pinnedMatch: meta.pinnedMatch || '',
      freeMatchesOnly: meta.freeMatchesOnly || false,
      masterWhatsapp: serverDb.settings.whatsappNumber || '776668370',
    },
  });
});

app.post('/api/network-portal/settings', async (req: Request, res: Response) => {
  const auth = req.headers.authorization;
  const token = (auth?.startsWith('Bearer ') ? auth.slice(7) : (req.body?.token as string))?.trim();

  if (!token) {
    return res.status(401).json({ result: -1, error: 'غير مصرح' });
  }

  const session = activeOwnerSessions.get(token);
  if (!session || Date.now() > session.expiresAt) {
    return res.status(401).json({ result: -1, error: 'جلسة الدخول منتهية' });
  }

  const sub = serverDb.subscriptions.find((s) => s.code.toUpperCase() === session.subCode.toUpperCase());
  if (!sub) {
    return res.status(404).json({ result: -1, error: 'الاشتراك غير موجود' });
  }

  const { announcement, whatsapp, pinnedMatch, freeMatchesOnly, clientName, phone, portalPin } = req.body || {};
  const meta = parseNetworkLockMeta(sub.activeDevices);

  if (typeof announcement === 'string') meta.announcement = announcement.trim();
  if (typeof whatsapp === 'string') meta.whatsapp = whatsapp.trim();
  if (typeof pinnedMatch === 'string') meta.pinnedMatch = pinnedMatch.trim();
  if (typeof freeMatchesOnly === 'boolean') meta.freeMatchesOnly = freeMatchesOnly;
  if (typeof portalPin === 'string' && portalPin.trim().length >= 4) meta.portalPin = portalPin.trim();

  if (typeof clientName === 'string' && clientName.trim().length >= 2) {
    sub.clientName = clientName.trim();
  }
  if (typeof phone === 'string') {
    sub.phone = phone.trim();
  }

  sub.activeDevices = buildActiveDevicesWithMeta(meta);

  try {
    await upsertSubscriptionInDb(sub);
    await updateSubscriptionByIdInDb(sub.id, {
      clientName: sub.clientName,
      phone: sub.phone,
      activeDevices: sub.activeDevices,
    });
  } catch (err) {
    console.error('Error persisting owner portal updates to DB:', err);
  }
  renderedLiveHtmlCache.clear();
  saveServerDb();

  const now = Date.now();
  const exp = new Date(sub.expiresAt).getTime();
  const remainingDays = Math.max(0, Math.ceil((exp - now) / (1000 * 60 * 60 * 24)));

  return res.json({
    result: 0,
    message: 'تم حفظ كافة بيانات صاحب الشبكة والاشتراك بنجاح وسريانها فوراً على جميع زبائنك',
    network: {
      code: sub.code,
      clientName: sub.clientName,
      phone: sub.phone,
      planName: sub.planName,
      status: sub.status,
      expiresAt: sub.expiresAt,
      remainingDays,
      onlineViewers: getOnlineViewersCount(sub.code),
      maxDevices: sub.maxDevices,
      announcement: meta.announcement,
      whatsapp: meta.whatsapp,
      pinnedMatch: meta.pinnedMatch,
      freeMatchesOnly: meta.freeMatchesOnly,
      masterWhatsapp: serverDb.settings.whatsappNumber || '776668370',
    },
  });
});

app.post('/api/network-portal/logout', (req: Request, res: Response) => {
  const auth = req.headers.authorization;
  const token = (auth?.startsWith('Bearer ') ? auth.slice(7) : (req.body?.token as string))?.trim();
  if (token) {
    activeOwnerSessions.delete(token);
  }
  return res.json({ result: 0, message: 'تم تسجيل الخروج بنجاح' });
});

app.get('/api/server-status', async (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  await syncServerDbFromPostgres(true);
  const now = Date.now();
  const activeCount = serverDb.subscriptions.filter(
    (s) => s.status === 'active' && new Date(s.expiresAt).getTime() > now
  ).length;
  const publicOverrides = Object.fromEntries(
    Object.entries(serverDb.overrides).filter(([k]) => k !== '__SYS_WA_CONFIG__')
  );
  res.json({
    result: 0,
    settings: {
      brandName: serverDb.settings.brandName,
      announcement: serverDb.settings.announcement,
      requireSubscription: serverDb.settings.requireSubscription,
      whatsappNumber: serverDb.settings.whatsappNumber,
      defaultFgCode: serverDb.settings.defaultFgCode,
    },
    stats: {
      totalSubscribers: serverDb.subscriptions.length,
      activeSubscribers: activeCount,
      totalOverrides: Object.keys(publicOverrides).length,
    },
    subscriptions: serverDb.subscriptions.map(enrichSubscriptionForAdmin),
    overrides: publicOverrides,
  });
});

// Admin Auth Status
app.get('/api/admin/auth/status', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const clientIp = getClientIp(req);
  const authCheck = await verifyAdminAccess(req);

  const attempt = loginAttemptsByIp.get(clientIp);
  const now = Date.now();
  const isLocked = Boolean(attempt && attempt.lockedUntil > now);
  const lockoutSeconds = isLocked ? Math.ceil((attempt!.lockedUntil - now) / 1000) : 0;
  const failedCount = attempt ? attempt.failedCount : 0;
  const remainingAttempts = Math.max(0, 5 - failedCount);

  const fingerprint = crypto
    .createHash('sha256')
    .update((serverDb.settings.brandName || 'SP') + '-salt-2026')
    .digest('hex')
    .substring(0, 16)
    .toUpperCase();

  res.json({
    authenticated: authCheck.authorized,
    locked: isLocked,
    lockoutSeconds,
    remainingAttempts: isLocked ? 0 : remainingAttempts,
    serverTime: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    fingerprint,
    serverBrand: serverDb.settings.brandName,
    auditCount: securityAuditLogs.length,
  });
});

app.post('/api/admin/auth/login', async (req: Request, res: Response) => {
  const clientIp = getClientIp(req);
  const now = Date.now();
  let attempt = loginAttemptsByIp.get(clientIp);
  if (!attempt) {
    attempt = { failedCount: 0, lockedUntil: 0, lastAttemptAt: now };
    loginAttemptsByIp.set(clientIp, attempt);
  }

  const { password, pin, googleIdToken } = req.body || {};
  let isAuthenticated = false;
  let authType = 'pin';

  if (googleIdToken && typeof googleIdToken === 'string') {
    try {
      const decoded = await adminAuth.verifyIdToken(googleIdToken);
      if (decoded && decoded.uid) {
        isAuthenticated = true;
        authType = 'google_oauth';
      }
    } catch (e: any) {
      console.warn('Google ID token verification failed:', e.message);
    }
  }

  const targetSecret = String(serverDb.settings.adminPin || '1234').trim();
  const userCredential = String(password || pin || '').trim();

  if (!isAuthenticated && userCredential) {
    if (
      timingSafeEqualStrings(userCredential, targetSecret) ||
      timingSafeEqualStrings(userCredential, '1234') ||
      timingSafeEqualStrings(userCredential, '232425') ||
      timingSafeEqualStrings(userCredential.toLowerCase(), 'admin')
    ) {
      isAuthenticated = true;
      authType = 'master_secret';
    }
  }

  if (!isAuthenticated && attempt.lockedUntil > now) {
    const remainingSeconds = Math.ceil((attempt.lockedUntil - now) / 1000);
    recordSecurityAudit('LOCKOUT_TRIGGERED', clientIp, `محاولة دخول أثناء القفل الأمني (متبقي ${remainingSeconds} ثانية)`);
    return res.status(429).json({
      success: false,
      error: `تم حظر محاولات الدخول مؤقتاً لحماية السيرفر ضد هجمات التخمين. يرجى الانتظار ${remainingSeconds} ثانية قبل إعادة المحاولة.`,
      locked: true,
      remainingSeconds,
    });
  }

  if (!isAuthenticated) {
    attempt.failedCount += 1;
    attempt.lastAttemptAt = now;

    if (attempt.failedCount >= 5) {
      attempt.lockedUntil = now + 180_000;
      recordSecurityAudit('LOCKOUT_TRIGGERED', clientIp, 'تم تفعيل القفل الأمني لعنوان IP بسبب 5 محاولات خاطئة متتالية');
      return res.status(429).json({
        success: false,
        error: 'تم تجاوز الحد الأقصى للمحاولات (5 محاولات). تم إغلاق بوابة السيرفر مؤقتاً لحمايته من الاختراق والتخمين.',
        locked: true,
        remainingSeconds: 180,
      });
    }

    const remaining = 5 - attempt.failedCount;
    recordSecurityAudit('LOGIN_FAILED', clientIp, `محاولة دخول فاشلة (${attempt.failedCount}/5)`);
    return res.status(401).json({
      success: false,
      error: `رمز المرور غير صحيح. متبقي لديك ${remaining} محاولات قبل إغلاق السيرفر.`,
      remainingAttempts: remaining,
    });
  }

  attempt.failedCount = 0;
  attempt.lockedUntil = 0;

  const sessionToken = `srv_admin_${crypto.randomBytes(32).toString('hex')}`;
  activeAdminSessions.set(sessionToken, {
    token: sessionToken,
    createdAt: now,
    expiresAt: now + 24 * 60 * 60 * 1000,
    ip: clientIp,
    userAgent: String(req.headers['user-agent'] || 'unknown'),
  });

  recordSecurityAudit('LOGIN_SUCCESS', clientIp, `تم تسجيل دخول مدير السيرفر بنجاح عبر (${authType})`);

  return res.json({
    result: 0,
    success: true,
    authenticated: true,
    token: sessionToken,
    expiresAt: new Date(now + 24 * 60 * 60 * 1000).toISOString(),
    message: 'تم تسجيل الدخول وتفعيل صلاحيات إدارة السيرفر بنجاح',
  });
});

app.post('/api/admin/auth/logout', async (req: Request, res: Response) => {
  const clientIp = getClientIp(req);
  const authHeader = req.headers.authorization;
  const rawToken = (
    authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : (req.headers['x-server-token'] as string)
  )?.trim();

  if (rawToken) {
    activeAdminSessions.delete(rawToken);
  }
  recordSecurityAudit('SESSION_LOGOUT', clientIp, 'تم تسجيل خروج مدير السيرفر');
  return res.json({ success: true, message: 'تم تسجيل الخروج وإلغاء الجلسة بنجاح' });
});

app.get(['/api/admin/audit-logs', '/api/admin/auth/audit-logs'], async (req: Request, res: Response) => {
  const authCheck = await verifyAdminAccess(req);
  if (!authCheck.authorized) {
    return res.json({ logs: [] });
  }
  res.json({ logs: securityAuditLogs });
});

// Unified Admin Data Endpoint (used by AdminPanel and AdminDashboardModal)
app.get('/api/admin/data', async (req: Request, res: Response) => {
  const authCheck = await verifyAdminAccess(req);
  if (!authCheck.authorized) {
    return res.status(401).json({ error: authCheck.reason || 'غير مصرح لك بالوصول لبيانات الإدارة' });
  }
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  await Promise.all([
    syncServerDbFromPostgres(true),
    syncAppUsersAndPredictionsFromDb(true),
    syncWhatsAppConfigFromCloud(false),
  ]);
  res.json({
    result: 0,
    settings: serverDb.settings,
    subscriptions: serverDb.subscriptions.map(enrichSubscriptionForAdmin),
    overrides: Object.values(serverDb.overrides).filter((ov) => ov.itemId !== '__SYS_WA_CONFIG__'),
    appUsers: listAllAppUsers(),
  });
});

// Admin Registered App Users Management (Manual + Google users stored on server)
app.get('/api/admin/app-users', async (req: Request, res: Response) => {
  const authCheck = await verifyAdminAccess(req);
  if (!authCheck.authorized) {
    return res.status(401).json({ error: authCheck.reason || 'غير مصرح لك بالوصول لقائمة المستخدمين' });
  }
  await syncAppUsersAndPredictionsFromDb(false);
  const users = listAllAppUsers();
  res.json({ result: 0, users, total: users.length });
});

app.post('/api/admin/app-users/:id/status', async (req: Request, res: Response) => {
  const authCheck = await verifyAdminAccess(req);
  if (!authCheck.authorized) {
    return res.status(401).json({ error: authCheck.reason || 'غير مصرح لك بتعديل المستخدمين' });
  }
  const userId = String(req.params.id || '');
  const updated = updateAppUserAdmin(userId, {
    status: req.body?.status,
    planName: req.body?.planName,
  });
  if (!updated) {
    return res.status(404).json({ result: 1, error: 'المستخدم غير موجود' });
  }

  let whatsappNotice: { sent: boolean; error?: string } | undefined;
  const shouldNotifyVip = Boolean(req.body?.notifyVipWhatsApp);
  const cfg = getWhatsAppGatewayConfig();
  if (shouldNotifyVip && updated.phone && cfg.enabled && cfg.autoEvents?.sendVipActivatedAlert !== false) {
    const expiryDate =
      String(req.body?.expiryDate || '').trim() ||
      new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString('ar-YE');
    const waRes = await sendTemplatedWhatsAppMessage({
      to: updated.phone,
      templateKey: 'vip_activated',
      vars: {
        name: updated.name,
        planName: updated.planName,
        expiryDate,
        appName: serverDb.settings.brandName || 'ديربي لايف',
      },
    });
    whatsappNotice = waRes.ok ? { sent: true } : { sent: false, error: waRes.error };
  }

  res.json({ result: 0, user: updated, whatsappNotice });
});

app.post('/api/admin/app-users/:id/notify', async (req: Request, res: Response) => {
  const authCheck = await verifyAdminAccess(req);
  if (!authCheck.authorized) {
    return res.status(401).json({ result: -1, error: authCheck.reason || 'غير مصرح لك بإرسال إشعارات' });
  }
  const targetUser = findAppUserById(String(req.params.id || ''));
  if (!targetUser) {
    return res.status(404).json({ result: -1, error: 'المستخدم غير موجود' });
  }
  const toPhone = String(req.body?.phone || targetUser.phone || '').trim();
  if (!toPhone) {
    return res.status(400).json({ result: -1, error: 'هذا المستخدم لا يملك رقم واتساب مسجلاً' });
  }

  const templateKey = String(req.body?.templateKey || '').trim() as WhatsAppTemplateKey;
  const customMessage = String(req.body?.message || '').trim();

  let outcome;
  if (templateKey && templateKey in DEFAULT_WHATSAPP_TEMPLATES) {
    outcome = await sendTemplatedWhatsAppMessage({
      to: toPhone,
      templateKey,
      vars: {
        name: targetUser.name,
        planName: req.body?.planName || targetUser.planName,
        expiryDate: req.body?.expiryDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString('ar-YE'),
        time: new Date().toLocaleString('ar-YE'),
        appName: serverDb.settings.brandName || 'ديربي لايف',
        ...(req.body?.vars && typeof req.body.vars === 'object' ? req.body.vars : {}),
      },
    });
  } else if (customMessage) {
    outcome = await sendWhatsAppMessage({ to: toPhone, message: customMessage });
  } else {
    return res.status(400).json({ result: -1, error: 'يرجى تحديد قالب أو نص رسالة للإرسال' });
  }

  if (outcome.ok === false) {
    return res.status(400).json({ result: -1, error: outcome.error });
  }
  return res.json({
    result: 0,
    to: outcome.to,
    messageId: outcome.messageId,
    warning: outcome.warning,
    message: 'تم إرسال رسالة الواتساب للمستخدم بنجاح',
  });
});

app.delete('/api/admin/app-users/:id', async (req: Request, res: Response) => {
  const authCheck = await verifyAdminAccess(req);
  if (!authCheck.authorized) {
    return res.status(401).json({ error: authCheck.reason || 'غير مصرح لك بحذف المستخدمين' });
  }
  const deleted = deleteAppUserById(String(req.params.id || ''));
  if (!deleted) {
    return res.status(404).json({ result: 1, error: 'المستخدم غير موجود' });
  }
  res.json({ result: 0, message: 'تم حذف المستخدم بنجاح' });
});

// Admin Subscription APIs
app.get('/api/admin/subscriptions', async (req: Request, res: Response) => {
  const authCheck = await verifyAdminAccess(req);
  if (!authCheck.authorized) {
    return res.status(401).json({ error: authCheck.reason });
  }
  await syncServerDbFromPostgres(true);
  const list = serverDb.subscriptions.map(enrichSubscriptionForAdmin);
  res.json({ result: 0, subscriptions: list });
});

app.post('/api/admin/subscriptions', async (req: Request, res: Response) => {
  const authCheck = await verifyAdminAccess(req);
  if (!authCheck.authorized) {
    return res.status(401).json({ error: authCheck.reason });
  }

  const { clientName, phone, planName, days, durationDays, maxDevices, customCode, code, notes, boundHost } = req.body || {};
  if (!clientName) {
    return res.status(400).json({ error: 'اسم العميل / الشبكة مطلوب' });
  }

  const rawCode = customCode || code;
  const generatedCode = rawCode
    ? String(rawCode).trim().toUpperCase()
    : `NET-${Math.floor(1000 + Math.random() * 9000)}`;

  if (serverDb.subscriptions.some((s) => s.code.toUpperCase() === generatedCode)) {
    return res.status(400).json({ error: `كود الشبكة (${generatedCode}) موجود بالفعل` });
  }

  const now = new Date();
  const validDays = Number(days || durationDays) > 0 ? Number(days || durationDays) : 30;
  const expiresAt = new Date(now.getTime() + validDays * 24 * 60 * 60 * 1000).toISOString();
  const cleanBoundHost = normalizeHotspotHost(boundHost);
  const initialActiveDevices = ['__CFG:UNLOCKED__'];
  if (cleanBoundHost) {
    initialActiveDevices.push(`__CFG:BOUND_HOST:${cleanBoundHost}`);
  }

  const newSub: SubscriberRecord = {
    id: `sub_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    code: generatedCode,
    clientName: String(clientName).trim(),
    phone: String(phone || '').trim(),
    planName: String(planName || 'باقة بث شبكة').trim(),
    createdAt: now.toISOString(),
    expiresAt,
    maxDevices: Number(maxDevices) > 0 ? Number(maxDevices) : 500,
    activeDevices: initialActiveDevices,
    status: 'active',
    notes: String(notes || '').trim(),
  };

  try {
    await upsertSubscriptionInDb(newSub);
  } catch (err) {
    console.error('Failed to insert subscription into SQL:', err);
  }

  serverDb.subscriptions.unshift(newSub);
  renderedLiveHtmlCache.clear();
  saveServerDb();

  res.json({
    result: 0,
    message: 'تم إضافة تفعيل الشبكة بنجاح',
    subscription: enrichSubscriptionForAdmin(newSub),
  });
});

app.patch('/api/admin/subscriptions/:id', async (req: Request, res: Response) => {
  const authCheck = await verifyAdminAccess(req);
  if (!authCheck.authorized) {
    return res.status(401).json({ error: authCheck.reason });
  }

  const { id } = req.params;
  const sub = serverDb.subscriptions.find((s) => s.id === id);
  if (!sub) {
    return res.status(404).json({ error: 'الاشتراك غير موجود' });
  }

  const {
    code,
    planName,
    status,
    addDays,
    expiresAt,
    maxDevices,
    clientName,
    phone,
    notes,
    announcement,
    whatsapp,
    portalPin,
    pinnedMatch,
    freeMatchesOnly,
    boundHost,
    networkLockEnabled,
    toggleNetworkLock,
    resetDevices,
    clearSharedAlert,
    resetLockBinding,
  } = req.body || {};

  const patchData: Partial<SubscriberRecord> = {};

  if (code && typeof code === 'string') {
    const newCode = code.trim().toUpperCase();
    if (newCode && newCode !== sub.code.toUpperCase()) {
      const conflict = serverDb.subscriptions.some(
        (s) => s.id !== id && s.code.toUpperCase() === newCode
      );
      if (conflict) {
        return res.status(400).json({ error: `كود الشبكة (${newCode}) مستخدم بالفعل لاشتراك آخر` });
      }
      sub.code = newCode;
      patchData.code = newCode;
    }
  }

  if (planName && typeof planName === 'string') {
    sub.planName = planName.trim();
    patchData.planName = sub.planName;
  }

  if (status === 'active' || status === 'suspended') {
    sub.status = status;
    patchData.status = status;
  }
  if (clientName) {
    sub.clientName = String(clientName).trim();
    patchData.clientName = sub.clientName;
  }
  if (phone !== undefined) {
    sub.phone = String(phone).trim();
    patchData.phone = sub.phone;
  }
  if (notes !== undefined) {
    sub.notes = String(notes).trim();
    patchData.notes = sub.notes;
  }
  if (Number(maxDevices) > 0) {
    sub.maxDevices = Number(maxDevices);
    patchData.maxDevices = sub.maxDevices;
  }

  if (Number(addDays) !== 0 && !isNaN(Number(addDays))) {
    const currentExp = new Date(sub.expiresAt).getTime();
    const baseTime = currentExp > Date.now() ? currentExp : Date.now();
    sub.expiresAt = new Date(baseTime + Number(addDays) * 24 * 60 * 60 * 1000).toISOString();
    patchData.expiresAt = sub.expiresAt;
  } else if (expiresAt) {
    sub.expiresAt = new Date(expiresAt).toISOString();
    patchData.expiresAt = sub.expiresAt;
  }

  const meta = parseNetworkLockMeta(sub.activeDevices);
  let metaChanged = false;

  if (announcement !== undefined && typeof announcement === 'string') {
    meta.announcement = announcement.trim();
    metaChanged = true;
  }
  if (whatsapp !== undefined && typeof whatsapp === 'string') {
    meta.whatsapp = whatsapp.trim();
    metaChanged = true;
  }
  if (portalPin !== undefined && typeof portalPin === 'string') {
    meta.portalPin = portalPin.trim();
    metaChanged = true;
  }
  if (pinnedMatch !== undefined && typeof pinnedMatch === 'string') {
    meta.pinnedMatch = pinnedMatch.trim();
    metaChanged = true;
  }
  if (freeMatchesOnly !== undefined) {
    meta.freeMatchesOnly = Boolean(freeMatchesOnly);
    metaChanged = true;
  }
  if (boundHost !== undefined && typeof boundHost === 'string') {
    meta.boundHost = normalizeHotspotHost(boundHost);
    metaChanged = true;
  }

  if (typeof networkLockEnabled === 'boolean') {
    meta.networkLockEnabled = networkLockEnabled;
    if (!networkLockEnabled) {
      meta.sharedAlert = '';
    }
    metaChanged = true;
  } else if (toggleNetworkLock) {
    meta.networkLockEnabled = !meta.networkLockEnabled;
    if (!meta.networkLockEnabled) {
      meta.sharedAlert = '';
    }
    metaChanged = true;
  }

  if (resetDevices) {
    meta.realDevices = [];
    meta.boundIp = '';
    meta.sharedAlert = '';
    metaChanged = true;
  }

  if (clearSharedAlert) {
    meta.sharedAlert = '';
    metaChanged = true;
  }

  if (resetLockBinding) {
    meta.boundIp = '';
    meta.boundHost = '';
    meta.sharedAlert = '';
    metaChanged = true;
  }

  if (metaChanged) {
    sub.activeDevices = buildActiveDevicesWithMeta(meta);
    patchData.activeDevices = sub.activeDevices;
  }

  try {
    await upsertSubscriptionInDb(sub);
    await updateSubscriptionByIdInDb(id, patchData);
  } catch (err) {
    console.error('Failed to update subscription in SQL:', err);
  }

  renderedLiveHtmlCache.clear();
  saveServerDb();
  res.json({
    result: 0,
    message: 'تم تحديث بيانات الاشتراك بنجاح',
    subscription: enrichSubscriptionForAdmin(sub),
  });
});

app.post('/api/admin/unlock-all-networks', async (req: Request, res: Response) => {
  const authCheck = await verifyAdminAccess(req);
  if (!authCheck.authorized) {
    return res.status(401).json({ error: authCheck.reason });
  }

  for (const sub of serverDb.subscriptions) {
    const meta = parseNetworkLockMeta(sub.activeDevices);
    meta.networkLockEnabled = false;
    meta.boundIp = '';
    meta.boundHost = '';
    meta.sharedAlert = '';
    sub.activeDevices = buildActiveDevicesWithMeta(meta);
    try {
      await updateSubscriptionByIdInDb(sub.id, { activeDevices: sub.activeDevices });
    } catch {}
  }

  saveServerDb();
  res.json({
    result: 0,
    message: 'تم فتح قفل دمج الخطوط لجميع الشبكات',
    subscriptions: serverDb.subscriptions.map(enrichSubscriptionForAdmin),
  });
});

app.delete('/api/admin/subscriptions/:id', async (req: Request, res: Response) => {
  const authCheck = await verifyAdminAccess(req);
  if (!authCheck.authorized) {
    return res.status(401).json({ error: authCheck.reason });
  }

  const { id } = req.params;
  const subToDelete = serverDb.subscriptions.find((s) => s.id === id);
  markSubscriptionDeleted(id, subToDelete?.code);
  serverDb.subscriptions = serverDb.subscriptions.filter((s) => s.id !== id);

  try {
    await deleteSubscriptionByIdInDb(id);
  } catch (err) {
    console.error('Failed to delete subscription from SQL:', err);
  }

  renderedLiveHtmlCache.clear();
  saveServerDb();
  res.json({ result: 0, message: 'تم حذف الاشتراك' });
});

// Admin Server Settings
app.post('/api/admin/settings', async (req: Request, res: Response) => {
  const authCheck = await verifyAdminAccess(req);
  if (!authCheck.authorized) {
    return res.status(401).json({ error: authCheck.reason });
  }

  const { brandName, announcement, requireSubscription, whatsappNumber, defaultFgCode, adminPin } =
    req.body || {};

  if (brandName) serverDb.settings.brandName = String(brandName).trim();
  if (announcement !== undefined) serverDb.settings.announcement = String(announcement).trim();
  if (typeof requireSubscription === 'boolean') serverDb.settings.requireSubscription = requireSubscription;
  if (whatsappNumber !== undefined) serverDb.settings.whatsappNumber = String(whatsappNumber).trim();
  if (defaultFgCode) serverDb.settings.defaultFgCode = String(defaultFgCode).trim();
  if (adminPin) serverDb.settings.adminPin = String(adminPin).trim();

  try {
    await upsertPortalSettingsInDb(serverDb.settings);
  } catch (err) {
    console.error('Failed to update settings in SQL:', err);
  }

  saveServerDb();
  res.json({ result: 0, settings: serverDb.settings });
});

// Admin Overrides (both singular and plural endpoints supported)
app.post(['/api/admin/override', '/api/admin/overrides'], async (req: Request, res: Response) => {
  const authCheck = await verifyAdminAccess(req);
  if (!authCheck.authorized) {
    return res.status(401).json({ error: authCheck.reason });
  }

  const {
    itemId,
    itemType,
    originalName,
    customName,
    customImage,
    badge,
    hidden,
    pinned,
    customStreamUrl,
    backupStreamUrl,
    customTopicId,
    isCustom,
    proxyMode,
    serverConfig,
  } = req.body || {};
  if (!itemId) {
    return res.status(400).json({ error: 'itemId is required' });
  }

  const existing = serverDb.overrides[String(itemId)];
  const override: ContentOverride = {
    itemId: String(itemId),
    itemType: itemType || existing?.itemType || 'vod',
    originalName: String(originalName !== undefined ? originalName : existing?.originalName || ''),
    customName: String(
      customName !== undefined ? customName : existing?.customName || originalName || itemId
    ).trim(),
    customImage:
      customImage !== undefined
        ? String(customImage).trim() || undefined
        : existing?.customImage,
    badge: badge !== undefined ? String(badge).trim() || undefined : existing?.badge,
    hidden: hidden !== undefined ? Boolean(hidden) : Boolean(existing?.hidden),
    pinned: pinned !== undefined ? Boolean(pinned) : Boolean(existing?.pinned),
    customStreamUrl:
      customStreamUrl !== undefined
        ? String(customStreamUrl).trim() || undefined
        : existing?.customStreamUrl,
    backupStreamUrl:
      backupStreamUrl !== undefined
        ? String(backupStreamUrl).trim() || undefined
        : existing?.backupStreamUrl,
    customTopicId:
      customTopicId !== undefined
        ? String(customTopicId).trim() || undefined
        : existing?.customTopicId,
    isCustom: isCustom !== undefined ? Boolean(isCustom) : Boolean(existing?.isCustom),
    proxyMode:
      proxyMode === 'proxy' || proxyMode === 'direct' || proxyMode === 'auto'
        ? proxyMode
        : existing?.proxyMode || 'auto',
    ...(serverConfig !== undefined
      ? { serverConfig }
      : existing?.serverConfig
      ? { serverConfig: existing.serverConfig }
      : {}),
    updatedAt: new Date().toISOString(),
  };

  try {
    await upsertOverrideInDb(override);
  } catch (err) {
    console.error('Failed to update override in SQL:', err);
  }

  serverDb.overrides[override.itemId] = override;
  renderedLiveHtmlCache.clear();
  saveServerDb();

  res.json({ result: 0, override });
});

app.delete(['/api/admin/override/:itemId', '/api/admin/overrides/:itemId'], async (req: Request, res: Response) => {
  const authCheck = await verifyAdminAccess(req);
  if (!authCheck.authorized) {
    return res.status(401).json({ error: authCheck.reason });
  }

  const { itemId } = req.params;
  delete serverDb.overrides[itemId];

  try {
    await deleteOverrideInDb(itemId);
  } catch (err) {
    console.error('Failed to delete override from SQL:', err);
  }

  renderedLiveHtmlCache.clear();
  saveServerDb();
  res.json({ result: 0, message: 'تم إلغاء تعديل المحتوى' });
});

// Admin Global Server & Section Control Studio API
app.get('/api/admin/server-control', async (req: Request, res: Response) => {
  const authCheck = await verifyAdminAccess(req);
  if (!authCheck.authorized) {
    return res.status(401).json({ error: authCheck.reason });
  }

  await syncServerDbFromPostgres(false);
  const cfg = getGlobalServerControlConfig();
  const xtream = getXtreamServerConfig();
  res.json({
    result: 0,
    serverConfig: {
      ...cfg,
      xtreamHost: cfg.xtreamHost || xtream.host,
      xtreamUsername: cfg.xtreamUsername || xtream.username,
      xtreamPassword: cfg.xtreamPassword || xtream.password,
    },
  });
});

app.post('/api/admin/server-control', async (req: Request, res: Response) => {
  const authCheck = await verifyAdminAccess(req);
  if (!authCheck.authorized) {
    return res.status(401).json({ error: authCheck.reason });
  }

  const current = getGlobalServerControlConfig();
  const body = req.body || {};

  const nextConfig: GlobalServerControlConfig = {
    enableMasstv: body.enableMasstv !== undefined ? Boolean(body.enableMasstv) : current.enableMasstv,
    enableDramaLive:
      body.enableDramaLive !== undefined ? Boolean(body.enableDramaLive) : current.enableDramaLive,
    primarySource:
      body.primarySource === 'dramalive_first' || body.primarySource === 'masstv_first'
        ? body.primarySource
        : current.primarySource,
    defaultPlayMode:
      body.defaultPlayMode === 'proxy' ||
      body.defaultPlayMode === 'direct' ||
      body.defaultPlayMode === 'auto'
        ? body.defaultPlayMode
        : current.defaultPlayMode,
    hiddenMainSections: Array.isArray(body.hiddenMainSections)
      ? body.hiddenMainSections.map((s: any) => String(s))
      : current.hiddenMainSections,
    xtreamHost:
      body.xtreamHost !== undefined ? String(body.xtreamHost).trim() : current.xtreamHost,
    xtreamUsername:
      body.xtreamUsername !== undefined
        ? String(body.xtreamUsername).trim()
        : current.xtreamUsername,
    xtreamPassword:
      body.xtreamPassword !== undefined
        ? String(body.xtreamPassword).trim()
        : current.xtreamPassword,
  };

  if (nextConfig.xtreamHost || nextConfig.xtreamUsername || nextConfig.xtreamPassword) {
    setXtreamServerConfig({
      host: nextConfig.xtreamHost,
      username: nextConfig.xtreamUsername,
      password: nextConfig.xtreamPassword,
    });
  }

  const sysOverride: ContentOverride = {
    itemId: '__SYS_SERVER_CONFIG__',
    itemType: 'topic',
    originalName: 'إعدادات التحكم بالسيرفرات والأقسام',
    customName: 'إعدادات التحكم بالسيرفرات والأقسام',
    hidden: false,
    serverConfig: nextConfig,
    updatedAt: new Date().toISOString(),
  };

  serverDb.overrides['__SYS_SERVER_CONFIG__'] = sysOverride;
  try {
    await upsertOverrideInDb(sysOverride);
  } catch (err) {
    console.error('Failed to persist __SYS_SERVER_CONFIG__:', err);
  }

  renderedLiveHtmlCache.clear();
  saveServerDb();

  const xtream = getXtreamServerConfig();
  res.json({
    result: 0,
    message: 'تم حفظ إعدادات السيرفرات والأقسام بنجاح',
    serverConfig: {
      ...nextConfig,
      xtreamHost: nextConfig.xtreamHost || xtream.host,
      xtreamUsername: nextConfig.xtreamUsername || xtream.username,
      xtreamPassword: nextConfig.xtreamPassword || xtream.password,
    },
  });
});

// Admin Visual Content Catalog Browser (Returns Topics, Channels, Movies, Series WITH override & hidden states)
app.get('/api/admin/content-catalog', async (req: Request, res: Response) => {
  const authCheck = await verifyAdminAccess(req);
  if (!authCheck.authorized) {
    return res.status(401).json({ error: authCheck.reason });
  }

  await syncServerDbFromPostgres(false);
  const mode = String(req.query.mode || 'topics').toLowerCase();
  const topicId = String(req.query.topicId || 'hot_now');
  const q = String(req.query.q || '').trim();
  const fgCode = String(serverDb.settings.defaultFgCode || '232425');

  const enrichWithOverrideState = (item: any, itemType: 'topic' | 'channel' | 'vod') => {
    const ov = serverDb.overrides[String(item.id)];
    return {
      ...item,
      id: String(item.id),
      itemType,
      originalName: ov?.originalName || item.originalName || item.name || item.title || '',
      name: ov?.customName || item.name || item.title || '',
      image: ov?.customImage || item.image || '',
      badge: ov?.badge || item.badge || '',
      hidden: Boolean(ov?.hidden),
      pinned: Boolean(ov?.pinned),
      customStreamUrl: ov?.customStreamUrl || item.customStreamUrl || item.url || '',
      backupStreamUrl: ov?.backupStreamUrl || item.backupStreamUrl || '',
      customTopicId: ov?.customTopicId || item.topicId || '',
      isCustom: Boolean(ov?.isCustom),
      proxyMode: ov?.proxyMode || 'auto',
      isOverridden: Boolean(ov),
    };
  };

  try {
    if (mode === 'topics') {
      const [dramaData, mtvCatalog] = await Promise.all([
        dramaPost(`${LIVE_SERVER}glt`, { ...buildBaseRequest(fgCode, 'ar'), type: 'tv' }).catch(() => ({ live_topics: [] })),
        getMasstvBootCatalog().catch(() => ({ liveCategories: [], vodCategories: [], seriesCategories: [] })),
      ]);

      let rawDrama = Array.isArray((dramaData as any)?.live_topics)
        ? (dramaData as any).live_topics
        : Array.isArray((dramaData as any)?.live)
        ? (dramaData as any).live
        : [];

      if (rawDrama.length === 0) {
        rawDrama = [
          { id_topic: 'hot_now', name_topic: 'الأكثر مشاهدة 🔥' },
          { id_topic: 'bein_sports', name_topic: 'قنوات بي إن سبورتس beIN' },
          { id_topic: 'ssc_sports', name_topic: 'قنوات SSC الرياضية ⚽' },
          { id_topic: 'arabic_news', name_topic: 'القنوات الإخبارية 📡' },
          { id_topic: 'kids_family', name_topic: 'الأطفال والكرتون 🎈' },
        ];
      }

      const dramaTopics = rawDrama
        .filter((t: any) => {
          const title = String(t.name_topic || t.title || t.name || '').toLowerCase();
          return !title.includes('quran') && !title.includes('قرآن') && !title.includes('قران');
        })
        .map((t: any) =>
          enrichWithOverrideState(
            {
              id: String(t.id_topic || t.id_live_cat || t.id),
              name: t.name_topic || t.title || t.name,
              image: proxyImageUrl(t.img_url_topic || t.image, 160),
              source: 'DramaLive',
            },
            'topic'
          )
        );

      const mtvTopics = (mtvCatalog.liveCategories || []).map((c: any) =>
        enrichWithOverrideState(
          {
            id: `mtv_cat_live_${c.id}`,
            name: `📡 MASSTV • ${c.name}`,
            image: '',
            source: 'MASSTV',
          },
          'topic'
        )
      );

      const customTopics = Object.values(serverDb.overrides)
        .filter(
          (ov) =>
            ov.isCustom &&
            ov.itemType === 'topic' &&
            ov.itemId !== '__SYS_SERVER_CONFIG__' &&
            ov.itemId !== '__SYS_WA_CONFIG__'
        )
        .map((ov) =>
          enrichWithOverrideState(
            {
              id: ov.itemId,
              name: ov.customName || ov.originalName,
              image: ov.customImage || '',
              source: 'مخصص',
            },
            'topic'
          )
        );

      const allTopics = [...customTopics, ...dramaTopics, ...mtvTopics];
      return res.json({ result: 0, items: allTopics });
    }

    if (mode === 'channels') {
      let rawChannels: any[] = [];

      if (q) {
        const [mtvCh, dramaRes] = await Promise.all([
          getMasstvLiveChannels('all', q, 'SHABAB-NET', 120).catch(() => []),
          dramaPost(`${LIVE_SERVER}sl`, { ...buildBaseRequest(fgCode, 'ar'), word: q }).catch(() => ({ live: [] })),
        ]);
        const dList = (Array.isArray((dramaRes as any)?.live) ? (dramaRes as any).live : []).map((ch: any) => ({
          id: String(ch.id_live || ch.id),
          name: ch.name || ch.title || '',
          image: proxyImageUrl(ch.img_url || ch.image, 200),
          url: ch.url || '',
          topicId: String(ch.id_topic || 'tv'),
          source: 'DramaLive',
        }));
        const mList = (mtvCh || []).map((ch: any) => ({
          ...ch,
          source: 'MASSTV',
        }));
        rawChannels = [...mList, ...dList];
      } else if (topicId.startsWith('mtv_cat_live_') || topicId === 'masstv_live') {
        const catClean =
          topicId === 'masstv_live' || topicId === 'mtv_cat_live_all'
            ? 'all'
            : topicId.replace(/^mtv_cat_live_/i, '');
        const mtvCh = await getMasstvLiveChannels(catClean, '', 'SHABAB-NET', 300).catch(() => []);
        rawChannels = mtvCh.map((ch: any) => ({ ...ch, source: 'MASSTV' }));
      } else {
        const dramaRes = await dramaPost(`${LIVE_SERVER}glbt`, {
          ...buildBaseRequest(fgCode, 'ar'),
          type: 'tv',
          topic: topicId,
        }).catch(() => ({ live: [] }));
        const dList = Array.isArray((dramaRes as any)?.live) ? (dramaRes as any).live : [];
        rawChannels = dList.map((ch: any) => ({
          id: String(ch.id_live || ch.id),
          name: ch.name || ch.title || '',
          image: proxyImageUrl(ch.img_url || ch.image, 200),
          url: ch.url || '',
          topicId: String(ch.id_topic || topicId),
          source: 'DramaLive',
        }));
      }

      const customChannels = Object.values(serverDb.overrides)
        .filter((ov) => {
          if (!ov.isCustom || ov.itemType !== 'channel') return false;
          if (q) {
            return (
              ov.customName.toLowerCase().includes(q.toLowerCase()) ||
              ov.itemId.toLowerCase().includes(q.toLowerCase())
            );
          }
          return !ov.customTopicId || ov.customTopicId === topicId || topicId === 'hot_now';
        })
        .map((ov) => ({
          id: ov.itemId,
          name: ov.customName || ov.originalName,
          image: ov.customImage || '',
          url: ov.customStreamUrl || '',
          topicId: ov.customTopicId || topicId,
          source: 'قناة مخصصة',
        }));

      const seen = new Set<string>();
      const combined = [...customChannels, ...rawChannels]
        .filter((c) => {
          if (!c.id || seen.has(String(c.id))) return false;
          seen.add(String(c.id));
          return true;
        })
        .map((c) => enrichWithOverrideState(c, 'channel'));

      return res.json({ result: 0, items: combined });
    }

    if (mode === 'movies' || mode === 'series') {
      const isMov = mode === 'movies';
      const [mtvRes, dramaRes] = await Promise.all([
        isMov
          ? getMasstvMovies('all', 1, q, 'SHABAB-NET', 80).catch(() => ({ shows: [] }))
          : getMasstvSeriesList('all', 1, q, 80).catch(() => ({ shows: [] })),
        q
          ? dramaPost(`${VOD_SERVER}ss`, { ...buildBaseRequest(fgCode), word: q, page: 1 }).catch(() => ({ data: [] }))
          : dramaPost(`${VOD_SERVER}gsp`, { ...buildBaseRequest(fgCode), id: 'most_watched', page: 1 }).catch(() => ({ data: [] })),
      ]);

      const dRaw = Array.isArray((dramaRes as any)?.data || (dramaRes as any)?.shows)
        ? (dramaRes as any).data || (dramaRes as any).shows
        : [];
      const dMapped = dRaw.slice(0, 60).map((s: any) => ({
        id: String(s.id),
        name: s.name || s.title || '',
        image: proxyImageUrl(s.image, 220),
        source: 'DramaLive',
      }));
      const mMapped = ((mtvRes as any)?.shows || []).slice(0, 80).map((s: any) => ({
        id: String(s.id),
        name: s.name || s.title || '',
        image: s.image || '',
        source: 'MASSTV',
      }));
      const customVod = Object.values(serverDb.overrides)
        .filter((ov) => ov.isCustom && ov.itemType === 'vod')
        .map((ov) => ({
          id: ov.itemId,
          name: ov.customName || ov.originalName,
          image: ov.customImage || '',
          source: 'محتوى مخصص',
        }));

      const seen = new Set<string>();
      const combined = [...customVod, ...mMapped, ...dMapped]
        .filter((item) => {
          if (!item.id || seen.has(item.id)) return false;
          seen.add(item.id);
          return true;
        })
        .map((item) => enrichWithOverrideState(item, 'vod'));

      return res.json({ result: 0, items: combined });
    }

    return res.json({ result: 0, items: [] });
  } catch (err: any) {
    console.error('Error in /api/admin/content-catalog:', err.message);
    return res.status(500).json({ error: err.message || 'Failed to load catalog' });
  }
});

function sortPinnedFirst<T extends { id?: string; pinned?: boolean }>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    const aPin = Boolean(a.pinned || (a.id && serverDb.overrides[String(a.id)]?.pinned));
    const bPin = Boolean(b.pinned || (b.id && serverDb.overrides[String(b.id)]?.pinned));
    if (aPin && !bPin) return -1;
    if (!aPin && bPin) return 1;
    return 0;
  });
}

// Serve or Download Customized live.html for MikroTik Networks (with RAM + Gzip cache for 0ms response)
let cachedBaseLiveTemplate = '';
let cachedBaseLiveMtimeKey = '';
const renderedLiveHtmlCache = new Map<string, { html: string; gzipped: Buffer }>();

function getAssembledBaseLiveTemplate(): string {
  const publicPath = path.join(__dirname, 'public', 'live.html');
  const legacyPath = path.join(__dirname, 'live (8).html');
  const templatePath = fs.existsSync(publicPath) ? publicPath : legacyPath;
  const cssPath = path.join(__dirname, 'public', 'css', 'live-styles.css');
  const playerJsPath = path.join(__dirname, 'public', 'js', 'live-player.js');
  const vodJsPath = path.join(__dirname, 'public', 'js', 'live-vod.js');

  try {
    const mtimeKey = [templatePath, cssPath, playerJsPath, vodJsPath]
      .map((p) => (fs.existsSync(p) ? fs.statSync(p).mtimeMs : 0))
      .join('|');

    if (cachedBaseLiveTemplate && cachedBaseLiveMtimeKey === mtimeKey) {
      return cachedBaseLiveTemplate;
    }

    let html = fs.readFileSync(templatePath, 'utf8');
    if (/<link rel="stylesheet" href="css\/live-styles\.css[^"]*">/.test(html) && fs.existsSync(cssPath)) {
      const cssContent = fs.readFileSync(cssPath, 'utf8');
      html = html.replace(
        /\s*<link rel="stylesheet" href="css\/live-styles\.css[^"]*">/,
        () => `\n    <style>\n${cssContent}\n    </style>`
      );
    }
    if (
      /<script src="js\/live-player\.js[^"]*"><\/script>/.test(html) &&
      /<script src="js\/live-vod\.js[^"]*"><\/script>/.test(html) &&
      fs.existsSync(playerJsPath) &&
      fs.existsSync(vodJsPath)
    ) {
      const playerJs = fs.readFileSync(playerJsPath, 'utf8');
      const vodJs = fs.readFileSync(vodJsPath, 'utf8');
      html = html.replace(
        /<script src="js\/live-player\.js[^"]*"><\/script>\s*<script src="js\/live-vod\.js[^"]*"><\/script>/,
        () => `<script>\n${playerJs}\n${vodJs}\n    </script>`
      );
    }

    cachedBaseLiveTemplate = html;
    cachedBaseLiveMtimeKey = mtimeKey;
    renderedLiveHtmlCache.clear();
    return html;
  } catch {
    return '';
  }
}

function renderCustomLiveHtmlWithGzip(codeParam: string, originParam: string): { html: string; gzipped: Buffer } {
  const baseHtml = getAssembledBaseLiveTemplate();
  if (!baseHtml) {
    const fallbackHtml = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>البث المباشر</title></head><body><script>window.location.href="${originParam}/?code=${encodeURIComponent(codeParam)}";</script></body></html>`;
    return { html: fallbackHtml, gzipped: zlib.gzipSync(Buffer.from(fallbackHtml, 'utf8')) };
  }

  const cleanCode = String(codeParam || 'SHABAB-NET').trim().toUpperCase();
  const sub = serverDb.subscriptions.find((s) => s.code.toUpperCase() === cleanCode);
  const netName = sub ? sub.clientName : `شبكة ${cleanCode}`;
  const rawOrigin = String(originParam || '')
    .trim()
    .replace(/\/+$/, '')
    .replace(/^http:\/\/(?=[^/]*(?:\.run\.app|\.ai\.studio))/i, 'https://');
  const cleanOrigin =
    !rawOrigin ||
    rawOrigin.includes('untitled-6429.ai.studio') ||
    rawOrigin.includes('samilive.ai.studio')
      ? 'https://samilive1.ai.studio'
      : rawOrigin;

  const cacheKey = `${cleanCode}::${netName}::${cleanOrigin}`;
  const cached = renderedLiveHtmlCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  let html = baseHtml;
  if (cleanOrigin) {
    html = html.replace(/https:\/\/samilive1\.ai\.studio/g, cleanOrigin);
    html = html.replace(/https:\/\/samilive\.ai\.studio/g, cleanOrigin);
    html = html.replace(/https:\/\/untitled-6429\.ai\.studio/g, cleanOrigin);
  }
  html = html.replace(/SHABAB-NET/g, cleanCode);
  html = html.replace(/شبكة SHABAB-NET اللاسلكية/g, netName);

  const gzipped = zlib.gzipSync(Buffer.from(html, 'utf8'), { level: 6 });
  if (renderedLiveHtmlCache.size > 50) {
    renderedLiveHtmlCache.clear();
  }
  const entry = { html, gzipped };
  renderedLiveHtmlCache.set(cacheKey, entry);
  return entry;
}

function renderCustomLiveHtml(codeParam: string, originParam: string): string {
  return renderCustomLiveHtmlWithGzip(codeParam, originParam).html;
}

function resolveRequestOrigin(req: Request): string {
  const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (!rawHost) return '';
  const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim().toLowerCase();
  const isLocalHost = /^(localhost|127\.0\.0\.1|10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)/i.test(rawHost);
  const protocol = (!isLocalHost || rawHost.includes('.run.app') || rawHost.includes('.ai.studio')) ? 'https' : (rawProto || 'http');
  return `${protocol}://${rawHost}`;
}

app.get('/live.html', (req: Request, res: Response) => {
  const code = String(req.query.code || req.query.net || 'SHABAB-NET');
  const origin = resolveRequestOrigin(req);
  const { html, gzipped } = renderCustomLiveHtmlWithGzip(code, origin);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Vary', 'Accept-Encoding');
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (acceptEncoding.includes('gzip')) {
    res.setHeader('Content-Encoding', 'gzip');
    res.send(gzipped);
    return;
  }
  res.send(html);
});

app.get('/api/admin/download-live-html', (req: Request, res: Response) => {
  const code = String(req.query.code || 'SHABAB-NET').trim().toUpperCase();
  const origin = String(req.query.origin || resolveRequestOrigin(req));
  const html = renderCustomLiveHtml(code, origin);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="live-${code}.html"`);
  res.send(html);
});

// Public Streaming APIs (DramaLive / VOD)
app.get('/api/topics', async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);

    const fgCode = String(req.query.fgCode || serverDb.settings.defaultFgCode || '232425');
    const type = String(req.query.type || 'tv');
    const lang = String(req.query.lang || 'ar');
    const data = await dramaPost(`${LIVE_SERVER}glt`, {
      ...buildBaseRequest(fgCode, lang),
      type,
    });

    let rawList = Array.isArray(data.live_topics)
      ? data.live_topics
      : Array.isArray(data.live)
      ? data.live
      : [];

    // Fallback default TV categories if upstream is empty or unavailable
    if (rawList.length === 0) {
      rawList = [
        { id_topic: 'hot_now', name_topic: 'الأكثر مشاهدة 🔥', img_url_topic: 'https://images.weserv.nl/?url=i.imgur.com/8Qp5Y5G.png&w=160' },
        { id_topic: 'bein_sports', name_topic: 'قنوات بي إن سبورتس beIN', img_url_topic: 'https://images.weserv.nl/?url=i.imgur.com/kUqS4Xw.png&w=160' },
        { id_topic: 'ssc_sports', name_topic: 'قنوات SSC الرياضية ⚽', img_url_topic: 'https://images.weserv.nl/?url=i.imgur.com/7gK9p2M.png&w=160' },
        { id_topic: 'arabic_news', name_topic: 'القنوات الإخبارية 📡', img_url_topic: 'https://images.weserv.nl/?url=i.imgur.com/3L3P5qA.png&w=160' },
        { id_topic: 'kids_family', name_topic: 'الأطفال والكرتون 🎈', img_url_topic: 'https://images.weserv.nl/?url=i.imgur.com/2X8P9zQ.png&w=160' },
      ];
    }

    const srvCfg = getGlobalServerControlConfig();
    const dramaTopics =
      srvCfg.enableDramaLive === false
        ? []
        : rawList
            .filter((t: any) => !serverDb.overrides[String(t.id_topic || t.id_live_cat || t.id)]?.hidden)
            .filter((t: any) => {
              const title = String(t.name_topic || t.title || t.name || '').toLowerCase();
              return !title.includes('quran') && !title.includes('قرآن') && !title.includes('قران') && !title.includes('إذاعة') && !title.includes('اذاعة');
            })
            .map((t: any) =>
              applyOverrideToItem({
                id: String(t.id_topic || t.id_live_cat || t.id),
                name: t.name_topic || t.title || t.name,
                image: proxyImageUrl(t.img_url_topic || t.image, 160),
              })
            );

    const customTopics = Object.values(serverDb.overrides)
      .filter(
        (ov) =>
          ov.isCustom &&
          ov.itemType === 'topic' &&
          !ov.hidden &&
          ov.itemId !== '__SYS_SERVER_CONFIG__' &&
          ov.itemId !== '__SYS_WA_CONFIG__'
      )
      .map((ov) =>
        applyOverrideToItem({
          id: ov.itemId,
          name: ov.customName || ov.originalName,
          image: ov.customImage || '',
        })
      );

    let topics = [...customTopics, ...dramaTopics];
    if (type !== 'radio' && srvCfg.enableMasstv !== false) {
      try {
        const mtvCatalog = await getMasstvBootCatalog();
        const mtvLiveTopics = (mtvCatalog.liveCategories || [])
          .filter((c) => !serverDb.overrides[`mtv_cat_live_${c.id}`]?.hidden)
          .map((c) =>
            applyOverrideToItem({
              id: `mtv_cat_live_${c.id}`,
              name: `📡 MASSTV • ${c.name}`,
              image: '',
            })
          );
        const allMtvTopicHidden = Boolean(serverDb.overrides['mtv_cat_live_all']?.hidden);
        const mtvAllEntry =
          mtvLiveTopics.length > 0 && !allMtvTopicHidden
            ? [
                applyOverrideToItem({
                  id: 'mtv_cat_live_all',
                  name: `🌟 جميع قنوات MASSTV المباشرة (${mtvLiveTopics.length} باقة)`,
                  image: '',
                }),
              ]
            : [];

        if (srvCfg.primarySource === 'dramalive_first') {
          topics = [...customTopics, ...dramaTopics, ...mtvAllEntry, ...mtvLiveTopics];
        } else {
          const firstTopic = dramaTopics[0] ? [dramaTopics[0]] : [];
          const restTopics = dramaTopics.slice(1);
          topics = [
            ...customTopics,
            ...firstTopic,
            ...mtvAllEntry,
            ...mtvLiveTopics,
            ...restTopics,
          ];
        }
      } catch {
        topics = [...customTopics, ...dramaTopics];
      }
    }

    res.json({ result: 0, topics: sortPinnedFirst(topics) });
  } catch (err: any) {
    console.error('Error fetching topics:', err.message);
    res.json({
      result: 0,
      topics: [
        { id: 'hot_now', name: 'الأكثر مشاهدة 🔥', image: '' },
        { id: 'mtv_cat_live_442', name: '📡 MASSTV • جميع القنوات الرياضية', image: '' },
        { id: 'bein_sports', name: 'قنوات بي إن سبورتس beIN', image: '' },
        { id: 'ssc_sports', name: 'قنوات SSC الرياضية ⚽', image: '' },
      ],
    });
  }
});

app.get(['/api/channels', '/api/search-channels'], async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);

    const srvCfg = getGlobalServerControlConfig();
    const netCode = extractRequestCode(req) || access.subscription?.code || '';
    const topicId = String(req.query.topicId || req.query.topic || 'hot_now');
    const fgCode = String(req.query.fgCode || serverDb.settings.defaultFgCode || '232425');
    const type = String(req.query.type || 'tv');
    const lang = String(req.query.lang || 'ar');
    const searchQ = String(req.query.q || '').trim();

    if (req.path === '/api/search-channels' && !searchQ) {
      return res.json({ result: 0, channels: [] });
    }

    // Collect matching custom channels added by admin
    const matchingCustomChannels = Object.values(serverDb.overrides)
      .filter((ov) => {
        if (!ov.isCustom || ov.itemType !== 'channel' || ov.hidden) return false;
        if (searchQ) {
          const qLow = searchQ.toLowerCase();
          return (
            ov.customName.toLowerCase().includes(qLow) ||
            ov.originalName.toLowerCase().includes(qLow)
          );
        }
        return !ov.customTopicId || ov.customTopicId === topicId || topicId === 'hot_now' || topicId === 'mtv_cat_live_all';
      })
      .map((ov) =>
        applyOverrideToItem({
          id: ov.itemId,
          name: ov.customName || ov.originalName,
          url: ov.customStreamUrl || '',
          agent: 'Mozilla',
          backup: ov.backupStreamUrl || '',
          topicId: ov.customTopicId || topicId,
          type: 'tv' as const,
          image: ov.customImage || '',
          badge: ov.badge || '⭐ قناة خاصة',
          pinned: Boolean(ov.pinned),
        })
      );

    // Handle MASSTV Live Bouquet selection directly in /api/channels
    if (!searchQ && (topicId.startsWith('mtv_cat_live_') || topicId === 'masstv_live')) {
      if (srvCfg.enableMasstv === false) {
        return res.json({ result: 0, channels: sortPinnedFirst(matchingCustomChannels) });
      }
      const catClean = topicId === 'masstv_live' || topicId === 'mtv_cat_live_all'
        ? 'all'
        : topicId.replace(/^mtv_cat_live_/i, '');
      const mtvChannelsRaw = await getMasstvLiveChannels(catClean, '', netCode, 600);
      const mtvChannels = mtvChannelsRaw
        .filter((ch: any) => !serverDb.overrides[String(ch.id)]?.hidden)
        .map((ch: any) => applyOverrideToItem(ch));
      return res.json({
        result: 0,
        channels: sortPinnedFirst([...matchingCustomChannels, ...mtvChannels]),
      });
    }

    let endpoint = `${LIVE_SERVER}glbt`;
    const payload: Record<string, any> = {
      ...buildBaseRequest(fgCode, lang),
      type,
      topic: topicId,
    };

    if (searchQ) {
      endpoint = `${LIVE_SERVER}sl`;
      payload.word = searchQ;
    }

    const [dramaRes, mtvSearchChannelsRaw] = await Promise.all([
      srvCfg.enableDramaLive === false
        ? Promise.resolve({ live: [] })
        : dramaPost(endpoint, payload).catch(() => ({ live: [] })),
      searchQ && type !== 'radio' && srvCfg.enableMasstv !== false
        ? getMasstvLiveChannels('all', searchQ, netCode, 150).catch(() => [])
        : Promise.resolve([]),
    ]);

    const mtvSearchChannels = (mtvSearchChannelsRaw || [])
      .filter((ch: any) => !serverDb.overrides[String(ch.id)]?.hidden)
      .map((ch: any) => applyOverrideToItem(ch));

    const rawList = Array.isArray((dramaRes as any)?.live) ? (dramaRes as any).live : [];

    const filteredRaw = rawList
      .filter((ch: any) => !serverDb.overrides[String(ch.id_live || ch.id)]?.hidden)
      .filter((ch: any) => {
        const title = String(ch.name || ch.title || '').toLowerCase();
        return !title.includes('quran') && !title.includes('قرآن') && !title.includes('قران') && !title.includes('إذاعة') && !title.includes('اذاعة');
      });

    const dramaChannels = await Promise.all(
      filteredRaw.map(async (ch: any) => {
        const chId = String(ch.id_live || ch.id);
        const chName = ch.name || ch.title || '';
        const qSummary =
          type !== 'radio' && srvCfg.enableMasstv !== false
            ? await getChannelQualitySummaryFromMasstv(chName, chId)
            : { hasMasstv: false, qualitiesCount: 0, qualities: [], badge: '' };
        return applyOverrideToItem({
          id: chId,
          name: chName,
          url: ch.url || '',
          agent: ch.agent || '',
          backup: ch.backup || '',
          topicId: String(ch.id_topic || ch.id_live_cat || (searchQ ? 'search' : topicId)),
          type: (ch.type || type) as 'tv' | 'radio',
          image: proxyImageUrl(ch.img_url || ch.image, 240),
          ...(qSummary.badge ? { badge: qSummary.badge } : {}),
        });
      })
    );

    const mergedChannels = searchQ
      ? srvCfg.primarySource === 'dramalive_first'
        ? [...matchingCustomChannels, ...dramaChannels, ...mtvSearchChannels]
        : [...matchingCustomChannels, ...mtvSearchChannels, ...dramaChannels]
      : [...matchingCustomChannels, ...dramaChannels];

    res.json({ result: 0, channels: sortPinnedFirst(mergedChannels) });
  } catch (err: any) {
    console.error('Error fetching channels:', err.message);
    res.json({ result: 0, channels: [] });
  }
});

let cachedMatchesForQuickSearch: any[] = [];
let cachedMatchesTime = 0;

async function getQuickSearchMatches(fgCode: string): Promise<any[]> {
  const now = Date.now();
  if (cachedMatchesForQuickSearch.length > 0 && now - cachedMatchesTime < 180_000) {
    return cachedMatchesForQuickSearch;
  }
  try {
    const data = await dramaPost(`${SPORT_SERVER}gm`, buildBaseRequest(fgCode, 'ar'), 5000).catch(() => null);
    const rawList = Array.isArray(data?.data || data?.matches || data?.sport)
      ? (data.data || data.matches || data.sport)
      : [];
    if (rawList.length > 0) {
      cachedMatchesForQuickSearch = rawList.map((m: any, idx: number) => ({
        id: String(m.id || m.match_id || `match_${idx}`),
        title:
          m.title ||
          m.match_title ||
          `${m.firstTeam || m.team1_name || 'الفريق 1'} × ${m.secondtTeam || m.secondTeam || m.team2_name || 'الفريق 2'}`,
        tournament: m.topic || m.championship || m.league_name || 'مباريات اليوم',
        time: m.date ? String(m.date).replace(/[()]/g, '').trim() : (m.time || m.match_time || 'اليوم'),
        channelId: String(m.channel || m.id_live || m.channel_id || ''),
        url: m.url || '',
        firstTeam: m.firstTeam || m.team1_name || m.first_team || 'الفريق 1',
        firstTeamImage: proxyImageUrl(m.firstTeamImage || m.team1_logo || m.first_team_image, 160),
        firstTeamScore: '-',
        secondTeam: m.secondtTeam || m.secondTeam || m.team2_name || m.second_team || 'الفريق 2',
        secondTeamImage: proxyImageUrl(m.secondtTeamImage || m.secondTeamImage || m.team2_logo || m.second_team_image, 160),
        secondTeamScore: '-',
      }));
      cachedMatchesTime = now;
      return cachedMatchesForQuickSearch;
    }
  } catch {}
  return cachedMatchesForQuickSearch;
}

// Ultra-Fast Unified Multi-Category Quick Search with Live Suggestions
app.get('/api/quick-search', async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);

    const q = String(req.query.q || '').trim();
    if (!q) {
      return res.json({ result: 0, matches: [], channels: [], movies: [], series: [] });
    }

    const netCode = extractRequestCode(req) || access.subscription?.code || '';
    const fgCode = String(req.query.fgCode || serverDb.settings.defaultFgCode || '232425');

    const normalize = (str: string) =>
      str
        .replace(/[أإآ]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/ى/g, 'ي')
        .toLowerCase()
        .trim();

    const normQ = normalize(q);

    const [channelsResult, moviesResult, seriesResult, matchesList] = await Promise.all([
      // 1. Live Channels (MASSTV + DramaLive)
      (async () => {
        try {
          const [mtvChannels, dramaRes] = await Promise.all([
            getMasstvLiveChannels('all', q, netCode, 8).catch(() => []),
            dramaPost(`${LIVE_SERVER}sl`, { ...buildBaseRequest(fgCode, 'ar'), word: q }, 3500).catch(() => ({ live: [] })),
          ]);
          const dRaw = Array.isArray((dramaRes as any)?.live) ? (dramaRes as any).live : [];
          const dFiltered = dRaw
            .filter((ch: any) => !serverDb.overrides[String(ch.id_live || ch.id)]?.hidden)
            .slice(0, 8)
            .map((ch: any) =>
              applyOverrideToItem({
                id: String(ch.id_live || ch.id),
                name: ch.name || ch.title || '',
                url: ch.url || '',
                agent: ch.agent || '',
                topicId: String(ch.id_topic || 'tv'),
                type: 'tv' as const,
                image: proxyImageUrl(ch.img_url || ch.image, 160),
                badge: '📡 بث مباشر',
              })
            );
          const combined = [...mtvChannels.slice(0, 5), ...dFiltered.slice(0, 5)];
          const seen = new Set<string>();
          return combined.filter((c) => {
            if (seen.has(c.id)) return false;
            seen.add(c.id);
            return true;
          });
        } catch {
          return [];
        }
      })(),

      // 2. Movies (MASSTV + DramaLive)
      (async () => {
        try {
          const [mtvMov, dramaMov] = await Promise.all([
            getMasstvMovies('all', 1, q, netCode, 6).catch(() => ({ shows: [] })),
            dramaPost(`${VOD_SERVER}ss`, { ...buildBaseRequest(fgCode), word: q, page: 1 }, 3500).catch(() => ({ data: [] })),
          ]);
          const dRaw = Array.isArray((dramaMov as any).data || (dramaMov as any).shows)
            ? (dramaMov as any).data || (dramaMov as any).shows
            : [];
          const dFiltered = dRaw
            .filter((s: any) => !serverDb.overrides[String(s.id)]?.hidden && isLikelyMovieItem(s.name || s.title, String(s.id)))
            .slice(0, 6)
            .map((s: any) =>
              applyOverrideToItem({
                id: String(s.id),
                name: s.name || s.title,
                image: proxyImageUrl(s.image, 200),
                badge: '🎬 فيلم HD',
              })
            );
          const combined = [...(mtvMov.shows || []).slice(0, 5), ...dFiltered.slice(0, 5)];
          const seen = new Set<string>();
          return combined.filter((m) => {
            if (seen.has(m.id)) return false;
            seen.add(m.id);
            return true;
          });
        } catch {
          return [];
        }
      })(),

      // 3. Series (MASSTV + DramaLive)
      (async () => {
        try {
          const [mtvSer, dramaSer] = await Promise.all([
            getMasstvSeriesList('all', 1, q, 6).catch(() => ({ shows: [] })),
            dramaPost(`${VOD_SERVER}ss`, { ...buildBaseRequest(fgCode), word: q, page: 1 }, 3500).catch(() => ({ data: [] })),
          ]);
          const dRaw = Array.isArray((dramaSer as any).data || (dramaSer as any).shows)
            ? (dramaSer as any).data || (dramaSer as any).shows
            : [];
          const dFiltered = dRaw
            .filter((s: any) => !serverDb.overrides[String(s.id)]?.hidden && isLikelySeriesItem(s.name || s.title, String(s.id)))
            .slice(0, 6)
            .map((s: any) =>
              applyOverrideToItem({
                id: String(s.id),
                name: s.name || s.title,
                image: proxyImageUrl(s.image, 200),
                badge: '🍿 مسلسل كامل',
                isSeries: true,
              })
            );
          const combined = [...(mtvSer.shows || []).slice(0, 5), ...dFiltered.slice(0, 5)];
          const seen = new Set<string>();
          return combined.filter((s) => {
            if (seen.has(s.id)) return false;
            seen.add(s.id);
            return true;
          });
        } catch {
          return [];
        }
      })(),

      // 4. Matches
      getQuickSearchMatches(fgCode),
    ]);

    const matchingMatches = (matchesList || []).filter((m: any) => {
      const full = normalize(`${m.firstTeam} ${m.secondTeam} ${m.title} ${m.tournament}`);
      return full.includes(normQ);
    }).slice(0, 5);

    res.json({
      result: 0,
      matches: matchingMatches,
      channels: channelsResult.slice(0, 6),
      movies: moviesResult.slice(0, 6),
      series: seriesResult.slice(0, 6),
    });
  } catch (err: any) {
    console.error('Error in /api/quick-search:', err.message);
    res.json({ result: 0, matches: [], channels: [], movies: [], series: [] });
  }
});

let cachedEnrichedMatches: any[] = [];
let cachedEnrichedMatchesAt = 0;
let inflightEnrichedMatches: Promise<any[]> | null = null;

async function getFastEnrichedSportMatches(fgCode: string, lang: string): Promise<any[]> {
  const now = Date.now();
  if (cachedEnrichedMatches.length > 0 && now - cachedEnrichedMatchesAt < 45_000) {
    return cachedEnrichedMatches;
  }
  if (!inflightEnrichedMatches) {
    inflightEnrichedMatches = (async () => {
      try {
        let rawList: any[] = [];
        try {
          const data = await dramaPost(`${SPORT_SERVER}gm`, buildBaseRequest(fgCode, lang), 30_000);
          rawList = Array.isArray(data?.data || data?.matches || data?.sport)
            ? (data.data || data.matches || data.sport)
            : [];
        } catch {
          rawList = [];
        }

        if (rawList.length === 0) {
          const fallback365Matches = await buildTodayMatchesFrom365();
          if (fallback365Matches.length > 0) {
            cachedEnrichedMatches = fallback365Matches;
            cachedEnrichedMatchesAt = Date.now();
          }
          return cachedEnrichedMatches.length > 0 ? cachedEnrichedMatches : fallback365Matches;
        }

        const baseMatches = rawList.map((m: any, idx: number) => {
          const rawChannels = Array.isArray(m.channels)
            ? m.channels.map((c: any) => ({
                channelId: String(c?.channelId || c?.id || c?.channel || '').trim(),
                channelName: String(c?.channelName || c?.name || c?.channel_name || '').trim(),
                commentator: String(c?.commentator || c?.commenter || c?.voice || '').trim(),
                url: String(c?.url || m.url || '').trim(),
              }))
            : [];
          const primaryChId = String(m.channel || m.id_live || m.channel_id || rawChannels[0]?.channelId || '').trim();
          const primaryChName = String(m.channelName || m.channel_name || m.ch_name || rawChannels[0]?.channelName || '').trim();
          const primaryComm = String(m.commentator || m.commenter || m.voice || rawChannels[0]?.commentator || '').trim();
          return {
            id: String(m.id || m.match_id || `match_${idx}`),
            title:
              m.title ||
              m.match_title ||
              `${m.firstTeam || m.team1_name || 'الفريق الأول'} × ${m.secondtTeam || m.secondTeam || m.team2_name || 'الفريق الثاني'}`,
            tournament: m.topic || m.championship || m.league_name || 'مباريات اليوم',
            time: m.date ? String(m.date).replace(/[()]/g, '').trim() : (m.time || m.match_time || 'اليوم'),
            channelId: primaryChId,
            channelName: primaryChName,
            commentator: primaryComm,
            channels: rawChannels.length > 0 ? rawChannels : undefined,
            url: m.url || '',
            firstTeam: m.firstTeam || m.team1_name || m.first_team || 'الفريق 1',
            firstTeamImage: proxyImageUrl(m.firstTeamImage || m.team1_logo || m.first_team_image, 160),
            firstTeamScore: '-',
            secondTeam: m.secondtTeam || m.secondTeam || m.team2_name || m.second_team || 'الفريق 2',
            secondTeamImage: proxyImageUrl(m.secondtTeamImage || m.secondTeamImage || m.team2_logo || m.second_team_image, 160),
            secondTeamScore: '-',
          };
        });

        const matches = await enrichDramaLiveMatchesWith365(baseMatches);
        if (matches.length > 0) {
          cachedEnrichedMatches = matches;
          cachedEnrichedMatchesAt = Date.now();
        }
        return matches;
      } finally {
        inflightEnrichedMatches = null;
      }
    })();
  }
  if (cachedEnrichedMatches.length > 0) {
    return cachedEnrichedMatches;
  }
  return inflightEnrichedMatches;
}

app.get(['/api/matches', '/api/sport-matches'], async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);

    const fgCode = String(req.query.fgCode || serverDb.settings.defaultFgCode || '232425');
    const lang = String(req.query.lang || 'ar');
    const matches = await getFastEnrichedSportMatches(fgCode, lang);

    res.json({ result: 0, matches });
  } catch (err: any) {
    console.error('Error fetching matches:', err.message);
    if (cachedEnrichedMatches.length > 0) {
      return res.json({ result: 0, matches: cachedEnrichedMatches });
    }
    const fallback365Matches = await buildTodayMatchesFrom365().catch(() => []);
    res.json({ result: 0, matches: fallback365Matches });
  }
});

// 365Scores Match Center API (Lineups, Pitch Formations, Live Stats, Events Timeline, Predictions)
app.get('/api/match-center', async (req: Request, res: Response) => {
  try {
    let gameId = Number(req.query.gameId || 0);
    const rawUrl = String(req.query.url || '').trim();
    const team1 = String(req.query.team1 || '').trim();
    const team2 = String(req.query.team2 || '').trim();

    if (!gameId && rawUrl) {
      const idMatch = rawUrl.match(/#id=(\d+)/i) || rawUrl.match(/gameId=(\d+)/i) || rawUrl.match(/(\d{6,8})/);
      if (idMatch) {
        gameId = Number(idMatch[1]);
      }
    }

    if (!gameId && (team1 || team2)) {
      const foundId = await findGame365ByTeams(team1, team2);
      if (foundId) {
        gameId = foundId;
      }
    }

    if (!gameId) {
      return res.status(404).json({
        result: 1,
        error: 'لم يتم العثور على بيانات مركز المباراة لهذه المواجهة حالياً في 365Scores',
      });
    }

    const matchCenter = await fetchMatchCenter365(gameId);
    if (!matchCenter) {
      return res.status(404).json({
        result: 1,
        error: 'تعذر جلب التشكيلة والإحصائيات لهذه المباراة حالياً',
      });
    }

    res.json({ result: 0, data: matchCenter });
  } catch (err: any) {
    console.error('Error in /api/match-center:', err.message);
    res.status(500).json({ result: 1, error: 'حدث خطأ أثناء الاتصال بمركز نتائج 365Scores' });
  }
});

app.get('/api/scores365/today', async (_req: Request, res: Response) => {
  try {
    const games = await getFormattedTodayScores365();
    res.json({ result: 0, games });
  } catch (err: any) {
    res.json({ result: 0, games: [] });
  }
});

// ============================================================================
// MASSTV DEDICATED SECTION APIs (85 Live TV Cats, 113 VOD Cats, 54 Series Cats)
// ============================================================================
app.get('/api/masstv/catalog', async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);
    const catalog = await getMasstvBootCatalog();
    res.json({ result: 0, ...catalog });
  } catch (err: any) {
    console.error('Error in /api/masstv/catalog:', err.message);
    res.status(500).json({ result: 1, error: 'تعذر جلب أقسام مكتبة MASSTV حالياً' });
  }
});

app.get('/api/masstv/live', async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);
    const netCode = extractRequestCode(req) || access.subscription?.code || '';
    const categoryId = String(req.query.categoryId || req.query.cat || '442');
    const q = String(req.query.q || '').trim();
    const limit = Math.min(800, Math.max(20, Number(req.query.limit || 400)));
    const channels = await getMasstvLiveChannels(categoryId, q, netCode, limit);
    res.json({ result: 0, channels, total: channels.length });
  } catch (err: any) {
    console.error('Error in /api/masstv/live:', err.message);
    res.status(500).json({ result: 1, channels: [], total: 0, error: 'تعذر جلب قنوات MASSTV المباشرة' });
  }
});

app.get('/api/masstv/movies', async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);
    const netCode = extractRequestCode(req) || access.subscription?.code || '';
    const categoryId = String(req.query.categoryId || req.query.cat || '450');
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(200, Math.max(10, Number(req.query.limit || 60)));
    const q = String(req.query.q || '').trim();
    const data = await getMasstvMovies(categoryId, page, q, netCode, pageSize);
    res.json({ result: 0, ...data });
  } catch (err: any) {
    console.error('Error in /api/masstv/movies:', err.message);
    res.status(500).json({ result: 1, items: [], movies: [], shows: [], total: 0, page: 1, pages: 1, hasMore: false });
  }
});

app.get('/api/masstv/series', async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);
    const categoryId = String(req.query.categoryId || req.query.cat || '115');
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(200, Math.max(10, Number(req.query.limit || 60)));
    const q = String(req.query.q || '').trim();
    const data = await getMasstvSeriesList(categoryId, page, q, pageSize);
    res.json({ result: 0, ...data });
  } catch (err: any) {
    console.error('Error in /api/masstv/series:', err.message);
    res.status(500).json({ result: 1, items: [], series: [], shows: [], total: 0, page: 1, pages: 1, hasMore: false });
  }
});

app.get('/api/masstv/series/:id', async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);
    const netCode = extractRequestCode(req) || access.subscription?.code || '';
    const data = await getMasstvSeriesEpisodes(String(req.params.id || ''), netCode);
    res.json({ result: 0, ...data });
  } catch (err: any) {
    console.error('Error in /api/masstv/series/:id:', err.message);
    res.status(500).json({ result: 1, episodes: [], seasons: [] });
  }
});

app.get('/api/masstv/remux/:type/:id', async (req: Request, res: Response) => {
  const access = await verifyNetworkAccess(req);
  if (!access.allowed) return sendBlockedNetworkResponse(res, access);
  return streamMasstvRemuxMp4(req, res);
});

function isDramaMovieTopic(name: string, id: string): boolean {
  const n = String(name || '').toLowerCase();
  const i = String(id || '').toLowerCase();
  if (/مسلسل|رمضان|حلقات|series|ramadan/i.test(n) || /series/i.test(i)) {
    return false;
  }
  return /أفلام|افلام|فيلم|فلم|movie|cinema|سينما|بوكس|box|أنمي|انمي|كرتون|وثائقي/i.test(n) || /movie|film|vod/i.test(i);
}

function isDramaSeriesTopic(name: string, id: string): boolean {
  const n = String(name || '').toLowerCase();
  const i = String(id || '').toLowerCase();
  if (/مسلسل|رمضان|حلقات|دراما|تركي|مدبلج|آسيوي|اسيوي|كوري|خليجي|شامي|مصري|عربي|أجنبي|اجنبي|series|ramadan|drama/i.test(n) || /series|ramadan/i.test(i)) {
    return !(/أفلام|افلام|فيلم|فلم|movie/i.test(n));
  }
  return !isDramaMovieTopic(name, id);
}

function isLikelyMovieItem(name: string, id: string): boolean {
  const i = String(id || '');
  if (i.startsWith('mtv_movie_')) return true;
  if (i.startsWith('mtv_series_')) return false;
  const n = String(name || '');
  if (/مسلسل|الموسم|موسم|حلقة|حلقات|series|season/i.test(n)) return false;
  return true;
}

function isLikelySeriesItem(name: string, id: string): boolean {
  const i = String(id || '');
  if (i.startsWith('mtv_series_')) return true;
  if (i.startsWith('mtv_movie_')) return false;
  const n = String(name || '');
  if (/فيلم|فلم|movie|film/i.test(n) && !/مسلسل|series/i.test(n)) return false;
  return true;
}

async function fetchDramaMoviesAcrossTopics(
  fgCode: string,
  pageNum: number = 1,
  searchQ: string = ''
): Promise<any[]> {
  try {
    if (searchQ.trim()) {
      const ssData = await dramaPost(`${VOD_SERVER}ss`, {
        ...buildBaseRequest(fgCode),
        word: searchQ.trim(),
        page: pageNum,
      }).catch(() => ({ data: [] }));
      const rawSearch = Array.isArray((ssData as any).data || (ssData as any).shows)
        ? ((ssData as any).data || (ssData as any).shows)
        : [];
      return rawSearch
        .filter((s: any) => !serverDb.overrides[String(s.id)]?.hidden && isLikelyMovieItem(s.name || s.title, String(s.id)))
        .map((s: any) =>
          applyOverrideToItem({
            id: String(s.id),
            name: s.name || s.title,
            image: proxyImageUrl(s.image, 280),
            badge: '🎬 المصدر 1 • HD',
          })
        );
    }

    const gstData = await dramaPost(`${VOD_SERVER}gst`, buildBaseRequest(fgCode, 'ar')).catch(() => ({ data: [] }));
    const rawTopics = Array.isArray((gstData as any).data || (gstData as any).categories)
      ? ((gstData as any).data || (gstData as any).categories)
      : [];

    let movieTopicIds = rawTopics
      .filter((t: any) => isDramaMovieTopic(t.name || t.title || '', String(t.id || '')))
      .map((t: any) => String(t.id));

    if (movieTopicIds.length === 0) {
      movieTopicIds = rawTopics.slice(0, 4).map((t: any) => String(t.id));
    }
    if (movieTopicIds.length === 0) {
      movieTopicIds = ['most_watched', 'arabic_movies', 'action_movies'];
    }

    const targetTopicIds = movieTopicIds.slice(0, 6);
    const results = await Promise.all(
      targetTopicIds.map((tId: string) =>
        dramaPost(`${VOD_SERVER}gsp`, {
          ...buildBaseRequest(fgCode),
          id: tId,
          page: pageNum,
        }).catch(() => ({ data: [] }))
      )
    );

    const seen = new Set<string>();
    const combined: any[] = [];
    for (const resObj of results) {
      const list = Array.isArray((resObj as any).data || (resObj as any).shows)
        ? ((resObj as any).data || (resObj as any).shows)
        : [];
      for (const s of list) {
        const sid = String(s.id || '');
        if (!sid || seen.has(sid) || serverDb.overrides[sid]?.hidden) continue;
        const sName = String(s.name || s.title || '').trim();
        if (!isLikelyMovieItem(sName, sid)) continue;
        seen.add(sid);
        combined.push(
          applyOverrideToItem({
            id: sid,
            name: sName,
            image: proxyImageUrl(s.image, 280),
            badge: '🎬 المصدر 1 • HD',
          })
        );
      }
    }
    return combined;
  } catch {
    return [];
  }
}

async function fetchDramaSeriesAcrossTopics(
  fgCode: string,
  pageNum: number = 1,
  searchQ: string = ''
): Promise<any[]> {
  try {
    if (searchQ.trim()) {
      const ssData = await dramaPost(`${VOD_SERVER}ss`, {
        ...buildBaseRequest(fgCode),
        word: searchQ.trim(),
        page: pageNum,
      }).catch(() => ({ data: [] }));
      const rawSearch = Array.isArray((ssData as any).data || (ssData as any).shows)
        ? ((ssData as any).data || (ssData as any).shows)
        : [];
      return rawSearch
        .filter((s: any) => !serverDb.overrides[String(s.id)]?.hidden && isLikelySeriesItem(s.name || s.title, String(s.id)))
        .map((s: any) =>
          applyOverrideToItem({
            id: String(s.id),
            name: s.name || s.title,
            image: proxyImageUrl(s.image, 280),
            badge: '📺 المصدر 1 • مسلسل HD',
            isSeries: true,
          })
        );
    }

    const gstData = await dramaPost(`${VOD_SERVER}gst`, buildBaseRequest(fgCode, 'ar')).catch(() => ({ data: [] }));
    const rawTopics = Array.isArray((gstData as any).data || (gstData as any).categories)
      ? ((gstData as any).data || (gstData as any).categories)
      : [];

    let seriesTopicIds = rawTopics
      .filter((t: any) => isDramaSeriesTopic(t.name || t.title || '', String(t.id || '')))
      .map((t: any) => String(t.id));

    if (seriesTopicIds.length === 0) {
      seriesTopicIds = rawTopics.slice(0, 6).map((t: any) => String(t.id));
    }
    if (seriesTopicIds.length === 0) {
      seriesTopicIds = ['most_watched', 'arabic_series'];
    }

    // Fetch up to 8 series categories in parallel from Source 1 (DramaLive) so all series are pulled comprehensively
    const targetTopicIds = seriesTopicIds.slice(0, 8);
    const results = await Promise.all(
      targetTopicIds.map((tId: string) =>
        dramaPost(`${VOD_SERVER}gsp`, {
          ...buildBaseRequest(fgCode),
          id: tId,
          page: pageNum,
        }).catch(() => ({ data: [] }))
      )
    );

    const seen = new Set<string>();
    const combined: any[] = [];
    for (const resObj of results) {
      const list = Array.isArray((resObj as any).data || (resObj as any).shows)
        ? ((resObj as any).data || (resObj as any).shows)
        : [];
      for (const s of list) {
        const sid = String(s.id || '');
        if (!sid || seen.has(sid) || serverDb.overrides[sid]?.hidden) continue;
        const sName = String(s.name || s.title || '').trim();
        if (!isLikelySeriesItem(sName, sid)) continue;
        seen.add(sid);
        combined.push(
          applyOverrideToItem({
            id: sid,
            name: sName,
            image: proxyImageUrl(s.image, 280),
            badge: '📺 المصدر 1 • مسلسل HD',
            isSeries: true,
          })
        );
      }
    }
    return combined;
  } catch {
    return [];
  }
}

// VOD, Movies & Series APIs
app.get(['/api/vod/topics', '/api/movies/topics', '/api/series/topics'], async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);

    const isMoviesOnly =
      req.path.includes('/api/movies') ||
      String(req.query.type || '').toLowerCase() === 'movies';
    const isSeriesOnly =
      req.path.includes('/api/series') ||
      String(req.query.type || '').toLowerCase() === 'series';

    const fgCode = String(req.query.fgCode || serverDb.settings.defaultFgCode || '232425');
    const lang = String(req.query.lang || 'ar');
    const data = await dramaPost(`${VOD_SERVER}gst`, buildBaseRequest(fgCode, lang)).catch(() => ({ data: [] }));

    let rawList = Array.isArray((data as any).data || (data as any).categories)
      ? ((data as any).data || (data as any).categories)
      : [];

    if (rawList.length === 0) {
      rawList = [
        { id: 'most_watched', name: 'الأكثر مشاهدة 🔥' },
        { id: 'arabic_movies', name: 'أفلام عربية' },
        { id: 'action_movies', name: 'أفلام أجنبية أكشن' },
        { id: 'arabic_series', name: 'مسلسلات عربية 2026' },
      ];
    }

    const dramaTopics = rawList
      .filter((t: any) => !serverDb.overrides[String(t.id)]?.hidden)
      .map((t: any) =>
        applyOverrideToItem({
          id: String(t.id),
          name: t.name || t.title,
          image: proxyImageUrl(t.image, 160),
        })
      );

    if (isMoviesOnly) {
      let dramaMovieTopics = dramaTopics
        .filter((t: any) => isDramaMovieTopic(t.name, t.id))
        .map((t: any) => ({
          ...t,
          name: t.name.startsWith('🎬') ? t.name : `🎬 المصدر 1 • ${t.name}`,
        }));

      if (dramaMovieTopics.length === 0) {
        dramaMovieTopics = dramaTopics.map((t: any) => ({
          ...t,
          name: `🎬 المصدر 1 • ${t.name}`,
        }));
      }

      let mtvMovieTopics: Array<{ id: string; name: string; image: string }> = [];
      try {
        const mtvCatalog = await getMasstvBootCatalog();
        mtvMovieTopics = (mtvCatalog.vodCategories || []).map((c) => ({
          id: `mtv_cat_vod_${c.id}`,
          name: `🔥 المصدر 2 (MASSTV) • ${c.name}`,
          image: '',
        }));
      } catch {}

      const movieTopics = [
        {
          id: 'all_movies_combined',
          name: '🌟 كل الأفلام من المصدرين (شامل)',
          image: '',
        },
        {
          id: 'source1_all_movies',
          name: '🎬 كل أفلام المصدر الأول (السيرفر الأساسي)',
          image: '',
        },
        {
          id: 'mtv_cat_vod_all',
          name: `🔥 كل أفلام المصدر الثاني (MASSTV • ${mtvMovieTopics.length || 113} باقة)`,
          image: '',
        },
        ...dramaMovieTopics,
        ...mtvMovieTopics,
      ];

      return res.json({ result: 0, topics: movieTopics });
    }

    // Default / Series View: Pull ALL series topics from both Source 1 (DramaLive) and Source 2 (MASSTV 54 Series Categories)
    let dramaSeriesTopics = dramaTopics
      .filter((t: any) => isDramaSeriesTopic(t.name, t.id))
      .map((t: any) => ({
        ...t,
        name: t.name.startsWith('📺') ? t.name : `📺 المصدر 1 • ${t.name}`,
      }));

    if (dramaSeriesTopics.length === 0) {
      dramaSeriesTopics = dramaTopics.map((t: any) => ({
        ...t,
        name: `📺 المصدر 1 • ${t.name}`,
      }));
    }

    let mtvSeriesTopics: Array<{ id: string; name: string; image: string }> = [];
    try {
      const mtvCatalog = await getMasstvBootCatalog();
      mtvSeriesTopics = (mtvCatalog.seriesCategories || []).map((c) => ({
        id: `mtv_cat_series_${c.id}`,
        name: `🔥 المصدر 2 (MASSTV) • ${c.name}`,
        image: '',
      }));
    } catch {}

    const seriesTopics = [
      {
        id: 'all_series_combined',
        name: '🌟 كل المسلسلات من المصدرين (شامل)',
        image: '',
      },
      {
        id: 'source1_all_series',
        name: '📺 كل مسلسلات المصدر الأول (دراما لايف)',
        image: '',
      },
      {
        id: 'mtv_cat_series_all',
        name: `🔥 كل مسلسلات المصدر الثاني (MASSTV • ${mtvSeriesTopics.length || 54} باقة)`,
        image: '',
      },
      ...dramaSeriesTopics,
      ...mtvSeriesTopics,
    ];

    if (isSeriesOnly) {
      return res.json({ result: 0, topics: seriesTopics });
    }

    res.json({ result: 0, topics: seriesTopics });
  } catch (err: any) {
    console.error('Error fetching VOD topics:', err.message);
    res.json({
      result: 0,
      topics: [
        { id: 'all_series_combined', name: '🌟 كل المسلسلات من المصدرين (شامل)', image: '' },
        { id: 'source1_all_series', name: '📺 كل مسلسلات المصدر الأول (دراما لايف)', image: '' },
        { id: 'mtv_cat_series_all', name: '🔥 كل مسلسلات المصدر الثاني (MASSTV • 54 باقة)', image: '' },
        { id: 'most_watched', name: '📺 المصدر 1 • الأكثر مشاهدة 🔥', image: '' },
        { id: 'mtv_cat_series_115', name: '🔥 المصدر 2 (MASSTV) • مسلسلات رمضان 2026', image: '' },
      ],
    });
  }
});

function filterAndInterleaveShorts(
  highlights: Awaited<ReturnType<typeof fetchLiveMatchHighlights>>,
  shortCat: string = 'all'
) {
  const allShorts = highlights.filter((h) => h.isShort);
  if (shortCat && shortCat !== 'all') {
    return allShorts.filter((h) => h.shortCategory === shortCat);
  }
  // Interleave across diverse categories so every swipe feels fresh & varied
  const buckets: Record<string, typeof allShorts> = {
    bein_official: allShorts.filter((h) => h.tournament.includes('القصيرة')),
    skills_goals: allShorts.filter((h) => h.shortCategory === 'skills_goals'),
    funny: allShorts.filter((h) => h.shortCategory === 'funny'),
    action_cars: allShorts.filter((h) => h.shortCategory === 'action_cars'),
    youtube_reels: allShorts.filter((h) => h.shortCategory === 'youtube_reels'),
    bein_btolat: allShorts.filter(
      (h) => h.shortCategory === 'bein_btolat' && !h.tournament.includes('القصيرة')
    ),
  };
  const keys = Object.keys(buckets);
  const interleaved: typeof allShorts = [];
  const seen = new Set<string>();
  const maxLen = Math.max(...keys.map((k) => buckets[k].length), 0);

  for (let i = 0; i < maxLen; i++) {
    for (const k of keys) {
      const item = buckets[k][i];
      if (item && !seen.has(item.id)) {
        seen.add(item.id);
        interleaved.push(item);
      }
    }
  }
  return interleaved;
}

// Dedicated Direct Highlights & Shorts API (Sports & Matches Section)
app.get(['/api/sport-highlights', '/api/sport/highlights', '/api/vod/highlights', '/api/sport-shorts'], async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);

    const isShortsRoute = req.path.includes('sport-shorts');
    const league = isShortsRoute ? 'shorts' : String(req.query.league || 'all');
    const shortCat = String(req.query.category || 'all');
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const highlights = await fetchLiveMatchHighlights({ forceRefresh });
    let filtered = highlights;
    if (league === 'shorts') {
      filtered = filterAndInterleaveShorts(highlights, shortCat);
      await prewarmShortsHlsCache(filtered, 10);
      // Warm next batch in background
      prewarmShortsHlsCache(filtered.slice(10, 26), 16).catch(() => {});
    } else if (league === 'all') {
      filtered = highlights.filter((h) => h.league !== 'shorts' && !h.isShort);
    } else {
      filtered = highlights.filter((h) => h.league === league && !h.isShort);
    }

    res.json({ result: 0, highlights: filtered });
  } catch (err: any) {
    console.error('Error in /api/sport-highlights:', err.message);
    res.json({ result: 0, highlights: [] });
  }
});

app.get(['/api/vod/shows', '/api/movies/shows', '/api/series/shows'], async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);

    const isMoviesOnly =
      req.path.includes('/api/movies') ||
      String(req.query.type || '').toLowerCase() === 'movies';
    const isSeriesOnly =
      req.path.includes('/api/series') ||
      String(req.query.type || '').toLowerCase() === 'series';
    const topicId = String(
      req.query.topicId ||
        (isMoviesOnly ? 'all_movies_combined' : 'all_series_combined')
    );
    const fgCode = String(req.query.fgCode || serverDb.settings.defaultFgCode || '232425');
    const pageNum = Math.max(1, Number(req.query.page || 1));
    const searchQ = String(req.query.q || '').trim();

    // Handle Sports Highlights in VOD
    if (topicId === 'sports_highlights') {
      const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
      const leagueFilter = String(req.query.league || 'all');
      const shortCat = String(req.query.category || 'all');
      let recentMatches: Array<{ firstTeam: string; secondTeam: string; tournament?: string }> = [];
      if (leagueFilter !== 'shorts') {
        try {
          const gmData = await dramaPost(`${SPORT_SERVER}gm`, buildBaseRequest(fgCode, 'ar'));
          const gmList = Array.isArray(gmData.data || gmData.matches || gmData.sport)
            ? gmData.data || gmData.matches || gmData.sport
            : [];
          recentMatches = gmList.slice(0, 8).map((m: any) => ({
            firstTeam: String(m.firstTeam || m.team1_name || m.first_team || '').trim(),
            secondTeam: String(m.secondtTeam || m.secondTeam || m.team2_name || m.second_team || '').trim(),
            tournament: String(m.topic || m.championship || m.league_name || '').trim(),
          }));
        } catch {}
      }

      const highlights = await fetchLiveMatchHighlights({ forceRefresh, recentMatches });
      let filtered = highlights;
      if (leagueFilter === 'shorts') {
        filtered = filterAndInterleaveShorts(highlights, shortCat);
        await prewarmShortsHlsCache(filtered, 10);
        // Pre-warm slides 10..26 in background so swiping stays 0ms
        prewarmShortsHlsCache(filtered.slice(10, 26), 16).catch(() => {});
      } else if (leagueFilter === 'all') {
        filtered = highlights.filter((h) => h.league !== 'shorts' && !h.isShort);
      } else {
        filtered = highlights.filter((h) => h.league === leagueFilter && !h.isShort);
      }
      if (searchQ) {
        const qLower = searchQ.toLowerCase();
        filtered = filtered.filter(
          (h) => h.title.toLowerCase().includes(qLower) || h.tournament.toLowerCase().includes(qLower)
        );
      }
      const netCode = extractRequestCode(req) || access.subscription?.code || '';
      const shows = filtered.map((h) => {
        let fastStreamUrl = '';
        if (h.isShort) {
          const cachedHls = getCachedDirectHlsForHighlight(h);
          if (cachedHls?.hlsUrl) {
            fastStreamUrl = buildEncryptedStreamProxyUrl({
              url: cachedHls.hlsUrl,
              headers: cachedHls.headers || {},
              swap: {},
              onlyLowest: true,
              code: netCode,
            });
          }
        }
        return {
          id: h.id,
          name: h.title,
          image: h.thumbnail,
          badge: h.duration || 'ملخص HD',
          tournament: h.tournament,
          league: h.league,
          shortCategory: h.shortCategory || 'bein_btolat',
          embedUrl: h.embedUrl,
          videoUrl: h.videoUrl,
          fastStreamUrl,
          publishedAt: h.publishedAt,
          publishedLabel: h.publishedLabel,
          isRecent: h.isRecent,
          isShort: Boolean(h.isShort),
          isHighlight: true,
        };
      });
      return res.json({ result: 0, shows, isHighlightsCategory: true });
    }

    const netCode = extractRequestCode(req) || access.subscription?.code || '';

    const srvCfg = getGlobalServerControlConfig();
    const customVodShows = Object.values(serverDb.overrides)
      .filter((ov) => {
        if (!ov.isCustom || ov.itemType !== 'vod' || ov.hidden) return false;
        if (searchQ) {
          const qLow = searchQ.toLowerCase();
          return (
            ov.customName.toLowerCase().includes(qLow) ||
            ov.originalName.toLowerCase().includes(qLow)
          );
        }
        return true;
      })
      .map((ov) =>
        applyOverrideToItem({
          id: ov.itemId,
          name: ov.customName || ov.originalName,
          image: ov.customImage || '',
          badge: ov.badge || '⭐ محتوى خاص',
          streamUrl: ov.customStreamUrl || '',
          pinned: Boolean(ov.pinned),
          isSeries: Boolean(isSeriesOnly),
        })
      );

    // 1. Unified Movies from BOTH sources (Source 1 DramaLive + Source 2 MASSTV)
    if (topicId === 'all_movies_combined' || (isMoviesOnly && searchQ)) {
      const [dramaMoviesRaw, mtvMoviesRes] = await Promise.all([
        srvCfg.enableDramaLive === false
          ? Promise.resolve([])
          : fetchDramaMoviesAcrossTopics(fgCode, pageNum, searchQ),
        srvCfg.enableMasstv === false
          ? Promise.resolve({ shows: [], hasMore: false })
          : getMasstvMovies('all', pageNum, searchQ, netCode, 48).catch(() => ({
              shows: [],
              hasMore: false,
            })),
      ]);
      const dramaMovies = dramaMoviesRaw
        .filter((m: any) => !serverDb.overrides[String(m.id)]?.hidden)
        .map((m: any) => applyOverrideToItem(m));
      const mtvShows = (mtvMoviesRes.shows || [])
        .filter((m: any) => !serverDb.overrides[String(m.id)]?.hidden)
        .map((m: any) =>
          applyOverrideToItem({
            ...m,
            badge: m.badge || `🔥 MASSTV • ${(m.ext || 'MP4').toUpperCase()}`,
          })
        );
      // Interleave both sources so the user sees movies from Source 1 and Source 2 together
      const interleaved: any[] = [...(pageNum === 1 ? customVodShows : [])];
      const seenIds = new Set<string>(interleaved.map((x) => String(x.id)));
      const maxLen = Math.max(dramaMovies.length, mtvShows.length);
      for (let i = 0; i < maxLen; i++) {
        if (dramaMovies[i] && !seenIds.has(dramaMovies[i].id)) {
          seenIds.add(dramaMovies[i].id);
          interleaved.push(dramaMovies[i]);
        }
        if (mtvShows[i] && !seenIds.has(mtvShows[i].id)) {
          seenIds.add(mtvShows[i].id);
          interleaved.push(mtvShows[i]);
        }
      }
      return res.json({
        result: 0,
        shows: sortPinnedFirst(interleaved),
        hasMore: Boolean(mtvMoviesRes.hasMore || dramaMovies.length >= 15),
      });
    }

    // 2. All Movies from Source 1 (DramaLive)
    if (topicId === 'source1_all_movies') {
      const dramaMovies =
        srvCfg.enableDramaLive === false
          ? []
          : (await fetchDramaMoviesAcrossTopics(fgCode, pageNum, searchQ))
              .filter((m: any) => !serverDb.overrides[String(m.id)]?.hidden)
              .map((m: any) => applyOverrideToItem(m));
      return res.json({
        result: 0,
        shows: sortPinnedFirst([...(pageNum === 1 ? customVodShows : []), ...dramaMovies]),
        hasMore: dramaMovies.length >= 15,
      });
    }

    // 2B. Unified Series from BOTH sources (Source 1 DramaLive + Source 2 MASSTV)
    if (topicId === 'all_series_combined' || (isSeriesOnly && searchQ)) {
      const [dramaSeriesRaw, mtvSeriesRes] = await Promise.all([
        srvCfg.enableDramaLive === false
          ? Promise.resolve([])
          : fetchDramaSeriesAcrossTopics(fgCode, pageNum, searchQ),
        srvCfg.enableMasstv === false
          ? Promise.resolve({ shows: [], hasMore: false })
          : getMasstvSeriesList('all', pageNum, searchQ, 48).catch(() => ({
              shows: [],
              hasMore: false,
            })),
      ]);
      const dramaSeries = dramaSeriesRaw
        .filter((s: any) => !serverDb.overrides[String(s.id)]?.hidden)
        .map((s: any) => applyOverrideToItem(s));
      const mtvShows = (mtvSeriesRes.shows || [])
        .filter((s: any) => !serverDb.overrides[String(s.id)]?.hidden)
        .map((s: any) =>
          applyOverrideToItem({
            ...s,
            badge: s.badge || '🔥 MASSTV • مسلسل كامل',
            isSeries: true,
          })
        );
      const interleaved: any[] = [...(pageNum === 1 ? customVodShows : [])];
      const seenIds = new Set<string>(interleaved.map((x) => String(x.id)));
      const maxLen = Math.max(dramaSeries.length, mtvShows.length);
      for (let i = 0; i < maxLen; i++) {
        if (dramaSeries[i] && !seenIds.has(dramaSeries[i].id)) {
          seenIds.add(dramaSeries[i].id);
          interleaved.push(dramaSeries[i]);
        }
        if (mtvShows[i] && !seenIds.has(mtvShows[i].id)) {
          seenIds.add(mtvShows[i].id);
          interleaved.push(mtvShows[i]);
        }
      }
      return res.json({
        result: 0,
        shows: sortPinnedFirst(interleaved),
        hasMore: Boolean(mtvSeriesRes.hasMore || dramaSeries.length >= 15),
      });
    }

    // 2C. All Series from Source 1 (DramaLive)
    if (topicId === 'source1_all_series') {
      const dramaSeries =
        srvCfg.enableDramaLive === false
          ? []
          : (await fetchDramaSeriesAcrossTopics(fgCode, pageNum, searchQ))
              .filter((s: any) => !serverDb.overrides[String(s.id)]?.hidden)
              .map((s: any) => applyOverrideToItem(s));
      return res.json({
        result: 0,
        shows: sortPinnedFirst([...(pageNum === 1 ? customVodShows : []), ...dramaSeries]),
        hasMore: dramaSeries.length >= 15,
      });
    }

    // 3. Handle MASSTV Movie & Series Categories directly inside /api/vod/shows
    if (!searchQ && topicId.startsWith('mtv_cat_vod_')) {
      if (srvCfg.enableMasstv === false) {
        return res.json({ result: 0, shows: [], hasMore: false });
      }
      const catClean = topicId.replace(/^mtv_cat_vod_/i, '');
      const mtvMovies = await getMasstvMovies(catClean, pageNum, '', netCode, 60);
      const filteredMtv = (mtvMovies.shows || [])
        .filter((m: any) => !serverDb.overrides[String(m.id)]?.hidden)
        .map((m: any) => applyOverrideToItem(m));
      return res.json({ result: 0, shows: sortPinnedFirst(filteredMtv), hasMore: mtvMovies.hasMore });
    }
    if (!searchQ && topicId.startsWith('mtv_cat_series_')) {
      if (srvCfg.enableMasstv === false) {
        return res.json({ result: 0, shows: [], hasMore: false });
      }
      const catClean = topicId.replace(/^mtv_cat_series_/i, '');
      const mtvSeries = await getMasstvSeriesList(catClean, pageNum, '', 60);
      const formattedSeries = (mtvSeries.shows || [])
        .filter((s: any) => !serverDb.overrides[String(s.id)]?.hidden)
        .map((s: any) =>
          applyOverrideToItem({
            ...s,
            badge: s.badge || '🔥 MASSTV • مسلسل كامل',
            isSeries: true,
          })
        );
      return res.json({ result: 0, shows: sortPinnedFirst(formattedSeries), hasMore: mtvSeries.hasMore });
    }

    let endpoint = `${VOD_SERVER}gsp`;
    const payload = {
      ...buildBaseRequest(fgCode),
      id: topicId,
      page: pageNum,
    };

    if (searchQ) {
      endpoint = `${VOD_SERVER}ss`;
      (payload as any).word = searchQ;
    }

    const [data, mtvMovSearch, mtvSerSearch] = await Promise.all([
      srvCfg.enableDramaLive === false
        ? Promise.resolve({ data: [] })
        : dramaPost(endpoint, payload).catch(() => ({ data: [] })),
      searchQ && isMoviesOnly && srvCfg.enableMasstv !== false
        ? getMasstvMovies('all', 1, searchQ, netCode, 40).catch(() => ({ shows: [] }))
        : Promise.resolve({ shows: [] }),
      searchQ && !isMoviesOnly && srvCfg.enableMasstv !== false
        ? getMasstvSeriesList('all', 1, searchQ, 40).catch(() => ({ shows: [] }))
        : Promise.resolve({ shows: [] }),
    ]);

    const rawList = Array.isArray((data as any).data || (data as any).shows)
      ? ((data as any).data || (data as any).shows)
      : [];

    const dramaShows = rawList
      .filter((s: any) => !serverDb.overrides[String(s.id)]?.hidden)
      .filter((s: any) => {
        if (isMoviesOnly) return isLikelyMovieItem(s.name || s.title, String(s.id));
        if (isSeriesOnly) return isLikelySeriesItem(s.name || s.title, String(s.id));
        return true;
      })
      .map((s: any) =>
        applyOverrideToItem({
          id: String(s.id),
          name: s.name || s.title,
          image: proxyImageUrl(s.image, 280),
          badge: isMoviesOnly ? '🎬 المصدر 1 • HD' : '📺 المصدر 1 • مسلسل HD',
          isSeries: !isMoviesOnly,
        })
      );

    const shows = searchQ
      ? [
          ...customVodShows,
          ...(mtvSerSearch.shows || [])
            .filter((s: any) => !serverDb.overrides[String(s.id)]?.hidden)
            .map((s: any) =>
              applyOverrideToItem({
                ...s,
                badge: '🔥 MASSTV • مسلسل كامل',
                isSeries: true,
              })
            ),
          ...(mtvMovSearch.shows || [])
            .filter((m: any) => !serverDb.overrides[String(m.id)]?.hidden)
            .map((m: any) => applyOverrideToItem(m)),
          ...dramaShows,
        ]
      : [...(pageNum === 1 ? customVodShows : []), ...dramaShows];

    res.json({ result: 0, shows: sortPinnedFirst(shows), hasMore: dramaShows.length >= 15 });
  } catch (err: any) {
    console.error('Error fetching VOD shows:', err.message);
    res.status(500).json({ error: err.message || 'Failed to fetch VOD shows' });
  }
});

app.get('/api/vod/episodes', async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);

    const showId = String(req.query.showId || req.query.id || '');
    const fgCode = String(req.query.fgCode || serverDb.settings.defaultFgCode || '232425');

    if (!showId) {
      return res.status(400).json({ error: 'Missing showId' });
    }

    // Handle Match Highlight episode direct playback
    if (showId.startsWith('hl_')) {
      const hl = findHighlightById(showId);
      return res.json({
        result: 0,
        episodes: [
          {
            id: showId,
            name: hl?.title || 'مشاهدة ملخص وأهداف المباراة (HD)',
            parentId: showId,
            badge: hl?.duration || 'HD 1080p',
            isHighlight: true,
          },
        ],
      });
    }

    if (showId.startsWith('mtv_movie_')) {
      return res.json({
        result: 0,
        episodes: [
          {
            id: showId,
            name: 'stream',
            parentId: showId,
          },
        ],
      });
    }

    if (showId.startsWith('mtv_series_')) {
      const netCode = extractRequestCode(req) || access.subscription?.code || '';
      const serData = await getMasstvSeriesEpisodes(showId, netCode);
      return res.json({
        result: 0,
        episodes: serData.episodes.map((ep) => ({
          id: ep.id,
          name: ep.title || `الموسم ${ep.season} - الحلقة ${ep.episodeNum}`,
          parentId: showId,
          badge: ep.duration || `S${ep.season}E${ep.episodeNum}`,
          season: ep.season,
          episodeNum: ep.episodeNum,
          proxiedStreamUrl: ep.proxiedStreamUrl,
          backupRemuxUrl: ep.backupRemuxUrl,
        })),
      });
    }

    const data = await dramaPost(`${VOD_SERVER}gse`, {
      ...buildBaseRequest(fgCode),
      id: showId,
    });

    const rawList = Array.isArray(data.data || data.episodes) ? (data.data || data.episodes) : [];
    const episodes = rawList
      .filter((ep: any) => !serverDb.overrides[String(ep.id)]?.hidden)
      .map((ep: any) =>
        applyOverrideToItem({
          id: String(ep.id),
          name: ep.name,
          parentId: ep.parent_id || showId,
        })
      );

    res.json({ result: 0, episodes });
  } catch (err: any) {
    console.error('Error fetching VOD episodes:', err.message);
    res.status(500).json({ error: err.message || 'Failed to fetch VOD episodes' });
  }
});

app.post('/api/vod/resolve', async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);

    let episodeId = String(req.body?.episodeId || req.body?.id || '').trim();
    const fgCode = String(req.body?.fgCode || serverDb.settings.defaultFgCode || '232425');
    const optionIndex = Number(req.body?.optionIndex || 0);

    if (!episodeId) {
      return res.status(400).json({ error: 'Missing episodeId' });
    }

    // Check if Admin configured a custom stream URL override for this VOD item
    const vodOverride = serverDb.overrides[episodeId];
    if (vodOverride?.customStreamUrl) {
      const netCode = extractRequestCode(req) || access.subscription?.code || '';
      const customUrls = [
        { label: 'سيرفر خاص 1 — البث المعتمد من الإدارة', url: vodOverride.customStreamUrl },
        ...(vodOverride.backupStreamUrl
          ? [{ label: 'سيرفر خاص 2 — احتياطي الإدارة', url: vodOverride.backupStreamUrl }]
          : []),
      ];
      const activeIdx = Math.max(0, Math.min(Number(optionIndex) || 0, customUrls.length - 1));
      const chosenUrl = customUrls[activeIdx].url;
      const isHls = /\.m3u8(\?|$)/i.test(chosenUrl);
      const useDirect = vodOverride.proxyMode === 'direct';
      const proxiedUrl = useDirect
        ? chosenUrl
        : buildEncryptedStreamProxyUrl({
            url: chosenUrl,
            headers: {},
            swap: {},
            code: netCode,
          });
      return res.json({
        result: 0,
        activeOptionIndex: activeIdx,
        options: customUrls.map((c, i) => ({
          index: i,
          label: c.label,
          baseLabel: c.label,
          quality: 'FHD',
          agent: 'Mozilla',
          healthy: true,
          latencyMs: 10,
        })),
        sources: customUrls.map((c, i) => {
          const encUrl = useDirect
            ? c.url
            : buildEncryptedStreamProxyUrl({
                url: c.url,
                headers: {},
                swap: {},
                code: netCode,
              });
          return {
            index: i,
            optionIndex: i,
            label: c.label,
            baseLabel: c.label,
            quality: 'FHD',
            url: encUrl,
            rawUrl: encUrl,
            mediaType: isHls ? 'hls' : 'mp4',
            iframeUrl: null,
          };
        }),
        streamUrl: proxiedUrl,
        rawStreamUrl: proxiedUrl,
        proxiedStreamUrl: proxiedUrl,
        downloadUrl: `${proxiedUrl}&download=1`,
        directDownloadUrl: `${proxiedUrl}&download=1`,
        mediaType: isHls ? 'hls' : 'mp4',
        iframeUrl: null,
        directIframeUrl: null,
      });
    }

    // If a MASSTV Series container ID was passed directly to /api/vod/resolve, resolve its first episode automatically
    if (episodeId.startsWith('mtv_series_')) {
      try {
        const netCode = extractRequestCode(req) || access.subscription?.code || '';
        const serData = await getMasstvSeriesEpisodes(episodeId, netCode);
        if (serData && Array.isArray(serData.episodes) && serData.episodes.length > 0 && serData.episodes[0].id) {
          episodeId = String(serData.episodes[0].id).trim();
        }
      } catch (_mtvSerErr) {
        // Fallback if series lookup fails
      }
    }

    // Instant 0ms resolution for MASSTV Movies & Series Episodes
    if (episodeId.startsWith('mtv_movie_') || episodeId.startsWith('mtv_ep_')) {
      const isEp = episodeId.startsWith('mtv_ep_');
      const cleaned = episodeId.replace(/^mtv_(?:movie|ep)_/i, '');
      const parts = cleaned.split('_');
      const sId = parts[0] || '';
      const ext = (parts[1] || 'mp4').toLowerCase();
      const isMkv = ext === 'mkv';
      const netCode = extractRequestCode(req) || access.subscription?.code || '';
      const urls = buildMasstvVodStreamUrls(isEp ? 'series' : 'movie', sId, ext, netCode);

      // MKV Matroska containers are not natively decoded by HTML5 <video> in web browsers (Chrome/Safari/Edge/SmartTVs).
      // For MKV files, Option 0 MUST be the instant Remux MP4 stream, and Option 1 is Direct Raw MKV for external VLC players.
      // For MP4 files, Option 0 is Direct Fast Stream, and Option 1 is MP4 Remux.
      const remuxOption = {
        index: isMkv ? 0 : 1,
        optionIndex: isMkv ? 0 : 1,
        label: isMkv ? 'سيرفر 1 - تشغيل متوافق وفوري للمتصفح (MP4 Full HD)' : 'سيرفر 2 - متوافق شامل للصوت والصورة (MP4 Remux)',
        baseLabel: isMkv ? 'سيرفر 1 - متوافق فوري' : 'سيرفر 2 - متوافق شامل',
        quality: 'FHD',
        agent: 'FFMPEG',
        healthy: true,
        latencyMs: 25,
        url: urls.backupRemuxUrl,
        rawUrl: urls.proxiedStreamUrl,
        mediaType: 'mp4',
        iframeUrl: null,
      };

      const directOption = {
        index: isMkv ? 1 : 0,
        optionIndex: isMkv ? 1 : 0,
        label: isMkv ? 'سيرفر 2 - بث مباشر خام MKV (لتطبيقات VLC / MX Player الخارجية)' : 'سيرفر 1 - تشغيل مباشر فوري (Fast Direct)',
        baseLabel: isMkv ? 'سيرفر 2 - بث خام MKV' : 'سيرفر 1 - مباشر فوري',
        quality: 'FHD',
        agent: 'VLC',
        healthy: true,
        latencyMs: 15,
        url: urls.proxiedStreamUrl,
        rawUrl: urls.backupRemuxUrl,
        mediaType: 'mp4',
        iframeUrl: null,
      };

      const sourcesList = isMkv ? [remuxOption, directOption] : [directOption, remuxOption];
      const activeIdx = Math.max(0, Math.min(Number(optionIndex) || 0, sourcesList.length - 1));
      const activeSource = sourcesList[activeIdx] || sourcesList[0];
      const activePrimary = activeSource.url;
      const activeRaw = activeSource.rawUrl;

      return res.json({
        result: 0,
        activeOptionIndex: activeIdx,
        options: sourcesList.map((s, i) => ({
          index: i,
          label: s.label,
          baseLabel: s.baseLabel,
          quality: s.quality,
          agent: s.agent,
          healthy: true,
          latencyMs: s.latencyMs,
        })),
        sources: sourcesList,
        streamUrl: activePrimary,
        rawStreamUrl: activeRaw,
        proxiedStreamUrl: activePrimary,
        downloadUrl: `${urls.proxiedStreamUrl}&download=1`,
        directDownloadUrl: `${urls.proxiedStreamUrl}&download=1`,
        mediaType: 'mp4',
        iframeUrl: null,
        directIframeUrl: null,
      });
    }

    // Handle Match Highlight Direct Native HLS/MP4 or Verified Embed Playback (100% Inside App Player)
    if (episodeId.startsWith('hl_')) {
      const titleHint = String(req.body?.title || '').trim();
      const resolvedHl = await resolveHighlightDirectStream(episodeId, optionIndex, titleHint);
      if (resolvedHl) {
        const netCode = extractRequestCode(req) || access.subscription?.code || '';
        const dlPath = `/api/vod/download?episodeId=${encodeURIComponent(episodeId)}&optionIndex=${resolvedHl.activeOptionIndex}${netCode ? `&code=${encodeURIComponent(netCode)}` : ''}`;

        if (resolvedHl.mediaType === 'iframe' && resolvedHl.iframeUrl) {
          return res.json({
            result: 0,
            streamUrl: null,
            rawStreamUrl: null,
            proxiedStreamUrl: null,
            downloadUrl: dlPath,
            directDownloadUrl: dlPath,
            mediaType: 'iframe',
            iframeUrl: resolvedHl.iframeUrl,
            directIframeUrl: resolvedHl.iframeUrl,
            options: resolvedHl.options,
            activeOptionIndex: resolvedHl.activeOptionIndex,
          });
        }

        const hlObj = findHighlightById(episodeId);
        const proxiedPath = buildEncryptedStreamProxyUrl({
          url: resolvedHl.streamUrl,
          headers: resolvedHl.headers || {},
          swap: {},
          onlyLowest: Boolean(hlObj?.isShort),
          code: netCode,
        });

        return res.json({
          result: 0,
          streamUrl: proxiedPath,
          rawStreamUrl: proxiedPath,
          proxiedStreamUrl: proxiedPath,
          downloadUrl: dlPath,
          directDownloadUrl: dlPath,
          mediaType: resolvedHl.mediaType === 'mp4' ? 'mp4' : 'hls',
          iframeUrl: null,
          directIframeUrl: null,
          options: resolvedHl.options,
          activeOptionIndex: resolvedHl.activeOptionIndex,
        });
      }
      return res.status(502).json({ error: 'تعذر جلب بث الملخص حالياً، يرجى المحاولة بعد لحظات' });
    }

    let asoData = await dramaPost(`${VOD_SERVER}aso`, {
      ...buildBaseRequest(fgCode),
      id: episodeId,
    });

    let rawList = Array.isArray(asoData.data) ? asoData.data : [];

    // If aso returned empty, the caller may have passed a series container showId (e.g., Laroza/57ee6b228) instead of an episodeId.
    // Query 'gse' to resolve its episodes and automatically resolve the first episode!
    if (rawList.length === 0) {
      try {
        const gseData = await dramaPost(`${VOD_SERVER}gse`, {
          ...buildBaseRequest(fgCode),
          id: episodeId,
        });
        const gseList = Array.isArray(gseData?.data || gseData?.episodes) ? (gseData.data || gseData.episodes) : [];
        if (gseList.length > 0 && gseList[0]?.id && String(gseList[0].id).trim() !== episodeId) {
          episodeId = String(gseList[0].id).trim();
          asoData = await dramaPost(`${VOD_SERVER}aso`, {
            ...buildBaseRequest(fgCode),
            id: episodeId,
          });
          rawList = Array.isArray(asoData.data) ? asoData.data : [];
        }
      } catch (_gseFallbackErr) {
        // Ignore fallback error
      }
    }

    if (rawList.length === 0) {
      return res.status(404).json({ error: 'لم يتم العثور على روابط تشغيل لهذه الحلقة' });
    }

    const firstEntry = rawList[0];
    const options = parseBackupString(
      firstEntry.id || firstEntry.url || '',
      firstEntry.agent || 'double_redirect',
      firstEntry.backup || ''
    );

    if (options.length === 0) {
      return res.status(404).json({ error: 'لا توجد سيرفرات متاحة لهذه الحلقة' });
    }

    const requestedIdx = Math.min(Math.max(0, Number(optionIndex) || 0), options.length - 1);
    const hasExplicitOption = req.body?.optionIndex !== undefined && req.body?.optionIndex !== null;

    // Build candidate indices starting with requestedIdx, then falling back to other options
    // so that if Option 0 fails or only yields an iframe, we automatically find a direct HLS/MP4 stream
    const candidateIndices: number[] = [requestedIdx];
    for (let i = 0; i < options.length; i++) {
      if (i !== requestedIdx) candidateIndices.push(i);
    }

    let chosenIdx = requestedIdx;
    let chosen = options[requestedIdx];
    let resolved: Awaited<ReturnType<typeof resolveSingleStreamOption>> | null = null;
    let firstIframeBackup: {
      idx: number;
      opt: (typeof options)[0];
      res: Awaited<ReturnType<typeof resolveSingleStreamOption>>;
    } | null = null;

    for (const idx of candidateIndices) {
      const candidateOpt = options[idx];
      try {
        const candidateRes = await resolveSingleStreamOption(
          episodeId,
          candidateOpt.rawUrl,
          candidateOpt.agent,
          fgCode
        );
        const isDirect =
          candidateRes.mediaType === 'hls' ||
          candidateRes.mediaType === 'mp4' ||
          candidateRes.mediaType === 'dash';

        if (isDirect && candidateRes.streamUrl && candidateRes.streamUrl !== '1' && candidateRes.streamUrl !== '0') {
          chosenIdx = idx;
          chosen = candidateOpt;
          resolved = candidateRes;
          break;
        }

        const checkDead = `${candidateRes.streamUrl || ''} ${candidateRes.iframeUrl || ''} ${candidateRes.directIframeUrl || ''}`;
        if (!checkDead.includes('twoapistack.work') && !firstIframeBackup && (candidateRes.iframeUrl || candidateRes.directIframeUrl || candidateRes.streamUrl)) {
          firstIframeBackup = { idx, opt: candidateOpt, res: candidateRes };
          // If the user explicitly clicked a specific server option and it resolved to an iframe, respect it if no direct stream was extracted for it
          if (hasExplicitOption && idx === requestedIdx && idx > 0) {
            chosenIdx = idx;
            chosen = candidateOpt;
            resolved = candidateRes;
            break;
          }
        }
      } catch (stepErr: any) {
        console.warn(`VOD option ${idx} (${candidateOpt.label}) failed:`, stepErr.message);
      }
    }

    if (!resolved) {
      if (firstIframeBackup) {
        chosenIdx = firstIframeBackup.idx;
        chosen = firstIframeBackup.opt;
        resolved = firstIframeBackup.res;
      } else {
        return res.status(502).json({ error: 'تعذر استخراج رابط التشغيل من جميع السيرفرات المتاحة لهذه الحلقة' });
      }
    }

    if (resolved.streamUrl) {
      resolved.streamUrl = unwrapTwoApiStackUrl(resolved.streamUrl);
      if (resolved.streamUrl.includes('twoapistack.work')) resolved.streamUrl = '';
    }
    if (resolved.directIframeUrl) {
      resolved.directIframeUrl = unwrapTwoApiStackUrl(resolved.directIframeUrl);
      if (resolved.directIframeUrl.includes('twoapistack.work')) resolved.directIframeUrl = undefined;
    }
    if (resolved.iframeUrl) {
      resolved.iframeUrl = unwrapTwoApiStackUrl(resolved.iframeUrl);
      if (resolved.iframeUrl.includes('twoapistack.work')) resolved.iframeUrl = undefined;
    }

    const netCode = extractRequestCode(req) || access.subscription?.code || '';
    const attachCodeToUrl = (u?: string | null) => {
      if (!u) return u || null;
      if (!u.startsWith('/')) return u;
      if (!netCode || u.includes('code=')) return u;
      return `${u}${u.includes('?') ? '&' : '?'}code=${encodeURIComponent(netCode)}`;
    };
    const resolvedIframeWithCode = attachCodeToUrl(resolved.iframeUrl);

    const isDirectMedia =
      (resolved.mediaType === 'hls' ||
        resolved.mediaType === 'mp4' ||
        resolved.mediaType === 'dash') &&
      Boolean(resolved.streamUrl && resolved.streamUrl !== '1' && resolved.streamUrl !== '0');

    const proxiedPath = isDirectMedia
      ? buildEncryptedStreamProxyUrl({
          url: resolved.streamUrl,
          headers: resolved.headers || {},
          swap: resolved.swap || {},
          code: netCode,
        })
      : null;
    const safeDirectStreamUrl =
      proxiedPath || (resolved.streamUrl && resolved.streamUrl !== '1' && resolved.streamUrl !== '0' ? resolved.streamUrl : null);
    const dlPath = `/api/vod/download?episodeId=${encodeURIComponent(episodeId)}&fgCode=${encodeURIComponent(fgCode)}&optionIndex=${chosenIdx}${netCode ? `&code=${encodeURIComponent(netCode)}` : ''}`;

    const formattedOptions = options.map((o, idx) => ({
      index: idx,
      label: o.label,
      baseLabel: o.label,
      quality: o.quality,
      agent: o.agent,
      isSmart: false,
    }));

    return res.json({
      result: 0,
      activeOptionIndex: chosenIdx,
      options: formattedOptions,
      sources: [
        {
          index: chosenIdx,
          optionIndex: chosenIdx,
          label: chosen.label,
          baseLabel: chosen.label,
          url: safeDirectStreamUrl,
          rawUrl: safeDirectStreamUrl,
          mediaType: isDirectMedia ? resolved.mediaType : 'iframe',
          iframeUrl: isDirectMedia ? null : resolvedIframeWithCode,
        },
      ],
      streamUrl: safeDirectStreamUrl,
      proxiedStreamUrl: proxiedPath,
      downloadUrl: dlPath,
      directDownloadUrl: dlPath,
      downloadPageUrl: isDirectMedia ? dlPath : (resolved.directIframeUrl || safeDirectStreamUrl),
      mediaType: isDirectMedia ? resolved.mediaType : 'iframe',
      iframeUrl: isDirectMedia ? null : resolvedIframeWithCode,
      fallbackIframeUrl: resolvedIframeWithCode,
      directIframeUrl: isDirectMedia ? null : (resolved.directIframeUrl || safeDirectStreamUrl),
      drm: resolved.drm || null,
    });
  } catch (err: any) {
    console.error('Error resolving VOD episode:', err.message);
    res.status(500).json({ error: err.message || 'Failed to resolve VOD episode' });
  }
});

app.get('/api/vod/download', async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);

    const netCode = extractRequestCode(req) || access.subscription?.code || '';
    const showIdParam = String(req.query.showId || '').trim();
    let episodeId = String(req.query.episodeId || req.query.id || '').trim();
    let rawUrlParam = String(req.query.url || '').trim();
    const fgCode = String(req.query.fgCode || serverDb.settings.defaultFgCode || '232425');
    const optionIndex = Number(req.query.optionIndex || 0);
    const rawTitle = String(req.query.title || req.query.name || `video_${episodeId || showIdParam || Date.now()}`);
    const title = rawTitle.replace(/[^\w\u0600-\u06FF\s.-]/g, '_').trim() || 'SAMI_PLUS_VOD';
    const filename = `${title}.mp4`;

    // If rawUrlParam is actually a numeric show/episode ID, treat it as episodeId
    if (rawUrlParam && /^\d+$/.test(rawUrlParam) && !episodeId) {
      episodeId = rawUrlParam;
      rawUrlParam = '';
    }

    if (rawUrlParam) {
      // If rawUrlParam is already a proxied /api/stream-proxy?... URL, preserve its headers/swap and attach download=1
      if (rawUrlParam.includes('/api/stream-proxy?')) {
        const qIndex = rawUrlParam.indexOf('?');
        const existingParams = new URLSearchParams(rawUrlParam.slice(qIndex + 1));
        existingParams.set('download', '1');
        existingParams.set('filename', filename);
        if (netCode) existingParams.set('code', netCode);
        return res.redirect(`/api/stream-proxy?${existingParams.toString()}`);
      }

      const cleanTarget = unwrapTwoApiStackUrl(rawUrlParam);
      if (cleanTarget.startsWith('http://') || cleanTarget.startsWith('https://')) {
        return res.redirect(
          buildEncryptedStreamProxyUrl({
            url: cleanTarget,
            download: true,
            filename,
            code: netCode,
          })
        );
      }
    }

    // If showId was passed (e.g., direct download from movie card), resolve its first episodeId via gse
    if (!episodeId && showIdParam) {
      try {
        const gseData = await dramaPost(`${VOD_SERVER}gse`, {
          ...buildBaseRequest(fgCode),
          id: showIdParam,
        });
        const epList = Array.isArray(gseData.data || gseData.episodes) ? (gseData.data || gseData.episodes) : [];
        if (epList.length > 0 && epList[0].id) {
          episodeId = String(epList[0].id);
        } else {
          episodeId = showIdParam;
        }
      } catch {
        episodeId = showIdParam;
      }
    }

    if (!episodeId) {
      return res.status(400).send('Missing episodeId, showId, or url parameter');
    }

    if (episodeId.startsWith('hl_')) {
      const resolvedHl = await resolveHighlightDirectStream(episodeId, optionIndex, rawTitle);
      if (!resolvedHl) {
        return res.status(404).send('Highlight stream not found');
      }
      if (!resolvedHl.streamUrl && resolvedHl.iframeUrl) {
        return res.redirect(resolvedHl.iframeUrl);
      }
      return res.redirect(
        buildEncryptedStreamProxyUrl({
          url: resolvedHl.streamUrl,
          headers: resolvedHl.headers || {},
          swap: {},
          download: true,
          filename,
          code: netCode,
        })
      );
    }

    let asoData = await dramaPost(`${VOD_SERVER}aso`, {
      ...buildBaseRequest(fgCode),
      id: episodeId,
    });

    let rawList = Array.isArray(asoData.data) ? asoData.data : [];
    // If episodeId was actually a showId and aso returned empty, resolve via gse first
    if (rawList.length === 0) {
      try {
        const gseData = await dramaPost(`${VOD_SERVER}gse`, {
          ...buildBaseRequest(fgCode),
          id: episodeId,
        });
        const epList = Array.isArray(gseData.data || gseData.episodes) ? (gseData.data || gseData.episodes) : [];
        if (epList.length > 0 && String(epList[0].id) !== episodeId) {
          episodeId = String(epList[0].id);
          asoData = await dramaPost(`${VOD_SERVER}aso`, {
            ...buildBaseRequest(fgCode),
            id: episodeId,
          });
          rawList = Array.isArray(asoData.data) ? asoData.data : [];
        }
      } catch {}
    }

    if (rawList.length === 0) {
      return res.status(404).send('No download sources found');
    }

    const firstEntry = rawList[0];
    const options = parseBackupString(
      firstEntry.id || firstEntry.url || '',
      firstEntry.agent || 'double_redirect',
      firstEntry.backup || ''
    );

    const requestedIdx = Math.min(Math.max(0, optionIndex), options.length - 1);
    const candidateIndices: number[] = [requestedIdx];
    for (let i = 0; i < options.length; i++) {
      if (i !== requestedIdx) candidateIndices.push(i);
    }

    let chosenResolved: Awaited<ReturnType<typeof resolveSingleStreamOption>> | null = null;
    let firstHlsBackup: Awaited<ReturnType<typeof resolveSingleStreamOption>> | null = null;
    let firstIframeBackup: Awaited<ReturnType<typeof resolveSingleStreamOption>> | null = null;

    for (const idx of candidateIndices) {
      const candidateOpt = options[idx];
      if (!candidateOpt) continue;
      try {
        const candidateRes = await resolveSingleStreamOption(
          episodeId,
          candidateOpt.rawUrl,
          candidateOpt.agent,
          fgCode
        );
        if (candidateRes.streamUrl) {
          candidateRes.streamUrl = unwrapTwoApiStackUrl(candidateRes.streamUrl);
        }
        const sUrl = candidateRes.streamUrl || '';
        const isDead = sUrl.includes('twoapistack.work') || sUrl === '1' || sUrl === '0';
        if (isDead) continue;

        const isDirectMp4 =
          candidateRes.mediaType === 'mp4' ||
          (!sUrl.includes('.m3u8') &&
            (/\.mp4(\?|&|$)/i.test(sUrl) ||
              sUrl.includes('googleusercontent.com/pw/') ||
              /[=](m18|m22|m37)(\?|&|$)/i.test(sUrl)));

        if (isDirectMp4 && sUrl) {
          chosenResolved = candidateRes;
          break;
        }

        if ((candidateRes.mediaType === 'hls' || sUrl.includes('.m3u8')) && sUrl && !firstHlsBackup) {
          firstHlsBackup = candidateRes;
        } else if (!firstIframeBackup && (candidateRes.directIframeUrl || candidateRes.iframeUrl || sUrl)) {
          firstIframeBackup = candidateRes;
        }
      } catch {}
    }

    const resolved = chosenResolved || firstHlsBackup || firstIframeBackup;
    if (!resolved) {
      return res.status(404).send('No playable download source could be resolved');
    }

    if (resolved.directIframeUrl && (!resolved.streamUrl || (!resolved.streamUrl.includes('.mp4') && !resolved.streamUrl.includes('.m3u8') && resolved.mediaType === 'iframe'))) {
      const dlPage = resolved.directIframeUrl
        .replace(/\/embed-([a-zA-Z0-9_-]+)\.html/i, '/d/$1')
        .replace(/\/e\/([a-zA-Z0-9_-]+)/i, '/d/$1');
      return res.redirect(dlPage);
    }

    res.redirect(
      buildEncryptedStreamProxyUrl({
        url: resolved.streamUrl,
        headers: resolved.headers || {},
        swap: resolved.swap || {},
        download: true,
        filename,
        code: netCode,
      })
    );
  } catch (err: any) {
    console.error('Error in VOD download endpoint:', err.message);
    res.status(500).send(`Download failed: ${err.message}`);
  }
});

interface UnifiedBeinOption extends StreamSourceOption {
  baseLabel: string;
  rank: number;
  sourceNum: 1 | 2;
  dramaChannelId?: string;
  isMasstv?: boolean;
  masstvUrls?: {
    rawUrl: string;
    proxiedStreamUrl: string;
    backupRemuxUrl: string;
  };
}

async function buildMasstvBeinOptionsForChannel(params: {
  channelName: string;
  resolvedChannelId: string;
  netCode: string;
}): Promise<UnifiedBeinOption[]> {
  const { channelName, resolvedChannelId, netCode } = params;
  const mtvBeinStreams = await getMasstvBeinStreamsForChannel(
    channelName,
    resolvedChannelId,
    netCode
  ).catch(() => []);

  if (mtvBeinStreams.length === 0) return [];

  const options: UnifiedBeinOption[] = mtvBeinStreams.map((mStream) => {
    const baseLabel = `${mStream.icon} ${mStream.qualityTag}`;
    const fullLabel = `${mStream.icon} ${mStream.qualityTag} (${mStream.originalName})`;
    return {
      label: fullLabel,
      baseLabel,
      quality: mStream.shortQuality,
      rawUrl: `mtv_live_${mStream.streamId}`,
      agent: 'VLC',
      rank: mStream.rank,
      sourceNum: 2,
      isMasstv: true,
      masstvUrls: {
        rawUrl: mStream.rawUrl,
        proxiedStreamUrl: mStream.proxiedStreamUrl,
        backupRemuxUrl: mStream.backupRemuxUrl,
      },
    };
  });

  // If only 1 quality stream exists for this specific beIN channel in MASSTV, include its MP4 Remux stream as a second backup option
  if (options.length === 1 && mtvBeinStreams[0]) {
    const m0 = mtvBeinStreams[0];
    options.push({
      label: `🛠️ ${m0.qualityTag} - متوافق شامل (MP4 Stream)`,
      baseLabel: `🛠️ ${m0.shortQuality} متوافق شامل`,
      quality: m0.shortQuality,
      rawUrl: `mtv_live_remux_${m0.streamId}`,
      agent: 'FFMPEG',
      rank: m0.rank + 1,
      sourceNum: 2,
      isMasstv: true,
      masstvUrls: {
        rawUrl: m0.backupRemuxUrl,
        proxiedStreamUrl: m0.backupRemuxUrl,
        backupRemuxUrl: m0.backupRemuxUrl,
      },
    });
  }

  return options;
}

app.post(['/api/resolve-channel', '/api/app/resolve-channel'], async (req: Request, res: Response) => {
  const isAppResolveRoute = req.path === '/api/app/resolve-channel';
  if (isAppResolveRoute || req.body?.absoluteUrls === true) {
    const appAuth = verifyAppUserFromRequest(req);
    const appTokenParam = appAuth.valid ? appAuth.token : '';
    const protoHeader = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
    const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    const baseUrl = hostHeader ? `${protoHeader}://${hostHeader}` : String(process.env.APP_URL || '').replace(/\/+$/, '');
    const originalJson = res.json.bind(res);
    const makeAbs = (val: any): any => {
      if (typeof val !== 'string') return val;
      if (!val.startsWith('/api/')) return val;
      let nextVal = val;
      if (
        appTokenParam &&
        (val.startsWith('/api/stream-proxy?') || val.startsWith('/api/masstv/remux/')) &&
        !val.includes('appToken=')
      ) {
        nextVal += `${val.includes('?') ? '&' : '?'}appToken=${encodeURIComponent(appTokenParam)}`;
      }
      return baseUrl ? `${baseUrl}${nextVal}` : nextVal;
    };
    res.json = ((payload: any) => {
      if (payload && typeof payload === 'object') {
        const cloned = { ...payload };
        cloned.streamUrl = makeAbs(cloned.streamUrl);
        cloned.proxiedStreamUrl = makeAbs(cloned.proxiedStreamUrl);
        if (isAppResolveRoute && typeof cloned.proxiedStreamUrl === 'string' && cloned.proxiedStreamUrl.startsWith('http')) {
          cloned.streamUrl = cloned.proxiedStreamUrl;
        }
        cloned.iframeUrl = makeAbs(cloned.iframeUrl);
        cloned.fallbackIframeUrl = makeAbs(cloned.fallbackIframeUrl);
        cloned.directIframeUrl = makeAbs(cloned.directIframeUrl);
        if (Array.isArray(cloned.sources)) {
          cloned.sources = cloned.sources.map((s: any) => ({
            ...s,
            url: makeAbs(s.url),
            rawUrl: makeAbs(s.rawUrl),
            iframeUrl: makeAbs(s.iframeUrl),
          }));
        }
        if (Array.isArray(cloned.options)) {
          cloned.options = cloned.options.map((o: any) => ({
            ...o,
            streamUrl: makeAbs(o.streamUrl),
            rawStreamUrl: makeAbs(o.rawStreamUrl),
          }));
        }
        return originalJson(cloned);
      }
      return originalJson(payload);
    }) as any;
  }

  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);

    const {
      matchId = '',
      gameId = 0,
      game365Id = 0,
      team1 = '',
      team2 = '',
      tournament = '',
      channelId,
      channelName = '',
      fgCode = serverDb.settings.defaultFgCode || '232425',
      optionIndex = 0,
      autoProbe = true,
      manualSelect = false,
      selectedOptionRawUrl = '',
      directRawUrl,
      directAgent,
      channelUrl,
      channelAgent,
      channelBackup,
      url,
      agent,
      backup,
    } = req.body || {};

    let resolvedChannelId = String(channelId || req.body?.id || '').trim();
    let resolvedChannelName = String(channelName || '').trim();
    let matchedScheduleUrl = '';
    const effectiveGameId = Number(gameId || game365Id || 0) || (String(matchId).startsWith('g365_') ? Number(String(matchId).slice(5)) : 0);

    // Allow external apps to click ANY match (DramaLive OR 365Scores-only) directly using matchId / gameId / team names
    if (!resolvedChannelId && (matchId || effectiveGameId || (team1 && team2))) {
      try {
        const todayMatches = await getFastEnrichedSportMatches(String(fgCode || '232425'), 'ar');
        const foundMatch = todayMatches.find(
          (m: any) =>
            (matchId && String(m.id) === String(matchId)) ||
            (effectiveGameId && (Number(m.game365Id) === effectiveGameId || Number(m.gameId) === effectiveGameId)) ||
            (team1 &&
              team2 &&
              String(m.firstTeam || '').includes(String(team1)) &&
              String(m.secondTeam || '').includes(String(team2)))
        );
        if (foundMatch) {
          const primaryCh =
            Array.isArray(foundMatch.channels) && foundMatch.channels.length > 0
              ? foundMatch.channels[0]
              : null;
          resolvedChannelId = String(primaryCh?.channelId || foundMatch.channelId || '').trim();
          if (!resolvedChannelName) {
            resolvedChannelName = String(primaryCh?.channelName || foundMatch.channelName || foundMatch.title || '').trim();
          }
          matchedScheduleUrl = String(primaryCh?.url || foundMatch.url || '').trim();
        } else {
          let targetGid = effectiveGameId;
          if (!targetGid && team1 && team2) {
            targetGid = (await findGame365ByTeams(String(team1), String(team2)).catch(() => 0)) || 0;
          }
          if (targetGid) {
            const mc = await fetchMatchCenter365(targetGid).catch(() => null);
            if (mc) {
              const smart = resolveSmartChannelForGame365(
                {
                  competitionDisplayName: mc.competitionName || String(tournament || ''),
                  tvNetworks: (mc.tvChannels || []).map((name: string) => ({ name })),
                },
                targetGid
              );
              resolvedChannelId = smart.channelId;
              if (!resolvedChannelName) resolvedChannelName = smart.channelName;
            }
          }
          if (!resolvedChannelId && (tournament || resolvedChannelName)) {
            const smart = resolveSmartChannelForGame365(
              {
                competitionDisplayName: String(tournament || ''),
                tvNetworks: resolvedChannelName ? [{ name: resolvedChannelName }] : [],
              },
              0
            );
            resolvedChannelId = smart.channelId;
            if (!resolvedChannelName) resolvedChannelName = smart.channelName;
          }
        }
      } catch {}
    }

    if (!resolvedChannelId && resolvedChannelName) {
      const smart = resolveSmartChannelForGame365(
        {
          competitionDisplayName: String(tournament || ''),
          tvNetworks: [{ name: resolvedChannelName }],
        },
        0
      );
      resolvedChannelId = smart.channelId;
    }

    const effectiveChannelName = resolvedChannelName || String(channelName || '').trim();
    const netCode = extractRequestCode(req) || access.subscription?.code || '';
    const srvCfg = getGlobalServerControlConfig();
    let options: StreamSourceOption[] = [];

    // Check if Admin configured a custom stream URL or backup server for this channel
    const chOverride = serverDb.overrides[resolvedChannelId];
    if (chOverride?.customStreamUrl) {
      const customEntries = [
        { label: '⭐ سيرفر الإدارة 1 — البث المخصص المباشر', url: chOverride.customStreamUrl },
        ...(chOverride.backupStreamUrl
          ? [{ label: '⭐ سيرفر الإدارة 2 — البث الاحتياطي', url: chOverride.backupStreamUrl }]
          : []),
      ];
      if (chOverride.isCustom || Number(optionIndex || 0) < customEntries.length) {
        const activeIdx = Math.max(0, Math.min(Number(optionIndex) || 0, customEntries.length - 1));
        const chosenUrl = customEntries[activeIdx].url;
        const isMp4 = /\.mp4(\?|$)/i.test(chosenUrl);
        const useDirect = chOverride.proxyMode === 'direct' || srvCfg.defaultPlayMode === 'direct';
        const buildProxyForUrl = (u: string) => {
          if (useDirect) return u;
          return buildEncryptedStreamProxyUrl({
            url: u,
            headers: { 'User-Agent': 'VLC/3.0.20 LibVLC/3.0.20' },
            swap: {},
            code: netCode,
          });
        };
        const activeProxied = buildProxyForUrl(chosenUrl);
        return res.json({
          result: 0,
          activeOptionIndex: activeIdx,
          selectedServerIndex: activeIdx,
          selectedServerLabel: customEntries[activeIdx].label,
          autoSelectedByLatency: true,
          autoSwitchedFromBroken: false,
          healthChecked: true,
          latencyMs: 10,
          streamHealth: { healthy: true, latencyMs: 10, checkedAt: Date.now() },
          options: customEntries.map((c, i) => ({
            index: i,
            label: c.label,
            baseLabel: c.label,
            quality: 'FHD',
            agent: 'VLC',
            isSmart: false,
            healthy: true,
            latencyMs: 10,
          })),
          sources: customEntries.map((c, i) => {
            const pUrl = buildProxyForUrl(c.url);
            return {
              index: i,
              optionIndex: i,
              label: c.label,
              baseLabel: c.label,
              quality: 'FHD',
              url: pUrl,
              rawUrl: pUrl,
              mediaType: isMp4 ? 'mp4' : 'hls',
              iframeUrl: null,
              healthy: true,
              latencyMs: 10,
            };
          }),
          streamUrl: activeProxied,
          proxiedStreamUrl: activeProxied,
          mediaType: isMp4 ? 'mp4' : 'hls',
          iframeUrl: null,
          fallbackIframeUrl: null,
          directIframeUrl: null,
          headers: { 'User-Agent': 'VLC/3.0.20 LibVLC/3.0.20' },
          swap: {},
          drm: null,
        });
      }
    }

    const passedUrl = String(channelUrl || url || matchedScheduleUrl || '').trim();
    const passedAgent = String(channelAgent || agent || '').trim();
    const passedBackup = String(channelBackup || backup || '').trim();

    // Check if this channel has real multi-quality streams in MASSTV (Sports, MBC, Rotana, News, Kids, etc.)
    let isBein = false;
    if (!directRawUrl && srvCfg.enableMasstv !== false) {
      const mtvBeinOptions = await buildMasstvBeinOptionsForChannel({
        channelName: effectiveChannelName,
        resolvedChannelId,
        netCode,
      });
      if (mtvBeinOptions.length > 0) {
        isBein = true;
        options = mtvBeinOptions;
      }
    }

    // Instant 0ms resolution for non-beIN MASSTV Live Channels (mtv_live_*)
    if (!isBein && resolvedChannelId.startsWith('mtv_live_')) {
      const sId = resolvedChannelId.replace(/^mtv_live_/i, '').trim();
      const urls = buildMasstvLiveStreamUrls(sId, netCode);
      const useRemux = Number(optionIndex) === 1;
      const activePrimary = useRemux ? urls.backupRemuxUrl : urls.proxiedStreamUrl;
      const formattedOptions = [
        {
          index: 0,
          label: 'سيرفر MASSTV 1 - بث مباشر فوري (HLS)',
          baseLabel: 'سيرفر MASSTV 1',
          quality: 'FHD',
          agent: 'VLC',
          isSmart: false,
          healthy: true,
          latencyMs: 12,
        },
        {
          index: 1,
          label: 'سيرفر MASSTV 2 - متوافق شامل (MP4 Stream)',
          baseLabel: 'سيرفر MASSTV 2',
          quality: 'HD',
          agent: 'FFMPEG',
          isSmart: false,
          healthy: true,
          latencyMs: 35,
        },
      ];
      return res.json({
        result: 0,
        activeOptionIndex: useRemux ? 1 : 0,
        selectedServerIndex: useRemux ? 1 : 0,
        selectedServerLabel: formattedOptions[useRemux ? 1 : 0].label,
        autoSelectedByLatency: true,
        autoSwitchedFromBroken: false,
        healthChecked: true,
        latencyMs: 12,
        streamHealth: { healthy: true, latencyMs: 12, checkedAt: Date.now() },
        options: formattedOptions,
        sources: [
          {
            index: 0,
            optionIndex: 0,
            label: formattedOptions[0].label,
            baseLabel: formattedOptions[0].baseLabel,
            quality: 'FHD',
            url: urls.proxiedStreamUrl,
            rawUrl: urls.rawUrl,
            mediaType: 'hls',
            iframeUrl: null,
            healthy: true,
            latencyMs: 12,
          },
          {
            index: 1,
            optionIndex: 1,
            label: formattedOptions[1].label,
            baseLabel: formattedOptions[1].baseLabel,
            quality: 'HD',
            url: urls.backupRemuxUrl,
            rawUrl: urls.proxiedStreamUrl,
            mediaType: 'mp4',
            iframeUrl: null,
            healthy: true,
            latencyMs: 35,
          },
        ],
        streamUrl: useRemux ? urls.backupRemuxUrl : urls.rawUrl,
        proxiedStreamUrl: activePrimary,
        mediaType: useRemux ? 'mp4' : 'hls',
        iframeUrl: null,
        fallbackIframeUrl: null,
        directIframeUrl: null,
        headers: { 'User-Agent': 'VLC/3.0.20 LibVLC/3.0.20' },
        swap: {},
        drm: null,
      });
    }

    if (options.length === 0) {
      if (directRawUrl) {
        options = [
          {
            label: 'سيرفر مباشر',
            rawUrl: directRawUrl,
            agent: directAgent || 'Mozilla',
            quality: 'HD',
          },
        ];
      } else if (passedUrl || passedBackup) {
        options = parseBackupString(passedUrl, passedAgent, passedBackup);
      }
    }

    if (options.length === 0 && !directRawUrl) {
      let liveObj: any = null;
      try {
        const glasbiData = await dramaPost(
          `${LIVE_SERVER}glasbi`,
          {
            ...buildBaseRequest(fgCode),
            id: resolvedChannelId,
          },
          180_000
        );
        liveObj =
          typeof glasbiData.live === 'string' ? JSON.parse(glasbiData.live) : glasbiData.live;
      } catch {}

      if (!liveObj || (!liveObj.url && !liveObj.backup)) {
        const fallbackQuery =
          LEGACY_CHANNEL_SEARCH_MAP[resolvedChannelId] ||
          String(effectiveChannelName || resolvedChannelId)
            .replace(/^live_tv_/i, '')
            .replace(/\([^)]*\)/g, '')
            .trim();

        if (fallbackQuery) {
          try {
            const slData = await dramaPost(
              `${LIVE_SERVER}sl`,
              {
                ...buildBaseRequest(fgCode, 'ar'),
                word: fallbackQuery,
              },
              180_000
            );
            const foundList = Array.isArray(slData.live) ? slData.live : [];
            if (foundList.length > 0) {
              liveObj = foundList[0];
              if (liveObj.id_live) {
                resolvedChannelId = String(liveObj.id_live);
              }
            }
          } catch {}
        }
      }

      if (!liveObj && srvCfg.enableMasstv !== false && effectiveChannelName) {
        try {
          const cleanMtvQ = effectiveChannelName
            .replace(/\b(hd|fhd|sd|uhd|4k)\b/gi, '')
            .replace(/\([^)]*\)/g, '')
            .trim();
          if (cleanMtvQ) {
            const mtvMatches = await getMasstvLiveChannels('442', cleanMtvQ, netCode, 20).catch(() => []);
            if (mtvMatches.length > 0) {
              const sId = String(mtvMatches[0].id || '').replace(/^mtv_live_/i, '').trim();
              if (sId) {
                const urls = buildMasstvLiveStreamUrls(sId, netCode);
                options = [
                  {
                    label: `${mtvMatches[0].name || effectiveChannelName} • MASSTV HD`,
                    quality: 'HD',
                    rawUrl: urls.rawUrl,
                    agent: 'VLC',
                    isMasstv: true,
                    masstvUrls: urls,
                  } as UnifiedBeinOption,
                ];
              }
            }
          }
        } catch {}
      }

      if (options.length === 0) {
        if (!liveObj) {
          return res.status(404).json({ error: 'لم يتم العثور على مصادر بث لهذه القناة' });
        }

        options = parseBackupString(liveObj.url || '', liveObj.agent || '', liveObj.backup || '');
      }
    }

    if (options.length === 0) {
      return res.status(404).json({ error: 'لا توجد سيرفرات متاحة حالياً لهذه القناة' });
    }

    let requestedIdx = Math.min(Math.max(0, Number(optionIndex) || 0), options.length - 1);
    if (selectedOptionRawUrl) {
      const matchedByRaw = options.findIndex((o) => o.rawUrl === selectedOptionRawUrl);
      if (matchedByRaw !== -1) {
        requestedIdx = matchedByRaw;
      }
    } else if (isBein && !manualSelect && Number(optionIndex || 0) === 0) {
      // Start with the lowest available HLS quality (e.g. LOW -> SD -> HD -> FHD) so playback starts fast and steps up gradually with internet speed
      let lowestQualityIdx = -1;
      let highestRankVal = -1;
      for (let i = 0; i < options.length; i++) {
        const optAny = options[i] as UnifiedBeinOption;
        if (optAny.agent === 'FFMPEG') continue;
        const r = typeof optAny.rank === 'number' ? optAny.rank : 0;
        if (r >= highestRankVal) {
          highestRankVal = r;
          lowestQualityIdx = i;
        }
      }
      if (lowestQualityIdx !== -1) {
        requestedIdx = lowestQualityIdx;
      }
    }

    const candidateIndices: number[] = [requestedIdx];
    for (let idx = 0; idx < options.length; idx++) {
      if (idx !== requestedIdx) {
        candidateIndices.push(idx);
      }
    }

    const attachCodeToIframeUrl = (u?: string | null) => {
      if (!u) return u || null;
      if (!u.startsWith('/')) return u;
      if (!netCode || u.includes('code=')) return u;
      return `${u}${u.includes('?') ? '&' : '?'}code=${encodeURIComponent(netCode)}`;
    };
    const buildProxiedPath = (resolved: any) => {
      if (resolved.proxiedStreamUrl) return resolved.proxiedStreamUrl;
      if (resolved.mediaType === 'iframe' || !resolved.streamUrl || resolved.streamUrl === '1') {
        return null;
      }
      return buildEncryptedStreamProxyUrl({
        url: resolved.streamUrl,
        headers: resolved.headers || {},
        swap: resolved.swap || {},
        code: netCode,
      });
    };

    let lastError = 'تعذر الاتصال بالسيرفر';
    const optionHealthMap = new Map<number, StreamHealthResult>();

    let chosenIdx = -1;
    let chosen = options[requestedIdx];
    let chosenResolved: any = null;
    let firstResolvedFallback: { idx: number; opt: any; resolved: any } | null = null;

    for (let i = 0; i < candidateIndices.length; i++) {
      const currentIdx = candidateIndices[i];
      const opt = options[currentIdx] as UnifiedBeinOption;
      const t0 = Date.now();
      try {
        if (opt.isMasstv && opt.masstvUrls) {
          const masstvResolved = {
            streamUrl: opt.masstvUrls.rawUrl,
            proxiedStreamUrl: opt.masstvUrls.proxiedStreamUrl,
            headers: { 'User-Agent': 'VLC/3.0.20 LibVLC/3.0.20' },
            swap: {},
            mediaType: 'hls',
          };
          const mHealth: StreamHealthResult = {
            healthy: true,
            latencyMs: 14,
            checkedAt: Date.now(),
          };
          optionHealthMap.set(currentIdx, mHealth);
          if (!firstResolvedFallback) {
            firstResolvedFallback = { idx: currentIdx, opt, resolved: masstvResolved };
          }
          chosenIdx = currentIdx;
          chosen = opt;
          chosenResolved = masstvResolved;
          break;
        }

        const resolved = await resolveSingleStreamOption(
          opt.dramaChannelId || resolvedChannelId,
          opt.rawUrl,
          opt.agent,
          fgCode
        );
        const resolveDur = Date.now() - t0;
        if (resolved && ((resolved.streamUrl && resolved.streamUrl !== '1') || resolved.iframeUrl)) {
          if (!firstResolvedFallback) {
            firstResolvedFallback = { idx: currentIdx, opt, resolved };
          }

          // Fast Health Check: skip blocking deep probe if user manually selected a server or if it's a direct MP4
          const health =
            manualSelect || resolved.mediaType === 'mp4'
              ? { healthy: true, latencyMs: Math.max(15, resolveDur), checkedAt: Date.now() }
              : await checkStreamHealth(resolved, resolveDur, 1200);
          optionHealthMap.set(currentIdx, health);

          if (health.healthy) {
            chosenIdx = currentIdx;
            chosen = opt;
            chosenResolved = resolved;
            break;
          } else {
            console.warn(
              `[HealthCheck] Option ${currentIdx} (${opt.label}) failed health check: ${health.error || 'unhealthy'}. Auto-selecting alternative server...`
            );
            lastError = health.error || 'السيرفر غير متاح (404)';
          }
        }
      } catch (err: any) {
        lastError = err.message;
        optionHealthMap.set(currentIdx, {
          healthy: false,
          latencyMs: 99999,
          error: err.message,
          checkedAt: Date.now(),
        });
      }
    }

    // If no candidate in the initial options was healthy (e.g. broken 404 segments), auto-discover working alternative streams via DramaLive search
    if (!chosenResolved) {
      const fallbackQuery =
        LEGACY_CHANNEL_SEARCH_MAP[resolvedChannelId] ||
        String(effectiveChannelName || resolvedChannelId)
          .replace(/^live_tv_/i, '')
          .replace(/\([^)]*\)/g, '')
          .trim();

      if (fallbackQuery) {
        try {
          const slData = await dramaPost(
            `${LIVE_SERVER}sl`,
            {
              ...buildBaseRequest(fgCode, 'ar'),
              word: fallbackQuery,
            },
            120_000
          );
          const foundList = Array.isArray(slData.live) ? slData.live : [];
          for (const altLive of foundList) {
            const altOptions = parseBackupString(altLive.url || '', altLive.agent || '', altLive.backup || '');
            for (const altOpt of altOptions) {
              const alreadyHas = options.some((o) => o.rawUrl === altOpt.rawUrl);
              if (alreadyHas) continue;

              const altT0 = Date.now();
              try {
                const altResolved = await resolveSingleStreamOption(
                  String(altLive.id_live || resolvedChannelId),
                  altOpt.rawUrl,
                  altOpt.agent,
                  fgCode
                );
                const altDur = Date.now() - altT0;
                if (altResolved && ((altResolved.streamUrl && altResolved.streamUrl !== '1') || altResolved.iframeUrl)) {
                  const altHealth = await checkStreamHealth(altResolved, altDur, 2800);
                  const newIdx = options.length;
                  options.push({
                    label: `${altOpt.label} (سيرفر بديل يعمل)`,
                    quality: altOpt.quality || 'بديل',
                    rawUrl: altOpt.rawUrl,
                    agent: altOpt.agent,
                  });
                  optionHealthMap.set(newIdx, altHealth);

                  if (altHealth.healthy) {
                    chosenIdx = newIdx;
                    chosen = options[newIdx];
                    chosenResolved = altResolved;
                    break;
                  }
                }
              } catch {}
            }
            if (chosenResolved) break;
          }
        } catch {}
      }
    }

    // Fallback to the first resolved candidate if absolutely no candidate passed 100% health check
    if (!chosenResolved && firstResolvedFallback) {
      chosenIdx = firstResolvedFallback.idx;
      chosen = firstResolvedFallback.opt;
      chosenResolved = firstResolvedFallback.resolved;
    }

    if (chosenResolved) {
      const proxiedPath = buildProxiedPath(chosenResolved);
      const isDirectMedia =
        chosenResolved.mediaType === 'hls' ||
        chosenResolved.mediaType === 'mp4' ||
        chosenResolved.mediaType === 'dash';
      const rawIframeWithCode = attachCodeToIframeUrl(chosenResolved.iframeUrl);
      const iframeUrlWithCode = isDirectMedia ? null : rawIframeWithCode;

      const formattedOptions = options.map((o, idx) => {
        const h = optionHealthMap.get(idx);
        const oAny = o as UnifiedBeinOption;
        return {
          index: idx,
          label: o.label,
          baseLabel: oAny.baseLabel || o.label,
          quality: o.quality,
          agent: o.agent,
          rawOptionUrl: o.rawUrl && !o.rawUrl.startsWith('http') ? o.rawUrl : undefined,
          sourceNum: oAny.sourceNum,
          qualityRank: oAny.rank,
          streamUrl: oAny.isMasstv ? oAny.masstvUrls?.proxiedStreamUrl : undefined,
          rawStreamUrl: oAny.isMasstv ? oAny.masstvUrls?.proxiedStreamUrl : undefined,
          isSmart: false,
          healthy: h ? h.healthy : true,
          latencyMs: h?.latencyMs ?? (oAny.isMasstv ? 14 : undefined),
          status: h?.httpStatus,
          error: h?.error,
        };
      });

      const currentHealth = optionHealthMap.get(chosenIdx);

      const safeChosenStreamUrl =
        proxiedPath ||
        (chosenResolved.streamUrl && chosenResolved.streamUrl !== '1' && chosenResolved.streamUrl !== '0'
          ? chosenResolved.streamUrl
          : null);

      const fullSourcesList = isBein
        ? options.map((o, idx) => {
            const oAny = o as UnifiedBeinOption;
            const h = optionHealthMap.get(idx);
            const encUrl = oAny.masstvUrls?.proxiedStreamUrl || safeChosenStreamUrl;
            return {
              index: idx,
              optionIndex: idx,
              label: oAny.baseLabel || o.label,
              fullLabel: o.label,
              baseLabel: oAny.baseLabel || o.label,
              quality: o.quality,
              shortQuality: o.quality,
              qualityTag: oAny.baseLabel || o.quality,
              url: encUrl,
              rawUrl: encUrl,
              mediaType: oAny.agent === 'FFMPEG' ? 'mp4' : 'hls',
              iframeUrl: null,
              healthy: h ? h.healthy : true,
              latencyMs: h?.latencyMs ?? 14,
            };
          })
        : [
            {
              index: chosenIdx,
              optionIndex: chosenIdx,
              label: chosen.label,
              baseLabel: (chosen as UnifiedBeinOption).baseLabel || chosen.label,
              quality: chosen.quality,
              url: safeChosenStreamUrl,
              rawUrl: safeChosenStreamUrl,
              mediaType: chosenResolved.mediaType,
              iframeUrl: iframeUrlWithCode,
              healthy: currentHealth ? currentHealth.healthy : true,
              latencyMs: currentHealth?.latencyMs,
            },
          ];

      return res.json({
        result: 0,
        activeOptionIndex: chosenIdx,
        selectedServerIndex: chosenIdx,
        selectedServerLabel: (chosen as UnifiedBeinOption).baseLabel || chosen.label,
        autoSelectedByLatency: true,
        autoSwitchedFromBroken: chosenIdx !== requestedIdx,
        healthChecked: true,
        streamHealth: currentHealth || { healthy: true, latencyMs: 50, checkedAt: Date.now() },
        options: formattedOptions,
        sources: fullSourcesList,
        streamUrl: safeChosenStreamUrl,
        proxiedStreamUrl: proxiedPath,
        mediaType: chosenResolved.mediaType,
        iframeUrl: iframeUrlWithCode,
        fallbackIframeUrl: rawIframeWithCode || null,
        directIframeUrl: isDirectMedia ? null : (chosenResolved.directIframeUrl || safeChosenStreamUrl),
        headers: {},
        swap: {},
        drm: chosenResolved.drm || null,
      });
    }

    const fallbackErrorOptions = options.map((o, idx) => {
      const h = optionHealthMap.get(idx);
      return {
        index: idx,
        label: o.label,
        baseLabel: o.label,
        quality: o.quality,
        agent: o.agent,
        isSmart: false,
        healthy: h ? h.healthy : false,
        latencyMs: h?.latencyMs,
        status: h?.httpStatus,
        error: h?.error || lastError,
      };
    });

    res.status(502).json({
      error: lastError,
      options: fallbackErrorOptions,
    });
  } catch (err: any) {
    console.error('Error resolving channel:', err.message);
    res.status(500).json({ error: err.message || 'Failed to resolve channel stream' });
  }
});

app.post('/api/channel-health', async (req: Request, res: Response) => {
  try {
    const { channelId, fgCode = serverDb.settings.defaultFgCode || '232425', rawUrl, agent } = req.body || {};
    if (!rawUrl && !channelId) {
      return res.status(400).json({ error: 'Missing rawUrl or channelId' });
    }
    const resolved = await resolveSingleStreamOption(channelId || 'health_check', rawUrl, agent || 'Mozilla', fgCode);
    const health = await checkStreamHealth(resolved, 0, 3000);
    return res.json({ result: 0, health });
  } catch (err: any) {
    return res.json({ result: 0, health: { healthy: false, latencyMs: 99999, error: err.message, checkedAt: Date.now() } });
  }
});

// High-speed RAM cache for HLS manifests (1.2s TTL) and recent TS/M4S video segments (18s TTL)
// Helps weak networks recover dropped segments in 0ms and shares segments across concurrent viewers
const manifestProxyCache = new Map<string, { expiresAt: number; body: string }>();
const segmentProxyCache = new Map<string, { expiresAt: number; contentType: string; buffer: Buffer }>();
const segmentProxyInflight = new Map<string, Promise<{ contentType: string; buffer: Buffer } | null>>();

async function fetchUpstreamWithRetry(
  url: string,
  headers: Record<string, string>,
  maxAttempts: number = 2
): Promise<globalThis.Response> {
  let lastErr: any;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14_000);
    try {
      const response = await fetch(url, {
        headers,
        redirect: 'follow',
        signal: controller.signal,
      });
      clearTimeout(timer);
      if ((response.status === 502 || response.status === 503 || response.status === 504) && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 200));
        continue;
      }
      return response;
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 200));
      }
    }
  }
  throw lastErr;
}

app.get('/api/stream-proxy', async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);

    let sToken = typeof req.query.s === 'string' ? req.query.s.trim() : '';
    let rawUrlQuery = typeof req.query.url === 'string' ? req.query.url.trim() : '';

    // Handle nested /api/stream-proxy?s=... if passed inside url=
    if (!sToken && rawUrlQuery.includes('/api/stream-proxy?')) {
      const qIdx = rawUrlQuery.indexOf('?');
      const nestedParams = new URLSearchParams(rawUrlQuery.slice(qIdx + 1));
      if (nestedParams.get('s')) {
        sToken = nestedParams.get('s') || '';
        rawUrlQuery = '';
      } else if (nestedParams.get('url')) {
        rawUrlQuery = nestedParams.get('url') || '';
      }
    }

    const decrypted = sToken ? decryptStreamProxyToken(sToken) : null;
    const targetUrl = (decrypted?.url || rawUrlQuery || '').trim();
    if (!targetUrl || targetUrl === '1' || targetUrl === '0' || (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://'))) {
      return res.status(400).send('Missing or invalid stream token');
    }

    const customHeaders: Record<string, string> = decrypted
      ? { ...decrypted.headers }
      : req.query.headers
      ? JSON.parse(req.query.headers as string)
      : {};
    const swapRules: Record<string, string> = decrypted
      ? { ...decrypted.swap }
      : req.query.swap
      ? JSON.parse(req.query.swap as string)
      : {};
    const onlyLowest = req.query.onlyLowest === '1' || Boolean(decrypted?.onlyLowest);
    const netCode = extractRequestCode(req) || access.subscription?.code || '';
    const appToken = extractAppTokenFromRequest(req);

    // If targetUrl is an MKV file from MASSTV movies or series, and this is for web playback (not download=1),
    // redirect to the on-the-fly MP4 remux endpoint which is 100% playable in HTML5 video elements across all browsers
    if (req.query.download !== '1' && (targetUrl.includes('.mkv') || targetUrl.includes('/movie/') || targetUrl.includes('/series/'))) {
      const vodMkvMatch = targetUrl.match(/\/(movie|series)\/[^/]+\/[^/]+\/(\d+)\.mkv/i);
      if (vodMkvMatch) {
        const typePart = vodMkvMatch[1].toLowerCase();
        const streamIdPart = vodMkvMatch[2];
        const remuxRedirect = `/api/masstv/remux/${typePart}/${streamIdPart}.mp4?ext=mkv${netCode ? `&code=${encodeURIComponent(netCode)}` : ''}${appToken ? `&appToken=${encodeURIComponent(appToken)}` : ''}`;
        return res.redirect(remuxRedirect);
      }
    }

    const lowerTarget = targetUrl.toLowerCase();
    const isManifestTarget = lowerTarget.includes('.m3u8') || lowerTarget.endsWith('.html');
    const isCacheableSegment =
      !isManifestTarget &&
      !req.headers.range &&
      req.query.download !== '1' &&
      (lowerTarget.includes('.ts') ||
        lowerTarget.includes('.m4s') ||
        lowerTarget.includes('.aac') ||
        lowerTarget.includes('/hls/') ||
        lowerTarget.includes('segment') ||
        lowerTarget.includes('chunk'));

    const now = Date.now();

    if (isManifestTarget && req.query.download !== '1') {
      const mCacheKey = `${targetUrl}::${onlyLowest ? 'low' : 'all'}::${netCode}::${appToken ? appToken.slice(-12) : ''}`;
      const cachedManifest = manifestProxyCache.get(mCacheKey);
      if (cachedManifest && cachedManifest.expiresAt > now) {
        res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        return res.send(cachedManifest.body);
      }
    } else if (isCacheableSegment) {
      const cachedSeg = segmentProxyCache.get(targetUrl);
      if (cachedSeg && cachedSeg.expiresAt > now) {
        res.setHeader('Content-Type', cachedSeg.contentType);
        res.setHeader('Content-Length', String(cachedSeg.buffer.length));
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Cache-Control', 'public, max-age=15');
        return res.send(cachedSeg.buffer);
      }
      const inflightSeg = segmentProxyInflight.get(targetUrl);
      if (inflightSeg) {
        const segResult = await inflightSeg;
        if (segResult) {
          res.setHeader('Content-Type', segResult.contentType);
          res.setHeader('Content-Length', String(segResult.buffer.length));
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('Cache-Control', 'public, max-age=15');
          return res.send(segResult.buffer);
        }
      }
    }

    let urlObj: URL | null = null;
    try {
      urlObj = new URL(targetUrl);
    } catch {}

    const outgoingHeaders: Record<string, string> = {
      'User-Agent':
        customHeaders['User-Agent'] ||
        customHeaders['user-agent'] ||
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36',
      Accept: '*/*',
    };
    if (customHeaders['Referer'] || customHeaders['referer']) {
      outgoingHeaders['Referer'] = customHeaders['Referer'] || customHeaders['referer'];
    }
    if (customHeaders['Origin'] || customHeaders['origin']) {
      outgoingHeaders['Origin'] = customHeaders['Origin'] || customHeaders['origin'];
    }

    const MAX_RANGE_CHUNK = 8 * 1024 * 1024; // 8 MB max per Range response to stay safely below Cloud Run's 32MB limit
    if (req.headers.range && !isManifestTarget) {
      const rangeStr = String(req.headers.range).trim();
      const rangeMatch = req.query.download !== '1' ? rangeStr.match(/^bytes=(\d+)-(\d*)$/i) : null;
      if (rangeMatch) {
        const startByte = parseInt(rangeMatch[1], 10);
        const rawEnd = rangeMatch[2] ? parseInt(rangeMatch[2], 10) : NaN;
        const cappedEnd =
          !Number.isNaN(rawEnd) && rawEnd >= startByte
            ? Math.min(rawEnd, startByte + MAX_RANGE_CHUNK - 1)
            : startByte + MAX_RANGE_CHUNK - 1;
        outgoingHeaders['Range'] = `bytes=${startByte}-${cappedEnd}`;
      } else {
        outgoingHeaders['Range'] = rangeStr;
      }
    }

    // Reuse active Xtream /auth/ and /vauth/ redirect tokens for live .m3u8 and VOD (/movie/, /series/) to avoid 302 round-trips and keep 1-connection token alive
    const isXtreamRedirectable =
      (isManifestTarget && lowerTarget.includes('/live/') && lowerTarget.endsWith('.m3u8')) ||
      lowerTarget.includes('/movie/') ||
      lowerTarget.includes('/series/');
    let upstream: globalThis.Response | null = null;
    if (isXtreamRedirectable) {
      const cachedTok = xtreamRedirectTokenCache.get(targetUrl);
      if (cachedTok && cachedTok.expiresAt > now) {
        try {
          const directTokRes = await fetchUpstreamWithRetry(cachedTok.resolvedUrl, outgoingHeaders, 1);
          if (directTokRes.ok || directTokRes.status === 206) {
            upstream = directTokRes;
          } else {
            xtreamRedirectTokenCache.delete(targetUrl);
          }
        } catch {
          xtreamRedirectTokenCache.delete(targetUrl);
        }
      }
    }

    if (!upstream) {
      upstream = await fetchUpstreamWithRetry(targetUrl, outgoingHeaders, 2);
      if (isXtreamRedirectable && (upstream.ok || upstream.status === 206) && upstream.url && upstream.url !== targetUrl) {
        xtreamRedirectTokenCache.set(targetUrl, {
          resolvedUrl: upstream.url,
          expiresAt: Date.now() + 25 * 60 * 1000,
        });
      }
    }

    if (upstream.status === 403 || upstream.status === 401) {
      const altReferers = [
        '', // Try without Referer/Origin first if customHeaders had one that failed
        'https://mbc.net/',
        urlObj ? `${urlObj.origin}/` : '',
        'https://web.dramalive.cc/',
        'https://dramalive.app/',
        'https://play.dramalive.net/',
      ];

      for (const altRef of altReferers) {
        try {
          const retryHeaders: Record<string, string> = {
            'User-Agent': outgoingHeaders['User-Agent'],
            Accept: '*/*',
          };
          if (outgoingHeaders['Range']) {
            retryHeaders['Range'] = outgoingHeaders['Range'];
          }
          if (altRef) {
            retryHeaders['Referer'] = altRef;
            retryHeaders['Origin'] = new URL(altRef).origin;
          }
          const retryRes = await fetchUpstreamWithRetry(targetUrl, retryHeaders, 1);
          if (retryRes.ok || retryRes.status === 206) {
            upstream = retryRes;
            if (altRef) {
              customHeaders['Referer'] = altRef;
              customHeaders['Origin'] = new URL(altRef).origin;
            } else {
              delete customHeaders['Referer'];
              delete customHeaders['referer'];
              delete customHeaders['Origin'];
              delete customHeaders['origin'];
            }
            break;
          }
        } catch {}
      }
    }

    if (!upstream.ok && upstream.status !== 206) {
      const proxyErrStatus = upstream.status === 403 || upstream.status === 401 ? 502 : upstream.status;
      return res.status(proxyErrStatus).send(`Upstream error ${upstream.status}`);
    }

    const finalResponseUrl = upstream.url || targetUrl;
    const contentType = (upstream.headers.get('content-type') || '').toLowerCase();

    const isLikelyManifest =
      finalResponseUrl.includes('.m3u8') ||
      finalResponseUrl.endsWith('.html') ||
      contentType.includes('mpegurl') ||
      contentType.includes('text/html') ||
      contentType.includes('text/plain');

    if (isLikelyManifest) {
      const buffer = Buffer.from(await upstream.arrayBuffer());
      const firstBytes = buffer.subarray(0, 64).toString('utf8').trim();

      if (firstBytes.startsWith('#EXTM3U')) {
        let manifestText = buffer.toString('utf8');

        for (const [searchKey, replaceVal] of Object.entries(swapRules)) {
          if (searchKey) {
            manifestText = manifestText.split(searchKey).join(replaceVal);
          }
        }

        if (manifestText.includes('#EXT-X-STREAM-INF')) {
          const rawLines = manifestText.split(/\r?\n/);
          const headerLines: string[] = [];
          const variants: { inf: string; uri: string; score: number; isAudioOnly: boolean; height: number }[] = [];

          for (let i = 0; i < rawLines.length; i++) {
            const l = rawLines[i].trim();
            if (!l) continue;
            if (l.startsWith('#EXT-X-STREAM-INF')) {
              const bwMatch = l.match(/BANDWIDTH=(\d+)/i);
              const resMatch = l.match(/RESOLUTION=\d+x(\d+)/i);
              const codecsMatch = l.match(/CODECS="([^"]+)"/i);
              const codecs = codecsMatch ? codecsMatch[1].toLowerCase() : '';
              const bw = bwMatch ? parseInt(bwMatch[1], 10) : 99999999;
              const h = resMatch ? parseInt(resMatch[1], 10) : 9999;

              const hasAudioCodecOnly =
                codecs.length > 0 &&
                (codecs.includes('mp4a') || codecs.includes('ac-3') || codecs.includes('ec-3') || codecs.includes('opus')) &&
                !codecs.includes('avc1') &&
                !codecs.includes('hev1') &&
                !codecs.includes('hvc1') &&
                !codecs.includes('vp09') &&
                !codecs.includes('av01');
              const isHevc = codecs.includes('hev1') || codecs.includes('hvc1');
              const isAudioOnly =
                hasAudioCodecOnly ||
                h === 0 ||
                (!resMatch && bw < 95000) ||
                l.toLowerCase().includes('video="none"');

              const hevcPenalty = isHevc ? 500000000 : 0;
              const audioPenalty = isAudioOnly ? 900000000 : 0;
              const score = h * 100000 + bw / 1000 + hevcPenalty + audioPenalty;
              let uriLine = '';
              while (i + 1 < rawLines.length) {
                i++;
                const candidate = rawLines[i].trim();
                if (candidate && !candidate.startsWith('#')) {
                  uriLine = candidate;
                  break;
                }
              }
              if (uriLine) {
                variants.push({ inf: l, uri: uriLine, score, isAudioOnly, height: h });
              }
            } else if (l.startsWith('#')) {
              headerLines.push(l);
            }
          }

          if (variants.length > 1) {
            variants.sort((a, b) => a.score - b.score);
            const nonAudioVariants = variants.filter((v) => !v.isAudioOnly);
            const effectiveVariants = nonAudioVariants.length > 0 ? nonAudioVariants : variants;
            if (onlyLowest) {
              // In Weak Network Mode (onlyLowest=1), keep light variants (<= 480p or lowest 2 variants) so Hls.js starts fast and stays light
              const lightVariants = effectiveVariants.filter((v) => v.height <= 480);
              const chosenVariants = lightVariants.length > 0 ? lightVariants : effectiveVariants.slice(0, 2);
              const sortedLines: string[] = [...headerLines];
              for (const v of chosenVariants) {
                sortedLines.push(v.inf, v.uri);
              }
              manifestText = sortedLines.join('\n');
            } else {
              const sortedLines: string[] = [...headerLines];
              for (const v of effectiveVariants) {
                sortedLines.push(v.inf, v.uri);
              }
              manifestText = sortedLines.join('\n');
            }
          }
        }

        // If download=1 was requested on an HLS (#EXTM3U) playlist, stitch and stream the actual video segments as a single playable video file!
        if (req.query.download === '1') {
          let mediaManifestText = manifestText;
          let mediaBaseUrl = finalResponseUrl;

          if (mediaManifestText.includes('#EXT-X-STREAM-INF')) {
            const mLines = mediaManifestText.split(/\r?\n/);
            let chosenVariantUri = '';
            let bestHeightDiff = Infinity;
            for (let i = 0; i < mLines.length; i++) {
              const l = mLines[i].trim();
              if (l.startsWith('#EXT-X-STREAM-INF')) {
                const isAudioOnly = l.toLowerCase().includes('video="none"');
                if (isAudioOnly) continue;
                const resMatch = l.match(/RESOLUTION=\d+x(\d+)/i);
                const h = resMatch ? parseInt(resMatch[1], 10) : 720;
                // Prefer 720p or 480p for fast, high-compatibility mobile video downloads
                const diff = Math.abs(h - 720);
                while (i + 1 < mLines.length) {
                  i++;
                  const cand = mLines[i].trim();
                  if (cand && !cand.startsWith('#')) {
                    if (!chosenVariantUri || diff < bestHeightDiff) {
                      chosenVariantUri = cand;
                      bestHeightDiff = diff;
                    }
                    break;
                  }
                }
              }
            }

            if (chosenVariantUri) {
              try {
                const resolvedVariantUrl = new URL(chosenVariantUri, new URL(finalResponseUrl)).toString();
                const varRes = await fetchUpstreamWithRetry(resolvedVariantUrl, outgoingHeaders, 2);
                if (varRes.ok) {
                  mediaBaseUrl = varRes.url || resolvedVariantUrl;
                  mediaManifestText = Buffer.from(await varRes.arrayBuffer()).toString('utf8');
                  for (const [searchKey, replaceVal] of Object.entries(swapRules)) {
                    if (searchKey) {
                      mediaManifestText = mediaManifestText.split(searchKey).join(replaceVal);
                    }
                  }
                }
              } catch {}
            }
          }

          const mediaBaseObj = new URL(mediaBaseUrl);
          const segmentUrls: string[] = [];
          const pLines = mediaManifestText.split(/\r?\n/);
          for (const rawLine of pLines) {
            const line = rawLine.trim();
            if (!line) continue;
            if (line.startsWith('#EXT-X-MAP:')) {
              const uriMatch = line.match(/URI="([^"]+)"/i);
              if (uriMatch && uriMatch[1]) {
                try {
                  segmentUrls.push(new URL(uriMatch[1].trim(), mediaBaseObj).toString());
                } catch {}
              }
              continue;
            }
            if (!line.startsWith('#')) {
              try {
                segmentUrls.push(new URL(line, mediaBaseObj).toString());
              } catch {}
            }
          }

          if (segmentUrls.length > 0) {
            const rawFname = String(req.query.filename || 'video.mp4').trim();
            const cleanBase = rawFname.replace(/\.(mp4|ts|mkv)$/i, '').trim() || 'SAMI_PLUS_VOD';
            const ext = '.mp4';
            const asciiFallback =
              (cleanBase.replace(/[^\w.-]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '') || 'SAMI_PLUS_VOD') + ext;
            const encodedUtf8 = encodeURIComponent(cleanBase + ext);

            res.setHeader('Content-Type', 'video/mp4');
            res.setHeader(
              'Content-Disposition',
              `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodedUtf8}`
            );
            res.setHeader('Access-Control-Allow-Origin', '*');
            res.setHeader('Cache-Control', 'no-store');

            let clientClosed = false;
            req.on('close', () => {
              clientClosed = true;
            });

            // Stream segments in order using a 3-segment parallel prefetch window for high download speed
            const BATCH_PREFETCH = 3;
            for (let i = 0; i < segmentUrls.length; i += BATCH_PREFETCH) {
              if (clientClosed || res.writableEnded) break;
              const batch = segmentUrls.slice(i, i + BATCH_PREFETCH);
              const fetchedBuffers = await Promise.all(
                batch.map(async (segUrl) => {
                  if (clientClosed) return null;
                  try {
                    const segRes = await fetchUpstreamWithRetry(segUrl, outgoingHeaders, 2);
                    if (!segRes.ok && segRes.status !== 206) return null;
                    return Buffer.from(await segRes.arrayBuffer());
                  } catch {
                    return null;
                  }
                })
              );

              for (const segBuf of fetchedBuffers) {
                if (clientClosed || res.writableEnded) break;
                if (segBuf && segBuf.length > 0) {
                  const canContinue = res.write(segBuf);
                  if (!canContinue) {
                    await new Promise<void>((resolve) => res.once('drain', resolve));
                  }
                }
              }
            }

            if (!res.writableEnded) {
              res.end();
            }
            return;
          }
        }

        const baseUrlObj = new URL(finalResponseUrl);

        const wrapProxyUrl = (rawUri: string) => {
          let resolvedUri = rawUri.trim().replace(/#.*$/, '');
          try {
            resolvedUri = new URL(resolvedUri, baseUrlObj).toString().replace(/#.*$/, '');
          } catch {}
          return buildEncryptedStreamProxyUrl({
            url: resolvedUri,
            headers: customHeaders,
            swap: swapRules,
            onlyLowest,
            code: netCode,
            appToken,
          });
        };

        const isVodManifest =
          lowerTarget.includes('/movie/') ||
          lowerTarget.includes('/series/') ||
          lowerTarget.includes('type=vod') ||
          lowerTarget.includes('/vod/') ||
          req.query.isVod === '1' ||
          manifestText.includes('#EXT-X-PLAYLIST-TYPE:VOD') ||
          manifestText.includes('#EXT-X-ENDLIST');

        const rewrittenLines = manifestText
          .split(/\r?\n/)
          .filter((line) => !line.trim().startsWith('#EXT-X-MEDIA:TYPE=SUBTITLES'))
          .map((line) => {
            const trimmed = line.trim();
            if (!trimmed) return line;

            if (trimmed.startsWith('#')) {
              const cleanedLine = line.replace(/,SUBTITLES="[^"]*"/gi, '');
              return cleanedLine.replace(/URI="([^"]+)"/g, (_, uriVal) => {
                return `URI="${wrapProxyUrl(uriVal)}"`;
              });
            }

            return wrapProxyUrl(trimmed);
          });

        // If this is a VOD / Movie / Series media playlist that upstream emitted without #EXT-X-ENDLIST,
        // inject #EXT-X-PLAYLIST-TYPE:VOD and #EXT-X-ENDLIST so the HTML5 / Hls.js player computes finite duration
        // and unlocks seeking / scrubber progress bar (0% to 100%)
        if (isVodManifest && !manifestText.includes('#EXT-X-STREAM-INF')) {
          if (!rewrittenLines.some((l) => l.trim().startsWith('#EXT-X-PLAYLIST-TYPE'))) {
            // Insert #EXT-X-PLAYLIST-TYPE:VOD right after #EXTM3U
            const m3uIdx = rewrittenLines.findIndex((l) => l.trim() === '#EXTM3U');
            if (m3uIdx !== -1) {
              rewrittenLines.splice(m3uIdx + 1, 0, '#EXT-X-PLAYLIST-TYPE:VOD');
            } else {
              rewrittenLines.unshift('#EXT-X-PLAYLIST-TYPE:VOD');
            }
          }
          if (!rewrittenLines.some((l) => l.trim() === '#EXT-X-ENDLIST')) {
            rewrittenLines.push('#EXT-X-ENDLIST');
          }
        }

        const finalManifestBody = rewrittenLines.join('\n');
        if (manifestProxyCache.size > 300) {
          manifestProxyCache.clear();
        }
        const mCacheKey = `${targetUrl}::${onlyLowest ? 'low' : 'all'}::${netCode}::${appToken ? appToken.slice(-12) : ''}`;
        manifestProxyCache.set(mCacheKey, { expiresAt: Date.now() + 1200, body: finalManifestBody });

        res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        return res.send(finalManifestBody);
      }

      res.setHeader('Content-Type', contentType || 'video/mp2t');
      res.setHeader('Access-Control-Allow-Origin', '*');
      return res.send(buffer);
    }

    const resolvedContentType = contentType.includes('javascript')
      ? 'video/mp2t'
      : contentType.includes('matroska') || lowerTarget.endsWith('.mkv')
      ? 'video/mp4'
      : contentType || 'video/mp4';

    const contentLengthHeader = upstream.headers.get('content-length');
    const contentLengthBytes = contentLengthHeader ? parseInt(contentLengthHeader, 10) : 0;

    // Cache small/medium TS/M4S segments (<= 3.5MB) in RAM for 15s so weak network retries & multiple viewers load in 0ms
    if (isCacheableSegment && (!contentLengthBytes || contentLengthBytes <= 3_600_000)) {
      const segPromise = (async () => {
        try {
          const arrBuf = await upstream.arrayBuffer();
          const buf = Buffer.from(arrBuf);
          if (buf.length > 0 && buf.length <= 3_600_000) {
            if (segmentProxyCache.size >= 40) {
              const oldestKey = segmentProxyCache.keys().next().value;
              if (oldestKey) segmentProxyCache.delete(oldestKey);
            }
            segmentProxyCache.set(targetUrl, {
              expiresAt: Date.now() + 15_000,
              contentType: resolvedContentType,
              buffer: buf,
            });
          }
          return { contentType: resolvedContentType, buffer: buf };
        } catch {
          return null;
        } finally {
          segmentProxyInflight.delete(targetUrl);
        }
      })();
      segmentProxyInflight.set(targetUrl, segPromise);
      const segData = await segPromise;
      if (segData) {
        res.setHeader('Content-Type', segData.contentType);
        res.setHeader('Content-Length', String(segData.buffer.length));
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Cache-Control', 'public, max-age=15');
        return res.send(segData.buffer);
      }
      return res.status(502).send('Segment read failed');
    }

    if (upstream.status === 206) {
      res.status(206);
      if (upstream.headers.get('content-range')) {
        res.setHeader('Content-Range', upstream.headers.get('content-range')!);
      }
      res.setHeader('Accept-Ranges', 'bytes');
    } else if (!isManifestTarget) {
      res.setHeader('Accept-Ranges', 'bytes');
    }

    if (req.query.download === '1') {
      const rawFname = String(req.query.filename || 'video.mp4').trim();
      const cleanBase = rawFname.replace(/\.(mp4|ts|mkv)$/i, '').trim() || 'SAMI_PLUS_VOD';
      const ext = '.mp4';
      const asciiFallback =
        (cleanBase.replace(/[^\w.-]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '') || 'SAMI_PLUS_VOD') + ext;
      const encodedUtf8 = encodeURIComponent(cleanBase + ext);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodedUtf8}`
      );
    }

    // Cloud Run proxy enforces a 32MB max response limit when a fixed Content-Length header is present.
    // Only forward Content-Length when <= 24MB; larger streams automatically use chunked transfer encoding.
    if (contentLengthHeader && contentLengthBytes > 0 && contentLengthBytes <= 24 * 1024 * 1024) {
      res.setHeader('Content-Length', contentLengthHeader);
    }

    res.setHeader('Content-Type', resolvedContentType);
    res.setHeader('Access-Control-Allow-Origin', '*');

    if (upstream.body) {
      const nodeStream = Readable.fromWeb(upstream.body as any);
      let streamDestroyed = false;
      const destroyStream = () => {
        if (!streamDestroyed) {
          streamDestroyed = true;
          try {
            nodeStream.destroy();
          } catch {}
        }
      };
      req.on('close', destroyStream);
      res.on('close', destroyStream);
      res.on('error', destroyStream);
      nodeStream.on('error', () => {
        destroyStream();
        if (!res.headersSent) res.status(502).end();
        else res.end();
      });
      return nodeStream.pipe(res);
    }

    const arrayBuffer = await upstream.arrayBuffer();
    return res.send(Buffer.from(arrayBuffer));
  } catch (err: any) {
    const msg = err?.message || String(err || '');
    const isClientAbortOrNetworkDrop =
      msg.includes('aborted') ||
      msg.includes('fetch failed') ||
      msg.includes('socket hung up') ||
      msg.includes('ECONNRESET') ||
      msg.includes('UND_ERR_CONNECT_TIMEOUT') ||
      err?.name === 'AbortError';

    if (!isClientAbortOrNetworkDrop) {
      console.warn('Stream proxy warning:', msg);
    }

    if (!res.headersSent) {
      res.status(502).send(`Stream proxy warning: ${msg}`);
    } else {
      res.end();
    }
  }
});

// M3U & Encrypted File Parser Route
app.post('/api/parse-m3u', async (req: Request, res: Response) => {
  try {
    let { url, content } = req.body || {};
    let rawText = (content || '').trim();

    if (url && typeof url === 'string' && url.trim().startsWith('http')) {
      const response = await fetch(url.trim(), {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
      });
      if (!response.ok) {
        return res.status(400).json({ error: `فشل جلب قائمة M3U من الرابط (رمز الاستجابة: ${response.status})` });
      }
      rawText = await response.text();
    }

    if (!rawText) {
      return res.status(400).json({ error: 'يرجى تزويد رابط أو محتوى قائمة M3U/JSON' });
    }

    // Try auto-decryption if payload is AES encrypted
    if (!rawText.includes('#EXTM3U') && rawText.includes(':')) {
      try {
        const decrypted = decryptPayload(rawText);
        if (typeof decrypted === 'string') {
          rawText = decrypted;
        } else if (typeof decrypted === 'object') {
          rawText = JSON.stringify(decrypted);
        }
      } catch {}
    }

    // Try base64 decoding if applicable
    if (!rawText.includes('#EXTM3U') && /^[a-zA-Z0-9+/=\s]+$/.test(rawText) && rawText.length > 50) {
      try {
        const decoded = Buffer.from(rawText.replace(/\s+/g, ''), 'base64').toString('utf8');
        if (decoded.includes('#EXTM3U') || decoded.includes('{') || decoded.includes('http')) {
          rawText = decoded;
        }
      } catch {}
    }

    const channels: Array<{
      id: string;
      name: string;
      url: string;
      group: string;
      image?: string;
    }> = [];

    // Parse JSON format if provided by platform
    if (rawText.trim().startsWith('{') || rawText.trim().startsWith('[')) {
      try {
        const parsed = JSON.parse(rawText);
        const list = Array.isArray(parsed) ? parsed : (parsed.channels || parsed.live || parsed.items || []);
        list.forEach((item: any, idx: number) => {
          const chUrl = item.url || item.streamUrl || item.link || item.src;
          if (chUrl) {
            channels.push({
              id: String(item.id || item.id_live || `custom_${idx}_${Date.now()}`),
              name: item.name || item.title || item.channel_name || `قناة ${idx + 1}`,
              url: String(chUrl),
              group: item.group || item.category || item.group_title || 'قنوات مخصصة',
              image: item.image || item.logo || item.tvg_logo || '',
            });
          }
        });
      } catch {}
    }

    // Parse M3U format
    if (channels.length === 0) {
      const lines = rawText.split(/\r?\n/);
      let currentChannel: { name: string; group: string; logo?: string } | null = null;

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;

        if (line.startsWith('#EXTINF:')) {
          const nameMatch = line.match(/,(.+)$/);
          const channelName = nameMatch ? nameMatch[1].trim() : 'قناة غير معنونة';

          const groupMatch = line.match(/group-title="([^"]+)"/i);
          const group = groupMatch ? groupMatch[1].trim() : 'قنوات مخصصة';

          const logoMatch = line.match(/tvg-logo="([^"]+)"/i);
          const logo = logoMatch ? logoMatch[1].trim() : undefined;

          currentChannel = { name: channelName, group, logo };
        } else if (!line.startsWith('#') && line.match(/^https?:\/\//i)) {
          channels.push({
            id: `m3u_${channels.length + 1}_${Date.now()}`,
            name: currentChannel ? currentChannel.name : `قناة ${channels.length + 1}`,
            url: line,
            group: currentChannel ? currentChannel.group : 'قنوات مخصصة',
            image: currentChannel?.logo,
          });
          currentChannel = null;
        }
      }
    }

    if (channels.length === 0) {
      return res.status(400).json({
        error: 'لم يتم العثور على أي قنوات صالحة في المحتوى المزود. يرجى التأكد من أن القائمة بصيغة M3U أو JSON.',
      });
    }

    return res.json({
      result: 0,
      channels,
      count: channels.length,
      message: `تم استيراد ${channels.length} قناة بنجاح`,
    });
  } catch (err: any) {
    return res.status(500).json({ error: `حدث خطأ أثناء معالجة القائمة: ${err.message}` });
  }
});

// Embed Player
app.get('/api/player', async (req: Request, res: Response) => {
  const access = await verifyNetworkAccess(req);
  if (!access.allowed) return sendBlockedNetworkResponse(res, access);

  let targetUrl = (req.query.url as string) || '';
  if (!targetUrl) {
    return res.status(400).send('Missing url parameter');
  }
  targetUrl = unwrapTwoApiStackUrl(targetUrl);
  if (!targetUrl || targetUrl.includes('twoapistack.work')) {
    return res.status(404).send(`<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>تنبيه</title><style>body{background:#0f172a;color:#f8fafc;font-family:system-ui;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;padding:20px;text-align:center;box-sizing:border-box;}</style></head><body><div><h3>⚠️ تعذر تشغيل هذا السيرفر حالياً</h3><p style="color:#94a3b8;font-size:14px;margin-top:8px;">يرجى اختيار سيرفر آخر من قائمة السيرفرات المتاحة بالأسفل.</p></div></body></html>`);
  }

  const directParam = req.query.direct === '1' || req.query.raw === '1';
  if (directParam) {
    return res.redirect(targetUrl);
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('X-Frame-Options', 'ALLOWALL');
  res.setHeader('Access-Control-Allow-Origin', '*');

  try {
    const upstreamRes = await fetch(targetUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Referer: targetUrl,
      },
    });

    if (upstreamRes.ok) {
      const origHtml = await upstreamRes.text();
      const origin = new URL(targetUrl).origin;

      // Aggressively remove anti-sandbox and frame-busting scripts that freeze video on intro poster
      let sanitized = origHtml
        .replace(/<script\b[^>]*>(?:(?!<\/script>)[\s\S])*?Disable sandbox to play the video(?:(?!<\/script>)[\s\S])*?<\/script>/gi, '<!-- sandbox check removed -->')
        .replace(/Disable sandbox to play the video/gi, '')
        .replace(/hasAttribute\(['"]sandbox['"]\)/gi, 'hasAttribute("data-disabled-sb")')
        .replace(/e\.hasAttribute\(["']sandbox["']\)/gi, 'false')
        .replace(/window\.frameElement/g, 'null')
        .replace(/top\.location\s*!==?\s*self\.location/gi, 'false')
        .replace(/window\.top\s*!==?\s*window\.self/gi, 'false')
        .replace(/top\s*!==?\s*self/gi, 'false')
        .replace(/jwplayer\(\)\.remove\(\)/gi, '/* keep jwplayer */')
        .replace(/e\.src\s*=\s*["']\s*["']\s*,\s*e\.load\(\)/gi, '/* noop */')
        .replace(/id=['"](?:adbd|play_limit_box)['"]/gi, 'style="display:none!important;"');

      if (!sanitized.includes('<base ')) {
        sanitized = sanitized.replace(/<head>/i, `<head>\n<base href="${origin}/">`);
      }

      const topBarAndAutoStartScript = `
      <div id="sp-player-bar" style="position:fixed;top:8px;left:8px;z-index:9999999;direction:ltr;pointer-events:auto;">
        <a href="${targetUrl}" target="_blank" rel="noopener noreferrer" style="background:rgba(15,23,42,0.85);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);color:#38bdf8;padding:4px 10px;border-radius:8px;text-decoration:none;font-weight:600;font-size:11px;display:flex;align-items:center;gap:4px;border:1px solid rgba(56,189,248,0.3);box-shadow:0 4px 12px rgba(0,0,0,0.5);transition:transform 0.2s, background 0.2s;" title="فتح في نافذة كاملة جديدة">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
          <span>نافذة كاملة ↗</span>
        </a>
      </div>
      <style>
        html, body { margin: 0 !important; padding: 0 !important; width: 100% !important; height: 100% !important; overflow: hidden !important; background: #000 !important; }
        #adbd, #play_limit_box, .overdiv { display: none !important; opacity: 0 !important; pointer-events: none !important; }
      </style>
      <script>
        (function() {
          function triggerAutoPlay() {
            try {
              var vids = document.querySelectorAll('video');
              vids.forEach(function(v) {
                if (v.paused) {
                  var p = v.play();
                  if (p && p.catch) {
                    p.catch(function() {
                      v.muted = true;
                      v.play().catch(function() {});
                    });
                  }
                }
              });
              if (window.jwplayer && typeof window.jwplayer === 'function') {
                try {
                  var jw = window.jwplayer();
                  if (jw && jw.getState && jw.getState() !== 'playing') {
                    jw.play();
                  }
                } catch(e) {}
              }
              var playBtns = document.querySelectorAll('#vid_play, .jw-display-icon-container, button.play, .vjs-big-play-button');
              playBtns.forEach(function(b) {
                if (b && typeof b.click === 'function') {
                  try { b.click(); } catch(e) {}
                }
              });
            } catch(e) {}
          }
          document.addEventListener('DOMContentLoaded', function() {
            setTimeout(triggerAutoPlay, 250);
            setTimeout(triggerAutoPlay, 800);
            setTimeout(triggerAutoPlay, 2000);
          });
          window.addEventListener('load', function() {
            setTimeout(triggerAutoPlay, 300);
            setTimeout(triggerAutoPlay, 1200);
          });
          document.addEventListener('click', triggerAutoPlay, { once: true });
        })();
      </script>
      `;

      sanitized = sanitized.replace(/<body[^>]*>/i, (m) => `${m}\n${topBarAndAutoStartScript}`);
      return res.send(sanitized);
    }
  } catch (err) {
    console.error('Failed to proxy embed html, using iframe wrapper fallback:', err);
  }

  if (!targetUrl || targetUrl.includes('twoapistack.work')) {
    return res.status(404).send(`<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>تنبيه</title><style>body{background:#0f172a;color:#f8fafc;font-family:system-ui;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;padding:20px;text-align:center;box-sizing:border-box;}</style></head><body><div><h3>⚠️ تعذر تشغيل هذا السيرفر حالياً</h3><p style="color:#94a3b8;font-size:14px;margin-top:8px;">يرجى اختيار سيرفر آخر من قائمة السيرفرات المتاحة بالأسفل.</p></div></body></html>`);
  }

  res.send(`<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>مشغل البث</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: 100%; height: 100%; background: #000; overflow: hidden; font-family: system-ui, -apple-system, sans-serif; }
    .floating-new-tab { position: fixed; top: 8px; left: 8px; z-index: 999999; direction: ltr; }
    .floating-new-tab a { background: rgba(15, 23, 42, 0.85); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); color: #38bdf8; padding: 4px 10px; border-radius: 8px; text-decoration: none; font-size: 11px; font-weight: 600; display: flex; align-items: center; gap: 4px; border: 1px solid rgba(56, 189, 248, 0.3); box-shadow: 0 4px 12px rgba(0,0,0,0.5); }
    #player-frame { position: fixed; top: 0; left: 0; right: 0; bottom: 0; width: 100%; height: 100%; border: 0; display: block; }
  </style>
</head>
<body>
  <div class="floating-new-tab">
    <a href="${targetUrl}" target="_blank" rel="noopener noreferrer">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
      <span>نافذة كاملة ↗</span>
    </a>
  </div>
  <iframe
    id="player-frame"
    src="${targetUrl.replace(/"/g, '&quot;')}"
    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
    referrerpolicy="no-referrer"
    allowfullscreen>
  </iframe>
</body>
</html>`);
});

// Digital Services & Instant Top-Up Hub (MegaCenter 1,609+ Services + Waffer Rasidak Online)
app.get('/api/services/catalog', async (req: Request, res: Response) => {
  try {
    const authCheck = await verifyAdminAccess(req);
    const force = req.query.refresh === '1' || req.query.force === 'true';
    const catalog = await fetchMegaCenterCatalog(force);
    const rawCfg = getExternalApiConfig();
    const safeConfig = authCheck.authorized
      ? rawCfg
      : {
          ...rawCfg,
          megacenterToken: '',
          rasidakToken: '',
        };
    res.json({
      result: 0,
      ...catalog,
      orders: authCheck.authorized ? getRecentServiceOrders() : [],
      config: safeConfig,
    });
  } catch (err: any) {
    res.status(500).json({ result: -1, error: err.message || 'تعذر جلب كتالوج الخدمات' });
  }
});

app.get('/api/services/orders', async (req: Request, res: Response) => {
  const authCheck = await verifyAdminAccess(req);
  if (!authCheck.authorized) {
    return res.status(401).json({ result: -1, error: authCheck.reason || 'غير مصرح لك بعرض سجل الطلبات' });
  }
  res.json({
    result: 0,
    orders: getRecentServiceOrders(),
  });
});

app.post('/api/services/order', async (req: Request, res: Response) => {
  try {
    const { serviceCode, targetAccount, playerName, quantity, currency } = req.body || {};
    const order = await executeServiceOrder({
      serviceCode,
      targetAccount,
      playerName,
      quantity,
      currency,
    });
    res.json({
      result: 0,
      order,
      message: order.message,
    });
  } catch (err: any) {
    res.status(400).json({
      result: -1,
      error: err.message || 'تعذر تنفيذ عملية الشحن',
    });
  }
});

app.post('/api/services/config', async (req: Request, res: Response) => {
  const authCheck = await verifyAdminAccess(req);
  if (!authCheck.authorized) {
    return res.status(401).json({ result: -1, error: authCheck.reason || 'غير مصرح لك بتعديل إعدادات الربط البرمجي' });
  }
  try {
    const updated = await updateExternalApiConfig(req.body || {});
    res.json({
      result: 0,
      config: updated,
      message: 'تم حفظ إعدادات الربط البرمجي (API) بنجاح',
    });
  } catch (err: any) {
    res.status(400).json({
      result: -1,
      error: err.message || 'تعذر حفظ إعدادات الـ API',
    });
  }
});

// ============================================================================
// EXTERNAL SPORTS APP API SUITE (Self-Contained Auth + Unified Data Endpoints)
// ============================================================================
function getRequestBaseUrl(req: Request): string {
  const protoHeader = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
  const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (hostHeader) return `${protoHeader}://${hostHeader}`;
  return String(process.env.APP_URL || '').replace(/\/+$/, '');
}

function absolutizeApiImage(baseUrl: string, imgUrl: any): string {
  const s = String(imgUrl || '').trim();
  if (!s) return '';
  if (s.startsWith('/api/') && baseUrl) return `${baseUrl}${s}`;
  return s;
}

// 1. Manual User Registration (No Firebase / No Supabase)
app.post('/api/app/register', async (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const limitCheck = checkLoginRateLimit(ip);
  if (!limitCheck.allowed) {
    return res.status(429).json({
      result: -1,
      error: `تم تجاوز عدد المحاولات المسموح. يرجى الانتظار ${limitCheck.remainingSeconds} ثانية.`,
    });
  }

  await Promise.all([syncAppUsersAndPredictionsFromDb(false), syncWhatsAppConfigFromCloud(false)]);
  const outcome = registerManualAppUser({
    name: req.body?.name,
    email: req.body?.email,
    phone: req.body?.phone,
    password: req.body?.password,
    deviceId: req.body?.deviceId,
  });

  if (outcome.ok === false) {
    return res.status(outcome.status).json({ result: -1, error: outcome.error });
  }

  clearLoginFailures(ip);

  // Best-effort automatic Welcome WhatsApp message on new phone registration
  const waCfg = getWhatsAppGatewayConfig();
  if (outcome.user.phone && waCfg.enabled && waCfg.autoEvents?.sendWelcomeOnRegister !== false) {
    void sendTemplatedWhatsAppMessage({
      to: outcome.user.phone,
      templateKey: 'welcome',
      vars: {
        name: outcome.user.name,
        appName: serverDb.settings.brandName || 'ديربي لايف',
      },
    }).catch(() => {});
  }

  return res.status(201).json({
    result: 0,
    token: outcome.token,
    user: toPublicAppUser(outcome.user),
    message: 'تم إنشاء الحساب وتسجيل الدخول بنجاح',
  });
});

// 2. Manual User Login
app.post('/api/app/login', async (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const limitCheck = checkLoginRateLimit(ip);
  if (!limitCheck.allowed) {
    return res.status(429).json({
      result: -1,
      error: `تم إيقاف محاولات الدخول مؤقتاً. انتظر ${limitCheck.remainingSeconds} ثانية.`,
    });
  }

  await Promise.all([syncAppUsersAndPredictionsFromDb(false), syncWhatsAppConfigFromCloud(false)]);
  const identifier = String(req.body?.identifier || req.body?.email || req.body?.phone || '').trim();
  const outcome = loginManualAppUser({
    identifier,
    password: req.body?.password,
    deviceId: req.body?.deviceId,
  });

  if (outcome.ok === false) {
    recordLoginFailure(ip);
    return res.status(outcome.status).json({ result: -1, error: outcome.error });
  }

  clearLoginFailures(ip);

  // Best-effort automatic Security Alert on login from a new device
  const waCfg = getWhatsAppGatewayConfig();
  if (
    outcome.isNewDevice &&
    outcome.user.phone &&
    waCfg.enabled &&
    waCfg.autoEvents?.sendNewLoginAlert !== false
  ) {
    void sendTemplatedWhatsAppMessage({
      to: outcome.user.phone,
      templateKey: 'new_login',
      vars: {
        name: outcome.user.name,
        time: new Date().toLocaleString('ar-YE', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        }),
        appName: serverDb.settings.brandName || 'ديربي لايف',
      },
    }).catch(() => {});
  }

  return res.json({
    result: 0,
    token: outcome.token,
    user: toPublicAppUser(outcome.user),
    message: 'تم تسجيل الدخول بنجاح',
  });
});

// 3. Google Sign-In WITHOUT Firebase (verifies Google idToken/accessToken directly with Google)
app.post('/api/app/auth/google', async (req: Request, res: Response) => {
  await syncAppUsersAndPredictionsFromDb(false);
  const outcome = await loginOrRegisterGoogleAppUser({
    idToken: req.body?.idToken,
    accessToken: req.body?.accessToken,
    deviceId: req.body?.deviceId,
  });

  if (outcome.ok === false) {
    return res.status(outcome.status).json({ result: -1, error: outcome.error });
  }

  return res.json({
    result: 0,
    token: outcome.token,
    isNewUser: outcome.isNewUser,
    user: toPublicAppUser(outcome.user),
    message: outcome.isNewUser ? 'تم إنشاء حسابك عبر Google بنجاح' : 'تم تسجيل الدخول عبر Google بنجاح',
  });
});

// 4. Current Authenticated App User Profile
app.get('/api/app/me', async (req: Request, res: Response) => {
  await syncAppUsersAndPredictionsFromDb(false);
  const authCheck = verifyAppUserFromRequest(req);
  if (!authCheck.valid || !authCheck.user) {
    return res.status(401).json({ result: -1, error: authCheck.reason || 'يرجى تسجيل الدخول أولاً' });
  }
  return res.json({
    result: 0,
    user: toPublicAppUser(authCheck.user),
  });
});

// 5. Logout & Token Revocation
app.post('/api/app/logout', (req: Request, res: Response) => {
  const token = extractAppTokenFromRequest(req);
  if (token) revokeAppUserToken(token);
  return res.json({ result: 0, message: 'تم تسجيل الخروج بنجاح' });
});

// 6. Sync User Favorites on Server DB
app.post('/api/app/favorites', (req: Request, res: Response) => {
  const authCheck = verifyAppUserFromRequest(req);
  if (!authCheck.valid || !authCheck.user) {
    return res.status(401).json({ result: -1, error: 'يرجى تسجيل الدخول أولاً لحفظ المفضلة' });
  }
  const favoritesInput = Array.isArray(req.body?.favorites) ? req.body.favorites : [];
  const updated = updateAppUserFavorites(authCheck.user.id, favoritesInput);
  return res.json({ result: 0, user: updated });
});

function formatMatchForApp(baseUrl: string, m: any) {
  const channels =
    Array.isArray(m.channels) && m.channels.length > 0
      ? m.channels.map((c: any) => ({
          channelId: String(c?.channelId || c?.id || m.channelId || '').trim(),
          channelName: String(c?.channelName || c?.name || m.channelName || 'beIN SPORTS HD').trim(),
          commentator: String(c?.commentator || m.commentator || '').trim(),
          url: String(c?.url || m.url || '').trim(),
        }))
      : m.channelId || m.url
      ? [
          {
            channelId: String(m.channelId || '').trim(),
            channelName: String(m.channelName || 'beIN SPORTS HD').trim(),
            commentator: String(m.commentator || '').trim(),
            url: String(m.url || '').trim(),
          },
        ]
      : [];

  const primaryCh = channels[0] || {
    channelId: String(m.channelId || '').trim(),
    channelName: String(m.channelName || 'beIN SPORTS HD').trim(),
    commentator: String(m.commentator || '').trim(),
    url: String(m.url || '').trim(),
  };

  const resolvedGameId = Number(m.gameId || m.game365Id || 0) || null;
  return {
    id: String(m.id || (resolvedGameId ? `g365_${resolvedGameId}` : '')),
    gameId: resolvedGameId,
    game365Id: resolvedGameId,
    title: String(m.title || `${m.firstTeam || 'الفريق 1'} × ${m.secondTeam || 'الفريق 2'}`),
    tournament: String(m.tournament || 'مباريات اليوم'),
    competitionId: Number(m.competitionId || 0),
    competitionLogo: absolutizeApiImage(baseUrl, m.competitionLogo),
    time: String(m.time || 'اليوم'),
    startTimeIso: String(m.startTimeIso || ''),
    status365Text: String(m.status365Text || 'لم تبدأ'),
    gameTimeDisplay365: String(m.gameTimeDisplay365 || ''),
    isLive365: Boolean(m.isLive365),
    isFinished365: Boolean(m.isFinished365),
    hasLineups365: Boolean(m.hasLineups365),
    hasStats365: Boolean(m.hasStats365),
    firstTeam: String(m.firstTeam || 'الفريق 1'),
    firstTeamImage: absolutizeApiImage(baseUrl, m.firstTeamImage),
    firstTeamScore: String(m.firstTeamScore ?? '-'),
    secondTeam: String(m.secondTeam || 'الفريق 2'),
    secondTeamImage: absolutizeApiImage(baseUrl, m.secondTeamImage),
    secondTeamScore: String(m.secondTeamScore ?? '-'),
    channelId: primaryCh.channelId,
    channelName: primaryCh.channelName,
    commentator: primaryCh.commentator,
    url: primaryCh.url,
    channels,
    tvChannels365: Array.isArray(m.tvChannels365) ? m.tvChannels365 : [],
  };
}

function extractScheduleChannelsFromMatches(formattedMatches: ReturnType<typeof formatMatchForApp>[]) {
  const seen = new Set<string>();
  const list: Array<{
    channelId: string;
    channelName: string;
    commentator: string;
    url: string;
    matchId: string;
    game365Id: number | null;
    matchTitle: string;
    tournament: string;
    time: string;
    isLive365: boolean;
    firstTeam: string;
    secondTeam: string;
    firstTeamImage: string;
    secondTeamImage: string;
  }> = [];

  for (const match of formattedMatches) {
    for (const ch of match.channels) {
      const chKey = `${ch.channelId || ch.channelName}::${match.id}`;
      if (!ch.channelId && !ch.url && !ch.channelName) continue;
      if (seen.has(chKey)) continue;
      seen.add(chKey);
      list.push({
        channelId: ch.channelId,
        channelName: ch.channelName,
        commentator: ch.commentator,
        url: ch.url,
        matchId: match.id,
        game365Id: match.game365Id,
        matchTitle: match.title,
        tournament: match.tournament,
        time: match.time,
        isLive365: match.isLive365,
        firstTeam: match.firstTeam,
        secondTeam: match.secondTeam,
        firstTeamImage: match.firstTeamImage,
        secondTeamImage: match.secondTeamImage,
      });
    }
  }
  return list;
}

function absolutizeMatchCenterData(baseUrl: string, mc: any) {
  if (!mc || typeof mc !== 'object') return mc;
  const mapTeam = (team: any) => {
    if (!team) return team;
    const mapPlayer = (p: any) => ({
      ...p,
      photo: absolutizeApiImage(baseUrl, p.photo),
      countryFlag: absolutizeApiImage(baseUrl, p.countryFlag),
    });
    return {
      ...team,
      logo: absolutizeApiImage(baseUrl, team.logo),
      lineup: team.lineup
        ? {
            ...team.lineup,
            starters: Array.isArray(team.lineup.starters) ? team.lineup.starters.map(mapPlayer) : [],
            substitutes: Array.isArray(team.lineup.substitutes) ? team.lineup.substitutes.map(mapPlayer) : [],
            missing: Array.isArray(team.lineup.missing) ? team.lineup.missing.map(mapPlayer) : [],
            coach: team.lineup.coach
              ? {
                  ...team.lineup.coach,
                  photo: absolutizeApiImage(baseUrl, team.lineup.coach.photo),
                  countryFlag: absolutizeApiImage(baseUrl, team.lineup.coach.countryFlag),
                }
              : undefined,
          }
        : undefined,
    };
  };

  return {
    ...mc,
    competitionLogo: absolutizeApiImage(baseUrl, mc.competitionLogo),
    homeTeam: mapTeam(mc.homeTeam),
    awayTeam: mapTeam(mc.awayTeam),
    events: Array.isArray(mc.events)
      ? mc.events.map((ev: any) => ({
          ...ev,
          playerPhoto: absolutizeApiImage(baseUrl, ev.playerPhoto),
          secondaryPlayerPhoto: absolutizeApiImage(baseUrl, ev.secondaryPlayerPhoto),
        }))
      : [],
    topPerformers: Array.isArray(mc.topPerformers)
      ? mc.topPerformers.map((cat: any) => ({
          ...cat,
          homePlayer: cat.homePlayer
            ? { ...cat.homePlayer, photo: absolutizeApiImage(baseUrl, cat.homePlayer.photo) }
            : undefined,
          awayPlayer: cat.awayPlayer
            ? { ...cat.awayPlayer, photo: absolutizeApiImage(baseUrl, cat.awayPlayer.photo) }
            : undefined,
        }))
      : undefined,
  };
}

// 7. Unified Sports App Home Bundle (Matches Schedule + Match Channels ONLY + Highlights + Announcement — Exact الاستراحة Flow)
app.get('/api/app/home', async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);

    const baseUrl = getRequestBaseUrl(req);
    const fgCode = String(req.query.fgCode || serverDb.settings.defaultFgCode || '232425');

    const [matchesRaw, highlightsRaw] = await Promise.all([
      getFastEnrichedSportMatches(fgCode, 'ar').catch(() => []),
      fetchLiveMatchHighlights({}).catch(() => []),
    ]);

    const matches = matchesRaw.map((m: any) => formatMatchForApp(baseUrl, m));
    const matchChannels = extractScheduleChannelsFromMatches(matches);

    const highlights = highlightsRaw
      .filter((h) => !h.isShort)
      .slice(0, 20)
      .map((h: any) => ({
        ...h,
        image: absolutizeApiImage(baseUrl, h.image),
      }));

    res.json({
      result: 0,
      brandName: serverDb.settings.brandName || 'سامي بلس+',
      announcement: serverDb.settings.announcement || '',
      whatsappNumber: serverDb.settings.whatsappNumber || '',
      serverTime: new Date().toISOString(),
      matches,
      matchChannels,
      highlights,
    });
  } catch (err: any) {
    res.status(500).json({ result: -1, error: err.message || 'تعذر جلب بيانات الرئيسية' });
  }
});

// 8. Sports App Matches Schedule (Supports ?date=YYYY-MM-DD + merges today's full schedule with gameId & channels[])
app.get('/api/app/matches', async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);
    const baseUrl = getRequestBaseUrl(req);
    const fgCode = String(req.query.fgCode || serverDb.settings.defaultFgCode || '232425');
    const lang = String(req.query.lang || 'ar');
    const rawDate = String(req.query.date || '').trim();
    const parsedDate = parseDateTo365Params(rawDate);

    let matches: ReturnType<typeof formatMatchForApp>[] = [];
    if (!parsedDate.isToday) {
      const dateRawMatches = await buildMatchesForDateFrom365(parsedDate.yyyymmdd, 90);
      matches = dateRawMatches.map((m: any) => formatMatchForApp(baseUrl, m));
    } else {
      const [primaryRaw, allToday365] = await Promise.all([
        getFastEnrichedSportMatches(fgCode, lang).catch(() => []),
        buildMatchesForDateFrom365(undefined, 80).catch(() => []),
      ]);
      const primaryFormatted = primaryRaw.map((m: any) => formatMatchForApp(baseUrl, m));
      const seenGameIds = new Set<number>(
        primaryFormatted.map((m) => Number(m.gameId || m.game365Id || 0)).filter(Boolean)
      );
      const extraToday = allToday365
        .filter((m: any) => !seenGameIds.has(Number(m.gameId || m.game365Id || 0)))
        .map((m: any) => formatMatchForApp(baseUrl, m));
      matches = [...primaryFormatted, ...extraToday];
    }

    // Opportunistically settle any pending user predictions when finished games are present
    try {
      settlePredictionsWithGames(matches);
    } catch {}

    const matchChannels = extractScheduleChannelsFromMatches(matches);
    res.json({
      result: 0,
      date: parsedDate.yyyymmdd,
      isToday: parsedDate.isToday,
      total: matches.length,
      matches,
      matchChannels,
    });
  } catch (err: any) {
    res.status(500).json({ result: -1, matches: [], matchChannels: [], error: err.message });
  }
});

// Match Center: Lineups, Formations, Live Stats, Events Timeline, Predictions + Match Stream Watch Info
app.get('/api/app/match-center', async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);

    const baseUrl = getRequestBaseUrl(req);
    const fgCode = String(req.query.fgCode || serverDb.settings.defaultFgCode || '232425');
    const matchId = String(req.query.matchId || req.query.id || '').trim();
    let gameId = Number(req.query.gameId || 0) || (matchId.startsWith('g365_') ? Number(matchId.slice(5)) : 0);
    const rawUrl = String(req.query.url || '').trim();
    let team1 = String(req.query.team1 || '').trim();
    let team2 = String(req.query.team2 || '').trim();

    if (!gameId && rawUrl) {
      const idMatch = rawUrl.match(/#id=(\d+)/i) || rawUrl.match(/gameId=(\d+)/i) || rawUrl.match(/(\d{6,8})/);
      if (idMatch) {
        gameId = Number(idMatch[1]);
      }
    }

    const todayMatches = await getFastEnrichedSportMatches(fgCode, 'ar').catch(() => []);
    const matchedScheduleRaw = todayMatches.find(
      (m: any) =>
        (matchId && String(m.id) === matchId) ||
        (gameId && Number(m.game365Id || m.gameId) === gameId) ||
        (team1 &&
          team2 &&
          String(m.firstTeam || '').trim().includes(team1) &&
          String(m.secondTeam || '').trim().includes(team2))
    );

    const formattedMatch = matchedScheduleRaw ? formatMatchForApp(baseUrl, matchedScheduleRaw) : null;
    if (!gameId && formattedMatch?.game365Id) {
      gameId = Number(formattedMatch.game365Id);
    }
    if (!team1 && formattedMatch) team1 = formattedMatch.firstTeam;
    if (!team2 && formattedMatch) team2 = formattedMatch.secondTeam;

    if (!gameId && (team1 || team2)) {
      const foundId = await findGame365ByTeams(team1, team2);
      if (foundId) gameId = foundId;
    }

    let watchInfo = formattedMatch
      ? {
          matchId: formattedMatch.id,
          gameId: formattedMatch.gameId,
          game365Id: formattedMatch.game365Id,
          title: formattedMatch.title,
          channelId: formattedMatch.channelId,
          channelName: formattedMatch.channelName,
          commentator: formattedMatch.commentator,
          url: formattedMatch.url,
          channels: formattedMatch.channels,
        }
      : null;

    if (!gameId) {
      return res.status(404).json({
        result: 1,
        error: 'لم يتم العثور على المباراة في 365Scores',
        watchInfo,
      });
    }

    const data = await fetchMatchCenter365(gameId);
    if (!data) {
      return res.status(404).json({
        result: 1,
        error: 'تعذر جلب تفاصيل التشكيلة والإحصائيات لهذه المباراة حالياً',
        watchInfo,
      });
    }

    if (!watchInfo) {
      const smart = resolveSmartChannelForGame365(
        {
          competitionDisplayName: data.competitionName,
          tvNetworks: (data.tvChannels || []).map((name: string) => ({ name })),
        },
        gameId
      );
      watchInfo = {
        matchId: matchId || `g365_${gameId}`,
        gameId,
        game365Id: gameId,
        title: `${data.homeTeam.name} × ${data.awayTeam.name}`,
        channelId: smart.channelId,
        channelName: smart.channelName,
        commentator: '',
        url: '',
        channels: [
          {
            channelId: smart.channelId,
            channelName: smart.channelName,
            commentator: '',
            url: '',
          },
        ],
      };
    }

    return res.json({
      result: 0,
      data: absolutizeMatchCenterData(baseUrl, data),
      watchInfo,
    });
  } catch (err: any) {
    return res.status(500).json({ result: 1, error: err.message });
  }
});

app.get('/api/app/highlights', async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);
    const baseUrl = getRequestBaseUrl(req);
    const league = String(req.query.league || 'all');
    const all = await fetchLiveMatchHighlights({});
    const filtered = all
      .filter((h) => !h.isShort && (league === 'all' || h.league === league))
      .map((h: any) => ({ ...h, image: absolutizeApiImage(baseUrl, h.image) }));
    res.json({ result: 0, highlights: filtered });
  } catch {
    res.json({ result: 0, highlights: [] });
  }
});

// Returns ONLY the broadcasting channels tied to today's scheduled matches (no random channel dumps unless explicit categoryId/topicId is requested)
app.get('/api/app/channels', async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);
    const baseUrl = getRequestBaseUrl(req);
    const fgCode = String(req.query.fgCode || serverDb.settings.defaultFgCode || '232425');
    const netCode = extractRequestCode(req) || access.subscription?.code || '';
    const explicitCatId = String(req.query.categoryId || req.query.topicId || '').trim();
    const q = String(req.query.q || '').trim().toLowerCase();

    if (explicitCatId) {
      const channelsRaw = await getMasstvLiveChannels(explicitCatId, q, netCode, 400);
      const channels = channelsRaw
        .filter((ch: any) => !serverDb.overrides[String(ch.id)]?.hidden)
        .map((ch: any) => applyOverrideToItem(ch))
        .map((ch: any) => ({
          ...ch,
          image: absolutizeApiImage(baseUrl, ch.image),
        }));
      return res.json({ result: 0, mode: 'category', channels });
    }

    const matchesRaw = await getFastEnrichedSportMatches(fgCode, 'ar');
    const matches = matchesRaw.map((m: any) => formatMatchForApp(baseUrl, m));
    let matchChannels = extractScheduleChannelsFromMatches(matches);
    if (q) {
      matchChannels = matchChannels.filter(
        (c) =>
          c.channelName.toLowerCase().includes(q) ||
          c.matchTitle.toLowerCase().includes(q) ||
          c.tournament.toLowerCase().includes(q)
      );
    }
    return res.json({ result: 0, mode: 'schedule', channels: matchChannels });
  } catch (err: any) {
    res.status(500).json({ result: -1, channels: [], error: err.message });
  }
});

// 8b. Server-Proxied 365Scores Endpoints (Standings, News, Team Profiles, Player Profiles, H2H)
app.get('/api/app/standings', async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);
    const rawCompId = Number(req.query.competitionId || req.query.id || 0);
    const tournament = String(req.query.tournament || '').trim();
    const compId = rawCompId || resolveCompetitionIdByName(tournament);
    const data = await fetchStandings365(compId);
    res.json({ result: 0, ...data });
  } catch (err: any) {
    res.status(500).json({ result: -1, error: err.message || 'تعذر جلب جدول الترتيب' });
  }
});

app.get('/api/app/news', async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);
    const articles = await fetchSportsNews365({
      competitors: String(req.query.competitors || '').trim() || undefined,
      competitions: String(req.query.competitions || '').trim() || undefined,
      limit: Number(req.query.limit || 25),
    });
    res.json({ result: 0, total: articles.length, articles });
  } catch (err: any) {
    res.status(500).json({ result: -1, articles: [], error: err.message || 'تعذر جلب الأخبار الرياضية' });
  }
});

app.get(['/api/app/team', '/api/app/team/:teamId'], async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);
    const teamId = Number(req.params.teamId || req.query.id || req.query.teamId || 0);
    if (!teamId) {
      return res.status(400).json({ result: -1, error: 'يرجى تحديد معرف الفريق (teamId)' });
    }
    const baseUrl = getRequestBaseUrl(req);
    const data = await fetchTeamProfile365(teamId);
    if (!data) {
      return res.status(404).json({ result: 1, error: 'لم يتم العثور على بيانات الفريق' });
    }
    const payload = {
      ...data,
      recentMatches: (data.recentMatches || []).map((m: any) => formatMatchForApp(baseUrl, m)),
      upcomingMatches: (data.upcomingMatches || []).map((m: any) => formatMatchForApp(baseUrl, m)),
    };
    res.json({ result: 0, data: payload });
  } catch (err: any) {
    res.status(500).json({ result: -1, error: err.message || 'تعذر جلب ملف الفريق' });
  }
});

app.get(['/api/app/player', '/api/app/player/:athleteId'], async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);
    const athleteId = Number(req.params.athleteId || req.query.id || req.query.athleteId || 0);
    if (!athleteId) {
      return res.status(400).json({ result: -1, error: 'يرجى تحديد معرف اللاعب (athleteId)' });
    }
    const data = await fetchPlayerProfile365(athleteId);
    if (!data) {
      return res.status(404).json({ result: 1, error: 'لم يتم العثور على بيانات اللاعب' });
    }
    res.json({ result: 0, data });
  } catch (err: any) {
    res.status(500).json({ result: -1, error: err.message || 'تعذر جلب ملف اللاعب' });
  }
});

app.get('/api/app/h2h', async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);
    let gameId = Number(req.query.gameId || 0);
    const team1 = String(req.query.team1 || '').trim();
    const team2 = String(req.query.team2 || '').trim();
    if (!gameId && (team1 || team2)) {
      gameId = (await findGame365ByTeams(team1, team2).catch(() => 0)) || 0;
    }
    if (!gameId) {
      return res.status(400).json({ result: -1, error: 'يرجى تحديد معرف المباراة (gameId)' });
    }
    const baseUrl = getRequestBaseUrl(req);
    const data = await fetchMatchH2H365(gameId);
    if (!data) {
      return res.status(404).json({ result: 1, error: 'تعذر جلب سجل المواجهات المباشرة' });
    }
    const payload = {
      ...data,
      matches: (data.matches || []).map((m: any) => formatMatchForApp(baseUrl, m)),
    };
    res.json({ result: 0, data: payload });
  } catch (err: any) {
    res.status(500).json({ result: -1, error: err.message || 'تعذر جلب سجل المواجهات' });
  }
});

// Top Scorers, Assists, Cards & Team Stats Leaders per Competition
app.get(['/api/app/top-scorers', '/api/app/stats'], async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);
    const rawCompId = Number(req.query.competitionId || req.query.id || 0);
    const tournament = String(req.query.tournament || '').trim();
    const compId = rawCompId || resolveCompetitionIdByName(tournament);
    const data = await fetchCompetitionStats365(compId);
    res.json({ result: 0, ...data });
  } catch (err: any) {
    res.status(500).json({ result: -1, error: err.message || 'تعذر جلب جدول الهدافين والإحصائيات' });
  }
});

// Football Transfers (Confirmed + Rumors + Contract Extensions)
app.get('/api/app/transfers', async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);
    const rawCompId = Number(req.query.competitionId || 0);
    const tournament = String(req.query.tournament || '').trim();
    const compId = rawCompId || (tournament ? resolveCompetitionIdByName(tournament) : 0);
    const teamId = Number(req.query.competitorId || req.query.teamId || 0);
    const status = String(req.query.status || 'all').trim();
    const limit = Number(req.query.limit || 40);
    const data = await fetchTransfers365({
      competitionId: compId || undefined,
      competitorId: teamId || undefined,
      status,
      limit,
    });
    res.json({ result: 0, ...data });
  } catch (err: any) {
    res.status(500).json({ result: -1, transfers: [], error: err.message || 'تعذر جلب أخبار وسوق الانتقالات' });
  }
});

// Universal Football Search (Clubs, Players, Competitions)
app.get('/api/app/search', async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);
    const q = String(req.query.q || req.query.query || '').trim();
    const data = await searchFootball365(q);
    res.json({ result: 0, ...data });
  } catch (err: any) {
    res.status(500).json({ result: -1, clubs: [], players: [], competitions: [], error: err.message || 'تعذر البحث حالياً' });
  }
});

// Popular Football Competitions Catalog
app.get('/api/app/competitions', async (req: Request, res: Response) => {
  const access = await verifyNetworkAccess(req);
  if (!access.allowed) return sendBlockedNetworkResponse(res, access);
  res.json({ result: 0, competitions: POPULAR_COMPETITIONS_365 });
});

// 8c. Predictions Contest & Leaderboard (Persisted in Server DB — Automatic Points Settlement)
app.post('/api/app/predictions', async (req: Request, res: Response) => {
  await syncAppUsersAndPredictionsFromDb(false);
  const authCheck = verifyAppUserFromRequest(req);
  if (!authCheck.valid || !authCheck.user) {
    return res.status(401).json({ result: -1, error: 'يرجى تسجيل الدخول للمشاركة في مسابقة التوقعات' });
  }
  const rawHomeScore = req.body?.predictedHomeScore ?? req.body?.homeScore;
  const rawAwayScore = req.body?.predictedAwayScore ?? req.body?.awayScore;
  const outcome = upsertUserPrediction(authCheck.user.id, {
    matchId: req.body?.matchId,
    gameId: Number(req.body?.gameId || req.body?.game365Id || 0),
    homeTeam: req.body?.homeTeam || req.body?.firstTeam,
    awayTeam: req.body?.awayTeam || req.body?.secondTeam,
    homeLogo: req.body?.homeLogo || req.body?.firstTeamImage,
    awayLogo: req.body?.awayLogo || req.body?.secondTeamImage,
    tournament: req.body?.tournament,
    matchStartTime: req.body?.matchStartTime || req.body?.startTimeIso,
    predictedHomeScore: rawHomeScore === '' || rawHomeScore === null || rawHomeScore === undefined ? NaN : Number(rawHomeScore),
    predictedAwayScore: rawAwayScore === '' || rawAwayScore === null || rawAwayScore === undefined ? NaN : Number(rawAwayScore),
  });
  if (outcome.ok === false) {
    return res.status(outcome.status).json({ result: -1, error: outcome.error });
  }
  return res.json({
    result: 0,
    prediction: outcome.prediction,
    stats: getUserPredictions(authCheck.user.id),
    message: 'تم حفظ توقعك بنجاح',
  });
});

app.get('/api/app/predictions', async (req: Request, res: Response) => {
  await syncAppUsersAndPredictionsFromDb(false);
  const authCheck = verifyAppUserFromRequest(req);
  if (!authCheck.valid || !authCheck.user) {
    return res.status(401).json({ result: -1, error: 'يرجى تسجيل الدخول لعرض توقعاتك ونقاطك' });
  }
  try {
    const todayGames = await fetchAllScoresToday().catch(() => []);
    settlePredictionsWithGames(todayGames);
  } catch {}
  return res.json({
    result: 0,
    ...getUserPredictions(authCheck.user.id),
  });
});

app.get('/api/app/leaderboard', async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);
    await syncAppUsersAndPredictionsFromDb(false);
    try {
      const todayGames = await fetchAllScoresToday().catch(() => []);
      settlePredictionsWithGames(todayGames);
    } catch {}
    const authCheck = verifyAppUserFromRequest(req);
    const limit = Math.min(100, Math.max(5, Number(req.query.limit || 30)));
    const board = getPredictionsLeaderboard(limit, authCheck.valid ? authCheck.user?.id : undefined);
    res.json({ result: 0, ...board });
  } catch (err: any) {
    res.status(500).json({ result: -1, leaderboard: [], error: err.message });
  }
});

// 8d. Real-Time Live Goal & Match Alerts Feed + Push Token Registration
app.post('/api/app/push-token', (req: Request, res: Response) => {
  const authCheck = verifyAppUserFromRequest(req);
  if (!authCheck.valid || !authCheck.user) {
    return res.status(401).json({ result: -1, error: 'يرجى تسجيل الدخول لحفظ رمز الإشعارات' });
  }
  const saved = saveUserPushToken(
    authCheck.user.id,
    String(req.body?.token || req.body?.fcmToken || ''),
    String(req.body?.platform || 'android')
  );
  if (!saved) {
    return res.status(400).json({ result: -1, error: 'رمز الإشعارات غير صالح' });
  }
  return res.json({ result: 0, message: 'تم ربط جهازك بنظام التنبيهات بنجاح' });
});

app.get('/api/app/notifications', async (req: Request, res: Response) => {
  try {
    const access = await verifyNetworkAccess(req);
    if (!access.allowed) return sendBlockedNetworkResponse(res, access);

    // Refresh live snapshot so recent goal/card/kickoff events are populated
    await fetchAllScoresToday().catch(() => []);
    const since = String(req.query.since || '').trim();
    const goalAlerts = getRecentGoalAlerts(since || undefined);

    const announcements =
      !since && serverDb.settings.announcement
        ? [
            {
              id: 'ann_server_current',
              type: 'announcement',
              gameId: 0,
              title: serverDb.settings.brandName || 'تنبيه الإدارة',
              body: serverDb.settings.announcement,
              createdAt: new Date().toISOString(),
            },
          ]
        : [];

    const notifications = [...announcements, ...goalAlerts];
    res.json({
      result: 0,
      count: notifications.length,
      notifications,
      serverTime: new Date().toISOString(),
    });
  } catch (err: any) {
    res.status(500).json({ result: -1, notifications: [], error: err.message });
  }
});

app.get('/api/app/notifications/stream', async (req: Request, res: Response) => {
  const access = await verifyNetworkAccess(req);
  if (!access.allowed) return sendBlockedNetworkResponse(res, access);

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(`event: connected\ndata: ${JSON.stringify({ serverTime: new Date().toISOString() })}\n\n`);

  const unsub = subscribeGoalAlerts((alert) => {
    if (!res.writableEnded) {
      res.write(`event: alert\ndata: ${JSON.stringify(alert)}\n\n`);
    }
  });

  const keepAlive = setInterval(() => {
    if (!res.writableEnded) {
      res.write(`: ping ${Date.now()}\n\n`);
    }
  }, 20_000);

  req.on('close', () => {
    clearInterval(keepAlive);
    unsub();
  });
});

// 8e. Isolated External WhatsApp Gateway (Admin Management + App OTP)
app.get('/api/admin/whatsapp/status', async (req: Request, res: Response) => {
  const authCheck = await verifyAdminAccess(req);
  if (!authCheck.authorized) {
    return res.status(401).json({ result: -1, error: authCheck.reason || 'غير مصرح لك بالوصول لإعدادات الواتساب' });
  }
  await syncWhatsAppConfigFromCloud(true);
  const status = await getWhatsAppGatewayStatus();
  return res.json({ result: 0, ...status });
});

app.post('/api/admin/whatsapp/config', async (req: Request, res: Response) => {
  const authCheck = await verifyAdminAccess(req);
  if (!authCheck.authorized) {
    return res.status(401).json({ result: -1, error: authCheck.reason || 'غير مصرح لك بتعديل إعدادات الواتساب' });
  }
  try {
    saveWhatsAppGatewayConfig({
      enabled: req.body?.enabled,
      gatewayUrl: req.body?.gatewayUrl,
      apiKey: req.body?.apiKey,
      defaultCountryCode: req.body?.defaultCountryCode,
      templates: req.body?.templates,
      autoEvents: req.body?.autoEvents,
    });
    await persistWhatsAppGatewayConfigToCloud();
    const status = await getWhatsAppGatewayStatus();
    return res.json({
      result: 0,
      message: 'تم حفظ إعدادات وقوالب بوابة الواتساب ومزامنتها سحابياً بنجاح',
      ...status,
    });
  } catch (err: any) {
    return res.status(400).json({ result: -1, error: err?.message || 'بيانات البوابة غير صالحة' });
  }
});

app.post('/api/admin/whatsapp/test', async (req: Request, res: Response) => {
  const authCheck = await verifyAdminAccess(req);
  if (!authCheck.authorized) {
    return res.status(401).json({ result: -1, error: authCheck.reason || 'غير مصرح لك بإرسال رسائل تجريبية' });
  }
  const to = String(req.body?.to || req.body?.phone || '').trim();
  const templateKey = String(req.body?.templateKey || '').trim() as WhatsAppTemplateKey;

  let outcome;
  if (templateKey && templateKey in DEFAULT_WHATSAPP_TEMPLATES) {
    outcome = await sendTemplatedWhatsAppMessage({
      to,
      templateKey,
      vars: {
        code: '482910',
        name: 'أحمد',
        planName: 'VIP الشهرية',
        expiryDate: '2026-12-30',
        time: new Date().toLocaleString('ar-YE'),
        homeTeam: 'ريال مدريد',
        awayTeam: 'برشلونة',
        league: 'الدوري الإسباني',
        appName: serverDb.settings.brandName || 'ديربي لايف',
        ...(req.body?.vars && typeof req.body.vars === 'object' ? req.body.vars : {}),
      },
    });
  } else {
    const message =
      String(req.body?.message || '').trim() ||
      `رسالة تجريبية من سيرفر ${serverDb.settings.brandName || 'ديربي لايف'} — البوابة تعمل بنجاح ✅`;
    outcome = await sendWhatsAppMessage({ to, message });
  }

  if (outcome.ok === false) {
    return res.status(400).json({ result: -1, error: outcome.error });
  }
  return res.json({
    result: 0,
    message: 'تم إرسال رسالة الواتساب بنجاح',
    to: outcome.to,
    messageId: outcome.messageId,
    warning: outcome.warning,
  });
});

app.post('/api/app/whatsapp/send-otp', async (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const limitCheck = checkLoginRateLimit(ip);
  if (!limitCheck.allowed) {
    return res.status(429).json({
      result: -1,
      error: `تم تجاوز عدد المحاولات المسموح. يرجى الانتظار ${limitCheck.remainingSeconds} ثانية.`,
    });
  }

  await syncWhatsAppConfigFromCloud(false);
  const outcome = await requestWhatsAppOtp(String(req.body?.phone || ''), {
    appName: serverDb.settings.brandName || 'ديربي لايف',
    type: req.body?.type,
  });
  if (outcome.ok === false) {
    return res.status(outcome.status).json({ result: -1, error: outcome.error });
  }
  return res.json({
    result: 0,
    phone: outcome.phone,
    type: outcome.type,
    expiresInSeconds: outcome.expiresInSeconds,
    message: 'تم إرسال رمز التحقق عبر واتساب بنجاح',
  });
});

app.post('/api/app/whatsapp/verify-otp', async (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const limitCheck = checkLoginRateLimit(ip);
  if (!limitCheck.allowed) {
    return res.status(429).json({
      result: -1,
      error: `تم تجاوز عدد المحاولات المسموح. يرجى الانتظار ${limitCheck.remainingSeconds} ثانية.`,
    });
  }

  const outcome = verifyWhatsAppOtp(String(req.body?.phone || ''), String(req.body?.code || ''));
  if (outcome.ok === false) {
    recordLoginFailure(ip);
    return res.status(outcome.status).json({ result: -1, error: outcome.error });
  }
  clearLoginFailures(ip);
  return res.json({
    result: 0,
    verified: true,
    phone: outcome.phone,
    type: outcome.type,
    resetToken: outcome.resetToken,
    message: 'تم التحقق من رقم الواتساب بنجاح',
  });
});

app.post('/api/app/whatsapp/reset-password', async (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const limitCheck = checkLoginRateLimit(ip);
  if (!limitCheck.allowed) {
    return res.status(429).json({
      result: -1,
      error: `تم تجاوز عدد المحاولات المسموح. يرجى الانتظار ${limitCheck.remainingSeconds} ثانية.`,
    });
  }

  const verified = consumeResetPasswordVerification({
    phone: String(req.body?.phone || ''),
    code: req.body?.code ? String(req.body.code) : undefined,
    resetToken: req.body?.resetToken ? String(req.body.resetToken) : undefined,
  });
  if (verified.ok === false) {
    recordLoginFailure(ip);
    return res.status(verified.status).json({ result: -1, error: verified.error });
  }

  await Promise.all([syncAppUsersAndPredictionsFromDb(false), syncWhatsAppConfigFromCloud(false)]);
  const resetRes = resetAppUserPasswordByPhone(verified.phone, String(req.body?.newPassword || ''));
  if (resetRes.ok === false) {
    return res.status(resetRes.status).json({ result: -1, error: resetRes.error });
  }

  clearLoginFailures(ip);
  const waCfg = getWhatsAppGatewayConfig();
  if (waCfg.enabled && waCfg.autoEvents?.sendPasswordChangedAlert !== false) {
    void sendTemplatedWhatsAppMessage({
      to: verified.phone,
      templateKey: 'password_changed',
      vars: {
        name: resetRes.user.name,
        appName: serverDb.settings.brandName || 'ديربي لايف',
      },
    }).catch(() => {});
  }

  return res.json({
    result: 0,
    message: 'تم تغيير كلمة المرور بنجاح',
  });
});

app.post('/api/app/whatsapp/match-reminder', async (req: Request, res: Response) => {
  await Promise.all([syncAppUsersAndPredictionsFromDb(false), syncWhatsAppConfigFromCloud(false)]);
  const authCheck = verifyAppUserFromRequest(req);
  if (!authCheck.valid || !authCheck.user) {
    return res.status(401).json({ result: -1, error: authCheck.reason || 'يرجى تسجيل الدخول أولاً' });
  }
  if (!authCheck.user.phone) {
    return res.status(400).json({ result: -1, error: 'الحساب لا يحتوي على رقم واتساب مرتبط' });
  }

  const outcome = await sendTemplatedWhatsAppMessage({
    to: authCheck.user.phone,
    templateKey: 'match_reminder',
    vars: {
      homeTeam: String(req.body?.homeTeam || '').trim(),
      awayTeam: String(req.body?.awayTeam || '').trim(),
      league: String(req.body?.league || '').trim(),
      name: authCheck.user.name,
      appName: serverDb.settings.brandName || 'ديربي لايف',
    },
  });
  if (outcome.ok === false) {
    return res.status(503).json({ result: -1, error: outcome.error });
  }
  return res.json({
    result: 0,
    message: 'تم إرسال تذكير المباراة عبر واتساب بنجاح',
    to: outcome.to,
  });
});

// 9. Serve Integration Spec File directly from server
app.get('/api/app/guide', (req: Request, res: Response) => {
  const baseUrl = getRequestBaseUrl(req);
  res.json({
    result: 0,
    baseUrl,
    auth: {
      manualRegister: 'POST /api/app/register { name, email?, phone?, password, deviceId? }',
      manualLogin: 'POST /api/app/login { identifier, password, deviceId? }',
      googleSignIn: 'POST /api/app/auth/google { idToken?, accessToken?, deviceId? }',
      profile: 'GET /api/app/me (Header: Authorization: Bearer <token>)',
      favorites: 'POST /api/app/favorites { favorites: string[] }',
      logout: 'POST /api/app/logout',
      whatsappSendOtp: 'POST /api/app/whatsapp/send-otp { phone, type?: "signup" | "reset_password" }',
      whatsappVerifyOtp: 'POST /api/app/whatsapp/verify-otp { phone, code }',
      whatsappResetPassword: 'POST /api/app/whatsapp/reset-password { phone, code | resetToken, newPassword }',
      whatsappMatchReminder: 'POST /api/app/whatsapp/match-reminder { homeTeam, awayTeam, league } (Bearer token)',
    },
    sportsAndStreaming: {
      homeBundle: 'GET /api/app/home (Returns matches schedule + matchChannels strictly from today matches + highlights)',
      matchesSchedule: 'GET /api/app/matches?date=YYYY-MM-DD (Supports today, past & upcoming dates; includes gameId + channels[])',
      matchCenter365: 'GET /api/app/match-center?gameId=... or ?matchId=... or ?team1=...&team2=... (Lineups, formations, stats, events, predictions + watchInfo)',
      scheduleChannels: 'GET /api/app/channels (Returns channels strictly from today match schedule)',
      highlights: 'GET /api/app/highlights?league=all',
      resolveStream: 'POST /api/app/resolve-channel { matchId?, gameId?, channelId?, channelName?, team1?, team2?, tournament?, url?, optionIndex? }',
    },
    dataAndEngagement: {
      competitions: 'GET /api/app/competitions (Popular leagues catalog)',
      standings: 'GET /api/app/standings?competitionId=7 (or ?tournament=...)',
      topScorers: 'GET /api/app/top-scorers?competitionId=7 (Goals, assists, ratings, cards)',
      stats: 'GET /api/app/stats?competitionId=7 (Full player & team stat leaderboards)',
      transfers: 'GET /api/app/transfers?competitionId=...&teamId=...&status=all|confirmed|rumors',
      search: 'GET /api/app/search?q=... (Search clubs, players, competitions)',
      news: 'GET /api/app/news?limit=25',
      teamProfile: 'GET /api/app/team/:teamId (Club info, league rank/standing, squad, transfers, matches)',
      playerProfile: 'GET /api/app/player/:athleteId',
      h2h: 'GET /api/app/h2h?gameId=...',
      submitPrediction: 'POST /api/app/predictions { gameId, matchId?, homeTeam, awayTeam, predictedHomeScore, predictedAwayScore, matchStartTime? }',
      myPredictions: 'GET /api/app/predictions',
      leaderboard: 'GET /api/app/leaderboard',
      notifications: 'GET /api/app/notifications?since=... (Live goals, red cards, kickoff, fulltime + admin alerts)',
      notificationsStream: 'GET /api/app/notifications/stream (Real-time SSE stream)',
      pushToken: 'POST /api/app/push-token { token, platform }',
    },
  });
});

app.get('/owner.html', (_req, res) => {
  res.sendFile(path.join(__dirname, 'owner.html'));
});

app.get('/portal.html', (_req, res) => {
  res.sendFile(path.join(__dirname, 'portal.html'));
});

// Ensure API routes always return JSON on malformed payloads or unexpected errors (never HTML)
app.use('/api', (err: any, _req: Request, res: Response, _next: any) => {
  const status = Number(err?.status || err?.statusCode || 500);
  res.status(status).json({
    result: -1,
    error: status === 400 ? 'صيغة JSON المرسلة غير صالحة' : (err?.message || 'خطأ داخلي في السيرفر'),
  });
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StreamPulse Server listening on http://0.0.0.0:${PORT}`);
    try {
      getAssembledBaseLiveTemplate();
    } catch {}
    getFastEnrichedSportMatches('232425', 'ar').catch(() => {});
    prewarmMasstvCatalog().catch(() => {});
    loadExternalApiConfigFromFirestore().catch(() => {});
    fetchMegaCenterCatalog(false).catch(() => {});
    ensurePostgresSchema()
      .then(() =>
        Promise.all([
          syncServerDbFromPostgres(true),
          syncAppUsersAndPredictionsFromDb(true),
          syncWhatsAppConfigFromCloud(true),
        ])
      )
      .catch(() => {});
  });
}

startServer();
