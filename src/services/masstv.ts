import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import type { Request, Response } from 'express';
import { buildEncryptedStreamProxyUrl } from '../server/streamCipher.ts';

const MASSTV_DISK_CACHE_FILE = path.join(process.cwd(), '.masstv-catalog-cache.json');


export interface MasstvCategory {
  id: string;
  rawCategoryId: string;
  name: string;
  type?: 'live' | 'vod' | 'series';
  count?: number;
}

export interface MasstvChannel {
  id: string;
  streamId: number;
  name: string;
  image: string;
  categoryId: string;
  rawCategoryId: string;
  categoryName?: string;
  num?: number;
  url: string;
  streamUrl: string;
  proxiedStreamUrl: string;
  backupRemuxUrl: string;
  agent: string;
  type: 'tv';
  badge: string;
}

export interface MasstvMovie {
  id: string;
  streamId: number;
  name: string;
  image: string;
  categoryId: string;
  rawCategoryId: string;
  rating: string;
  year: string;
  ext: string;
  containerExtension: string;
  added: string;
  badge: string;
  streamUrl: string;
  rawUrl: string;
  proxiedStreamUrl: string;
  directStreamUrl: string;
  backupRemuxUrl: string;
  remuxStreamUrl: string;
}

export interface MasstvSeriesItem {
  id: string;
  seriesId: number;
  name: string;
  image: string;
  backdrop?: string;
  categoryId: string;
  rawCategoryId: string;
  rating: string;
  year: string;
  releaseDate: string;
  plot: string;
  cast: string;
  genre: string;
  badge: string;
}

export interface MasstvEpisode {
  id: string;
  episodeId: string;
  episodeNum: number;
  season: number;
  name: string;
  title: string;
  duration: string;
  plot: string;
  image: string;
  ext: string;
  containerExtension: string;
  streamUrl: string;
  rawUrl: string;
  proxiedStreamUrl: string;
  directStreamUrl: string;
  backupRemuxUrl: string;
  remuxStreamUrl: string;
}

// Active Xtream credentials discovered from masstv.ct.ws (auto-refreshed if upstream changes)
let xtreamConfig = {
  host: 'http://a1.24tv.tn',
  username: '2455505014736765',
  password: '2455505014736765',
  lastVerifiedAt: 0,
};

export function getXtreamServerConfig() {
  return { ...xtreamConfig };
}

export function setXtreamServerConfig(cfg: { host?: string; username?: string; password?: string }) {
  let changed = false;
  if (cfg.host && cfg.host.trim() && cfg.host.trim() !== xtreamConfig.host) {
    xtreamConfig.host = cfg.host.trim().replace(/\/+$/, '');
    changed = true;
  }
  if (cfg.username && cfg.username.trim() && cfg.username.trim() !== xtreamConfig.username) {
    xtreamConfig.username = cfg.username.trim();
    changed = true;
  }
  if (cfg.password && cfg.password.trim() && cfg.password.trim() !== xtreamConfig.password) {
    xtreamConfig.password = cfg.password.trim();
    changed = true;
  }
  if (changed) {
    xtreamConfig.lastVerifiedAt = Date.now();
    cachedBootCategories = null;
    cachedAllLiveStreams = null;
    cachedAllVodStreams = null;
    cachedAllSeriesList = null;
  }
  return { ...xtreamConfig };
}

const VLC_UA = 'VLC/3.0.20 LibVLC/3.0.20';
const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

// Priority ordering of Live TV categories from masstv.ct.ws boot config
const PRIORITY_LIVE_CAT_IDS = [
  '442', // |AR| beIN SPORTS F
  '444', // |AR| beIN SPORTS NM
  '503', // |AR| beIN SPORTS NM 4K HDR
  '411', // |AR| beIN SP 4k
  '365', // |AR| beIN SP MAX
  '327', // |AR| beIN SPORTS AFC
  '474', // MATCHS TODAY
  '82',  // |TN| TUNISIA
  '142', // |AR| Sitcom 24/7 TN
  '394', // |AR| Ramadan 25/26 24/7
  '84',  // |DZ| ALGERIA
  '181', // |LY| LIBYA
  '65',  // |AR| EGYPT
  '83',  // |MA| MOROCCO
  '440', // |AR| ALWAN SPORTS
  '504', // |AR| NM SPORTS
  '441', // |AR| Thamanya
  '64',  // |AR| SPORTS
  '290', // |AR| SHAHID SPORTS & STARZPLAY
];

// In-memory high-speed caches
let cachedBootCategories: {
  live: MasstvCategory[];
  vod: MasstvCategory[];
  series: MasstvCategory[];
  expiresAt: number;
} | null = null;

let cachedAllLiveStreams: {
  items: any[];
  byCategory: Map<string, any[]>;
  byIdentityKey: Map<string, any[]>;
  byStreamId: Map<number, any>;
  expiresAt: number;
} | null = null;

let cachedAllVodStreams: {
  items: any[];
  byCategory: Map<string, any[]>;
  expiresAt: number;
} | null = null;

let cachedAllSeriesList: {
  items: any[];
  byCategory: Map<string, any[]>;
  expiresAt: number;
} | null = null;

const seriesInfoCache = new Map<string, { expiresAt: number; data: any }>();

// Redirect token cache for Xtream live .m3u8 streams so Hls.js manifest polling reuses the same /auth/ token in 0ms
export const xtreamRedirectTokenCache = new Map<
  string,
  { resolvedUrl: string; expiresAt: number }
>();

export function normalizeMasstvImage(rawUrl: string | null | undefined, width = 240): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  let clean = rawUrl.trim();
  if (!clean) return '';

  // Decode masstv img.php?w=120&u=eyJ1Ijoi... JWT-like base64url wrapper
  const uMatch = clean.match(/[?&]u=([A-Za-z0-9_-]+)\./);
  if (uMatch && uMatch[1]) {
    try {
      const jsonStr = Buffer.from(uMatch[1], 'base64url').toString('utf8');
      const parsed = JSON.parse(jsonStr);
      if (parsed && typeof parsed.u === 'string' && parsed.u.startsWith('http')) {
        clean = parsed.u;
      }
    } catch {}
  }

  // Strip #fb=... fallback hash if present on wsrv.nl URLs
  if (clean.includes('#fb=')) {
    clean = clean.split('#fb=')[0];
  }

  // Reject known dead upstream icon hosts that return 400/404 on weserv.nl
  if (/pic\.tvtrips\.xyz|138\.199\.27\.237/i.test(clean)) {
    return '';
  }

  if (clean.startsWith('https://image.tmdb.org/') || clean.startsWith('https://wsrv.nl/') || clean.startsWith('https://images.weserv.nl/')) {
    return clean;
  }

  if (clean.startsWith('http://') || clean.startsWith('https://')) {
    const stripped = clean.replace(/^https?:\/\//i, '');
    return `https://images.weserv.nl/?url=${encodeURIComponent(stripped)}&w=${width}&output=webp&q=80`;
  }

  return clean;
}

export function resolveBrandFallbackLogo(identKey: string | null, rawName: string, width = 160): string {
  const key = String(identKey || '').toLowerCase();
  const lower = String(rawName || '').toLowerCase();
  let logoUrl = '';

  if (key.startsWith('bein:main:')) {
    const num = Number(key.split(':')[2] || 1);
    logoUrl = `http://logo.twoapistack.work/img/channels/live_tv_beinsport${num >= 1 && num <= 9 ? num : 1}.png`;
  } else if (key.startsWith('bein:news:')) {
    logoUrl = 'http://logo.twoapistack.work/img/channels/live_tv_beinsportnews.png';
  } else if (key.startsWith('bein:')) {
    logoUrl = 'http://logo.twoapistack.work/img/channels/live_tv_beinsport1.png';
  } else if (key.startsWith('ssc:')) {
    logoUrl = 'http://logo.twoapistack.work/img/channels/live_tv_sassc1.jpg';
  } else if (key.startsWith('alkass:')) {
    const num = Number(key.split(':')[2] || 1);
    logoUrl = `http://logo.twoapistack.work/img/channels/live_tv_alkaas${num >= 1 && num <= 7 ? num : 1}.png`;
  } else if (key.startsWith('thamanya:')) {
    const num = Number(key.split(':')[2] || 1);
    logoUrl = num === 2
      ? 'http://logo.twoapistack.work/img/channels/live_tv_panel_3be9ec6c73ec25174edae53bca13d544.png'
      : num === 3
      ? 'http://logo.twoapistack.work/img/channels/live_tv_panel_dd37ff862b7845bd1dbe86c6e2b6cc1d.png'
      : 'http://logo.twoapistack.work/img/channels/live_tv_panel_9df3b16322fceee120cf2f1493d86bf6.png';
  } else if (key.startsWith('ksasports:')) {
    const num = Number(key.split(':')[2] || 1);
    logoUrl = num === 2
      ? 'http://logo.twoapistack.work/img/channels/live_tv_sasport2.png'
      : num === 3
      ? 'http://logo.twoapistack.work/img/channels/live_tv_sasport3.png'
      : 'http://logo.twoapistack.work/img/channels/live_tv_sasport.png';
  } else if (key.startsWith('omansports:')) {
    logoUrl = 'http://logo.twoapistack.work/img/channels/live_tv_omansport.png';
  } else if (key.startsWith('sharjahsports:')) {
    logoUrl = 'http://logo.twoapistack.work/img/channels/live_tv_uaealsharqasport.png';
  } else if (key.startsWith('stcsports:')) {
    logoUrl = 'https://logo.twoapistack.work/img/channels/stc.png';
  } else if (key.startsWith('shasha:')) {
    logoUrl = 'http://logo.twoapistack.work/img/channels/live_tv_panel_7e16e23a4360f798dd1db9f330fdb170.png';
  } else if (key.startsWith('alwan:')) {
    logoUrl = 'http://logo.twoapistack.work/img/channels/live_tv_panel_57cf7b013a70842a8265983afd8e857c.png';
  } else if (key.startsWith('mbc:')) {
    if (key.includes(':2')) logoUrl = 'http://logo.twoapistack.work/img/channels/live_tv_mbc2.png';
    else if (key.includes(':3')) logoUrl = 'http://logo.twoapistack.work/img/channels/live_tv_mbc3.png';
    else logoUrl = 'http://logo.twoapistack.work/img/channels/live_tv_mbc1.png';
  } else if (key.startsWith('rotana:') || lower.includes('rotana') || lower.includes('روتانا')) {
    logoUrl = 'http://logo.twoapistack.work/img/channels/live_tv_rotanakids.png';
  } else if (lower.includes('bein') || lower.includes('بي ان') || lower.includes('بي إن')) {
    logoUrl = 'http://logo.twoapistack.work/img/channels/live_tv_beinsport1.png';
  } else if (lower.includes('shahid') || lower.includes('شاهد')) {
    logoUrl = 'http://logo.twoapistack.work/img/topics/shahid.jpg';
  }

  return logoUrl ? normalizeMasstvImage(logoUrl, width) : '';
}

async function fetchXtreamJson(action: string, extraParams: Record<string, string> = {}, timeoutMs = 12000): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const qs = new URLSearchParams({
      username: xtreamConfig.username,
      password: xtreamConfig.password,
      action,
      ...extraParams,
    });
    const url = `${xtreamConfig.host}/player_api.php?${qs.toString()}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': VLC_UA, Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      throw new Error(`Xtream HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

/**
 * Self-healing sync with masstv.ct.ws:
 * Solves the AES __test cookie challenge, registers a fresh trial session if needed,
 * and extracts the latest Xtream server credentials from stream.php redirect.
 */
export async function syncCredentialsFromMasstvSite(): Promise<void> {
  if (Date.now() - xtreamConfig.lastVerifiedAt < 15 * 60 * 1000) return;
  xtreamConfig.lastVerifiedAt = Date.now();

  try {
    const r1 = await fetch('https://masstv.ct.ws/', {
      headers: { 'User-Agent': BROWSER_UA },
    });
    const html1 = await r1.text();
    const m = html1.match(
      /var a=toNumbers\("([0-9a-f]+)"\),b=toNumbers\("([0-9a-f]+)"\),c=toNumbers\("([0-9a-f]+)"\)/i
    );
    if (!m) return;

    const decipher = crypto.createDecipheriv(
      'aes-128-cbc',
      Buffer.from(m[1], 'hex'),
      Buffer.from(m[2], 'hex')
    );
    decipher.setAutoPadding(false);
    const testCookie = Buffer.concat([
      decipher.update(Buffer.from(m[3], 'hex')),
      decipher.final(),
    ]).toString('hex');

    const cookieJar: Record<string, string> = { __test: testCookie };
    const updateCookies = (res: globalThis.Response) => {
      const sc = (res.headers as any).getSetCookie ? (res.headers as any).getSetCookie() : [];
      for (const c of sc) {
        const kv = String(c).split(';')[0].split('=');
        if (kv.length >= 2) {
          cookieJar[kv[0].trim()] = kv.slice(1).join('=').trim();
        }
      }
    };
    const getCookieHeader = () =>
      Object.entries(cookieJar)
        .map(([k, v]) => `${k}=${v}`)
        .join('; ');

    const regGet = await fetch('https://masstv.ct.ws/customer.php?action=register', {
      headers: {
        'User-Agent': BROWSER_UA,
        Cookie: getCookieHeader(),
        Referer: 'https://masstv.ct.ws/',
      },
    });
    updateCookies(regGet);
    const regHtml = await regGet.text();
    const csrfMatch = regHtml.match(/name="csrf"\s+value="([^"]+)"/i);
    if (!csrfMatch) return;

    const rand = Math.floor(100000 + Math.random() * 900000);
    const body = new URLSearchParams({
      csrf: csrfMatch[1],
      name: `SamiPlus ${rand}`,
      username: `samiplus${rand}`,
      dial: '+216',
      phone: `20${rand}`,
      email: '',
      password: `Pass${rand}!`,
      password2: `Pass${rand}!`,
    });

    const regPost = await fetch('https://masstv.ct.ws/customer.php?action=register', {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'User-Agent': BROWSER_UA,
        Cookie: getCookieHeader(),
        'Content-Type': 'application/x-www-form-urlencoded',
        Referer: 'https://masstv.ct.ws/customer.php?action=register',
      },
      body: body.toString(),
    });
    updateCookies(regPost);

    const probeRes = await fetch('https://masstv.ct.ws/stream.php?id=171012', {
      headers: {
        'User-Agent': BROWSER_UA,
        Cookie: getCookieHeader(),
        Referer: 'https://masstv.ct.ws/',
      },
      redirect: 'manual',
    });
    const loc = probeRes.headers.get('location') || '';
    const urlParamMatch = loc.match(/[?&]url=([^&]+)/i);
    const decodedTarget = urlParamMatch ? decodeURIComponent(urlParamMatch[1]) : loc;
    const credMatch = decodedTarget.match(/^(https?:\/\/[^/]+)\/live\/([^/]+)\/([^/]+)\//i);
    if (credMatch) {
      xtreamConfig = {
        host: credMatch[1],
        username: credMatch[2],
        password: credMatch[3],
        lastVerifiedAt: Date.now(),
      };
    }
  } catch {}
}

export function buildMasstvLiveStreamUrls(streamId: number | string, netCode = '') {
  const upstreamUrl = `${xtreamConfig.host}/live/${xtreamConfig.username}/${xtreamConfig.password}/${streamId}.m3u8`;
  const proxiedStreamUrl = buildEncryptedStreamProxyUrl({
    url: upstreamUrl,
    headers: { 'User-Agent': VLC_UA },
    swap: {},
    code: netCode,
  });
  const backupRemuxUrl = `/api/masstv/remux/live/${streamId}.mp4${netCode ? `?code=${encodeURIComponent(netCode)}` : ''}`;
  return { rawUrl: proxiedStreamUrl, proxiedStreamUrl, backupRemuxUrl };
}

export function buildMasstvVodStreamUrls(
  type: 'movie' | 'series',
  streamId: number | string,
  ext = 'mp4',
  netCode = ''
) {
  const cleanExt = (ext || 'mp4').replace(/^\./, '').toLowerCase() || 'mp4';
  const upstreamUrl = `${xtreamConfig.host}/${type}/${xtreamConfig.username}/${xtreamConfig.password}/${streamId}.${cleanExt}`;
  const proxiedStreamUrl = buildEncryptedStreamProxyUrl({
    url: upstreamUrl,
    headers: { 'User-Agent': VLC_UA },
    swap: {},
    code: netCode,
  });
  const remuxParams = new URLSearchParams();
  if (cleanExt && cleanExt !== 'mp4') {
    remuxParams.set('ext', cleanExt);
  }
  if (netCode) {
    remuxParams.set('code', netCode);
  }
  const remuxQs = remuxParams.toString();
  const backupRemuxUrl = `/api/masstv/remux/${type}/${streamId}.mp4${remuxQs ? `?${remuxQs}` : ''}`;
  return { rawUrl: proxiedStreamUrl, proxiedStreamUrl, backupRemuxUrl };
}


function cleanCategoryIdParam(rawCatId: string): string {
  const trimmed = String(rawCatId || '').trim();
  if (!trimmed || trimmed === 'all') return 'all';
  return trimmed.replace(/^mtv_cat_(?:live|vod|series)_/i, '');
}

let inflightLivePromise: Promise<{
  items: any[];
  byCategory: Map<string, any[]>;
  byIdentityKey: Map<string, any[]>;
  byStreamId: Map<number, any>;
  expiresAt: number;
}> | null = null;
let inflightVodPromise: Promise<{ items: any[]; byCategory: Map<string, any[]>; expiresAt: number }> | null = null;
let inflightSeriesPromise: Promise<{ items: any[]; byCategory: Map<string, any[]>; expiresAt: number }> | null = null;

// Load persisted categories from disk immediately on module load
(function loadBootCategoriesFromDisk() {
  try {
    if (fs.existsSync(MASSTV_DISK_CACHE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(MASSTV_DISK_CACHE_FILE, 'utf8'));
      if (
        parsed &&
        Array.isArray(parsed.live) &&
        parsed.live.length > 0 &&
        Array.isArray(parsed.vod) &&
        Array.isArray(parsed.series)
      ) {
        const filteredLive = parsed.live
          .filter((c: any) => !['444', '503', '411'].includes(String(c.id || '')))
          .map((c: any) =>
            String(c.id || '') === '442'
              ? { ...c, name: '|AR| beIN SPORTS (كل الجودات 4K/FHD/HD/SD/LOW)' }
              : c
          );
        cachedBootCategories = {
          live: filteredLive,
          vod: parsed.vod,
          series: parsed.series,
          expiresAt: Date.now() + 30 * 60 * 1000,
        };
      }
    }
  } catch {}
})();

async function ensureAllLiveStreamsLoaded() {
  if (cachedAllLiveStreams && cachedAllLiveStreams.expiresAt > Date.now()) {
    return cachedAllLiveStreams;
  }
  if (inflightLivePromise) return inflightLivePromise;
  inflightLivePromise = (async () => {
    try {
      const raw = await fetchXtreamJson('get_live_streams', {}, 25000);
      const items = Array.isArray(raw) ? raw : [];
      const byCategory = new Map<string, any[]>();
      const byIdentityKey = new Map<string, any[]>();
      const byStreamId = new Map<number, any>();
      for (const item of items) {
        const cId = String(item.category_id || '');
        if (!byCategory.has(cId)) byCategory.set(cId, []);
        byCategory.get(cId)!.push(item);

        const sId = Number(item.stream_id || item.i || 0);
        if (sId) byStreamId.set(sId, item);

        const identKey = parseUniversalChannelIdentity(item.name || item.n);
        if (identKey) {
          if (!byIdentityKey.has(identKey)) byIdentityKey.set(identKey, []);
          byIdentityKey.get(identKey)!.push(item);
        }
      }
      cachedAllLiveStreams = {
        items,
        byCategory,
        byIdentityKey,
        byStreamId,
        expiresAt: Date.now() + 20 * 60 * 1000,
      };
      return cachedAllLiveStreams;
    } finally {
      inflightLivePromise = null;
    }
  })();
  return inflightLivePromise;
}

async function ensureAllVodStreamsLoaded() {
  if (cachedAllVodStreams && cachedAllVodStreams.expiresAt > Date.now()) {
    return cachedAllVodStreams;
  }
  if (inflightVodPromise) return inflightVodPromise;
  inflightVodPromise = (async () => {
    try {
      const raw = await fetchXtreamJson('get_vod_streams', {}, 30000);
      const items = Array.isArray(raw) ? raw : [];
      const byCategory = new Map<string, any[]>();
      for (const item of items) {
        const cId = String(item.category_id || '');
        if (!byCategory.has(cId)) byCategory.set(cId, []);
        byCategory.get(cId)!.push(item);
      }
      cachedAllVodStreams = {
        items,
        byCategory,
        expiresAt: Date.now() + 30 * 60 * 1000,
      };
      return cachedAllVodStreams;
    } finally {
      inflightVodPromise = null;
    }
  })();
  return inflightVodPromise;
}

async function ensureAllSeriesLoaded() {
  if (cachedAllSeriesList && cachedAllSeriesList.expiresAt > Date.now()) {
    return cachedAllSeriesList;
  }
  if (inflightSeriesPromise) return inflightSeriesPromise;
  inflightSeriesPromise = (async () => {
    try {
      const raw = await fetchXtreamJson('get_series', {}, 25000);
      const items = Array.isArray(raw) ? raw : [];
      const byCategory = new Map<string, any[]>();
      for (const item of items) {
        const cId = String(item.category_id || '');
        if (!byCategory.has(cId)) byCategory.set(cId, []);
        byCategory.get(cId)!.push(item);
      }
      cachedAllSeriesList = {
        items,
        byCategory,
        expiresAt: Date.now() + 30 * 60 * 1000,
      };
      return cachedAllSeriesList;
    } finally {
      inflightSeriesPromise = null;
    }
  })();
  return inflightSeriesPromise;
}

export async function getMasstvBootCatalog(): Promise<{
  liveCategories: MasstvCategory[];
  vodCategories: MasstvCategory[];
  seriesCategories: MasstvCategory[];
  counts: { liveCategories: number; vodCategories: number; seriesCategories: number };
}> {
  if (cachedBootCategories && cachedBootCategories.expiresAt > Date.now()) {
    return {
      liveCategories: cachedBootCategories.live,
      vodCategories: cachedBootCategories.vod,
      seriesCategories: cachedBootCategories.series,
      counts: {
        liveCategories: cachedBootCategories.live.length,
        vodCategories: cachedBootCategories.vod.length,
        seriesCategories: cachedBootCategories.series.length,
      },
    };
  }

  try {
    const [rawLiveCats, rawVodCats, rawSeriesCats] = await Promise.all([
      fetchXtreamJson('get_live_categories'),
      fetchXtreamJson('get_vod_categories'),
      fetchXtreamJson('get_series_categories'),
    ]);

    const liveMap = new Map<string, MasstvCategory>();
    for (const c of Array.isArray(rawLiveCats) ? rawLiveCats : []) {
      const id = String(c.category_id || '').trim();
      const rawName = String(c.category_name || '').trim();
      const lower = rawName.toLowerCase();
      // Merge duplicate beIN Sports quality categories (444 NM, 503 4K HDR, 411 4K) into unified category 442
      if (id === '444' || id === '503' || id === '411') continue;
      const name =
        id === '442' ? '|AR| beIN SPORTS (كل الجودات 4K/FHD/HD/SD/LOW)' : rawName;
      if (id && name && id !== '150' && !lower.includes('quran') && !name.includes('قرآن') && !name.includes('قران') && !name.includes('إذاعة') && !name.includes('اذاعة') && !lower.includes('radio')) {
        liveMap.set(id, { id, rawCategoryId: id, name, type: 'live' });
      }
    }

    // Order live categories with masstv.ct.ws priority sports/Arabic categories first
    const orderedLive: MasstvCategory[] = [];
    const seenLive = new Set<string>();
    for (const pid of PRIORITY_LIVE_CAT_IDS) {
      if (liveMap.has(pid)) {
        orderedLive.push(liveMap.get(pid)!);
        seenLive.add(pid);
      }
    }
    for (const [id, cat] of liveMap.entries()) {
      if (!seenLive.has(id)) {
        orderedLive.push(cat);
      }
    }

    const vodCategories: MasstvCategory[] = (Array.isArray(rawVodCats) ? rawVodCats : [])
      .map((c: any) => {
        const id = String(c.category_id || '').trim();
        return {
          id,
          rawCategoryId: id,
          name: String(c.category_name || '').trim(),
          type: 'vod' as const,
        };
      })
      .filter((c) => c.id && c.name);

    const seriesCategories: MasstvCategory[] = (Array.isArray(rawSeriesCats) ? rawSeriesCats : [])
      .map((c: any) => {
        const id = String(c.category_id || '').trim();
        return {
          id,
          rawCategoryId: id,
          name: String(c.category_name || '').trim(),
          type: 'series' as const,
        };
      })
      .filter((c) => c.id && c.name);

    cachedBootCategories = {
      live: orderedLive,
      vod: vodCategories,
      series: seriesCategories,
      expiresAt: Date.now() + 30 * 60 * 1000,
    };

    try {
      fs.writeFileSync(
        MASSTV_DISK_CACHE_FILE,
        JSON.stringify({
          live: orderedLive,
          vod: vodCategories,
          series: seriesCategories,
          savedAt: Date.now(),
        }),
        'utf8'
      );
    } catch {}

    // Warm full streams in background for 0ms category switching
    ensureAllLiveStreamsLoaded().catch(() => {});
    ensureAllVodStreamsLoaded().catch(() => {});
    ensureAllSeriesLoaded().catch(() => {});

    return {
      liveCategories: orderedLive,
      vodCategories,
      seriesCategories,
      counts: {
        liveCategories: orderedLive.length,
        vodCategories: vodCategories.length,
        seriesCategories: seriesCategories.length,
      },
    };
  } catch (err) {
    await syncCredentialsFromMasstvSite();
    if (cachedBootCategories) {
      return {
        liveCategories: cachedBootCategories.live,
        vodCategories: cachedBootCategories.vod,
        seriesCategories: cachedBootCategories.series,
        counts: {
          liveCategories: cachedBootCategories.live.length,
          vodCategories: cachedBootCategories.vod.length,
          seriesCategories: cachedBootCategories.series.length,
        },
      };
    }
    throw err;
  }
}

export async function prewarmMasstvCatalog(): Promise<void> {
  try {
    await getMasstvBootCatalog();
    await Promise.allSettled([
      ensureAllLiveStreamsLoaded(),
      ensureAllSeriesLoaded(),
      ensureAllVodStreamsLoaded(),
    ]);
  } catch {}
}

export interface BeinChannelIdentity {
  type: 'main' | 'max' | 'afc' | 'xtra' | 'news' | 'open';
  num: number;
}

export function normalizeMasstvQualitySuperscripts(input: string): string {
  const supDigits = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  return String(input || '')
    .replace(/⁴ᴷ|⁴k|4ᴷ/gi, ' 4k ')
    .replace(/ʰᵉᵛᶜ/gi, ' hevc ')
    .replace(/ᴴᴰ/g, ' hd ')
    .replace(/ˢᴰ/g, ' sd ')
    .replace(/ᴿᴬᵂ/g, ' fhd ')
    .replace(/ᴬᴿ/g, ' ar ')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (d) => String(supDigits.indexOf(d)))
    .replace(/[✦★☆]/g, ' ');
}

export function separateAttachedQualityTokens(input: string): string {
  return normalizeMasstvQualitySuperscripts(input)
    .replace(/_/g, ' ')
    .replace(
      /([0-9])(fhd|uhd|hevc|hd|sd|low|hq|4k|2160p?|1080p?|720p?|576p?|480p?|360p?|240p?)(?![a-z])/gi,
      '$1 $2 '
    )
    .replace(/(?<![a-z])(fhd|uhd|hevc|hd|sd|low|hq|4k)([0-9])(?![0-9])/gi, '$1 $2')
    .replace(
      /\b(one|two|three|four|five|six|seven|eight|nine|ten)(1080p?|720p?|480p?|4k|fhd|hd|sd)\b/gi,
      '$1 $2'
    );
}

export function parseBeinChannelIdentity(
  name?: string | null,
  id?: string | null
): BeinChannelIdentity | null {
  const cleanId = String(id || '')
    .trim()
    .toLowerCase()
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

  const idMainMatch = cleanId.match(/^(?:live_tv_)?bein_?sports?_?([1-9])$/i);
  if (idMainMatch) {
    return { type: 'main', num: Number(idMainMatch[1]) };
  }
  const idMaxMatch = cleanId.match(/^(?:live_tv_)?bein_?(?:sports?_?)?max_?([1-6])$/i);
  if (idMaxMatch) {
    return { type: 'max', num: Number(idMaxMatch[1]) };
  }
  const idAfcMatch = cleanId.match(/^(?:live_tv_)?bein_?(?:sports?_?)?afc_?([1-6])$/i);
  if (idAfcMatch) {
    return { type: 'afc', num: Number(idAfcMatch[1]) };
  }
  const idXtraMatch = cleanId.match(/^(?:live_tv_)?bein_?(?:sports?_?)?(?:xtra|extra)_?([1-6])$/i);
  if (idXtraMatch) {
    return { type: 'xtra', num: Number(idXtraMatch[1]) };
  }

  const rawName = separateAttachedQualityTokens(String(name || ''))
    .trim()
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  if (!rawName) return null;

  const lower = rawName.toLowerCase();
  const hasBeinKeyword =
    lower.includes('bein') ||
    lower.includes('be in') ||
    lower.includes('بي ان') ||
    lower.includes('بي إن') ||
    lower.includes('بين سبورت') ||
    lower.includes('بي أن');

  if (!hasBeinKeyword) return null;

  // Exclude non-Arabic foreign beIN channels or non-sports movie/drama/kids channels
  if (
    /\b(nba|tennis|golf|fr|french|en|english|tr|turk|es|esp|usa|drama|movies?|series|box\s*office|boxoffice|box|kids|junior|bejunior|doc|gourmet|fox|star|fatafeat|baraem|baraam|jeem|boomerang|cartoon|dream|k[678])\b/i.test(
      lower
    ) ||
    /فرنسي|انجليزي|إنجليزي|تركي|أفلام|افلام|مسلسلات|اطفال|أطفال|دراما|بوكس|براعم|جيم/.test(lower)
  ) {
    return null;
  }

  // Strip resolution tokens before parsing channel number
  const withoutRes = lower
    .replace(/\(.*?\)|\[.*?\]/g, ' ')
    .replace(
      /\b(2160p?|1080p?|720p?|576p?|480p?|360p?|240p?|144p?|4k|8k|uhd|fhd|hd|sd|low|hq|h\.?264|h\.?265|hevc|24\/7|50fps|60fps)\b/g,
      ' '
    )
    .replace(/\s+[fgl]\s*$/i, ' ');

  if (/\bnews\b/i.test(withoutRes) || /إخبار|اخبار/.test(withoutRes)) {
    return { type: 'news', num: 1 };
  }

  if (/\bmax\b/i.test(withoutRes) || /ماكس/.test(withoutRes)) {
    const m = withoutRes.match(/(?:^|[^0-9])0?([1-6])(?:[^0-9]|$)/);
    return { type: 'max', num: m ? Number(m[1]) : 1 };
  }

  if (/\bafc\b/i.test(withoutRes) || /آسيا|اسيا/.test(withoutRes)) {
    const m = withoutRes.match(/(?:^|[^0-9])0?([1-6])(?:[^0-9]|$)/);
    return { type: 'afc', num: m ? Number(m[1]) : 1 };
  }

  if (/\b(xtra|extra)\b/i.test(withoutRes) || /اكسترا|إكسترا/.test(withoutRes)) {
    const m = withoutRes.match(/(?:^|[^0-9])0?([1-6])(?:[^0-9]|$)/);
    return { type: 'xtra', num: m ? Number(m[1]) : 1 };
  }

  const numMatch = withoutRes.match(/(?:^|[^0-9])0?([1-9])(?:[^0-9]|$)/);
  if (numMatch) {
    return { type: 'main', num: Number(numMatch[1]) };
  }

  if (/\b(open|free|global)\b/i.test(withoutRes) || /مفتوح|المفتوحة/.test(withoutRes)) {
    return { type: 'open', num: 1 };
  }

  return null;
}

export function isBeinSportsChannel(name?: string | null, id?: string | null): boolean {
  return parseBeinChannelIdentity(name, id) !== null;
}

export function isBeinSports1Channel(name?: string | null, id?: string | null): boolean {
  const ident = parseBeinChannelIdentity(name, id);
  return ident !== null && ident.type === 'main' && ident.num === 1;
}

export function extractChannelQualityMeta(text: string, categoryId = ''): {
  qualityTag: string;
  shortQuality: string;
  rank: number;
  icon: string;
} {
  const norm = separateAttachedQualityTokens(String(text || '')).toLowerCase();
  const cat = String(categoryId || '').trim();

  if (/(?:^|[^a-z])(4k|uhd|2160p?)(?:[^a-z]|$)/i.test(norm) || cat === '411') {
    return { qualityTag: '4K UHD', shortQuality: '4K', rank: 1, icon: '🟣' };
  }
  if (/(?:^|[^a-z])(hevc|h\.?265)(?:[^a-z]|$)/i.test(norm)) {
    return { qualityTag: 'HEVC 1080p', shortQuality: 'HEVC', rank: 2, icon: '🟣' };
  }
  if (/(?:^|[^a-z])(fhd|1080p?|full\s*hd)(?:[^a-z]|$)/i.test(norm)) {
    return { qualityTag: 'FHD 1080p', shortQuality: 'FHD', rank: 3, icon: '🟢' };
  }
  if (/(?:^|[^a-z])(sd|480p?|576p?|med)(?:[^a-z]|$)/i.test(norm)) {
    return { qualityTag: 'SD 480p', shortQuality: 'SD', rank: 5, icon: '🟡' };
  }
  if (/(?:^|[^a-z])(low|360p?|240p?|144p?|weak|mobile)(?:[^a-z]|$)|ضعيف|اقتصادي|جوال/i.test(norm)) {
    return { qualityTag: 'LOW نت ضعيف', shortQuality: 'LOW', rank: 6, icon: '🟠' };
  }
  if (/(?:^|[^a-z])(hd|hq|720p?)(?:[^a-z]|$)/i.test(norm)) {
    return { qualityTag: 'HD 720p', shortQuality: 'HD', rank: 4, icon: '🔵' };
  }
  if (cat === '503') {
    return { qualityTag: '4K UHD', shortQuality: '4K', rank: 1, icon: '🟣' };
  }
  if (cat === '442') {
    return { qualityTag: 'FHD 1080p', shortQuality: 'FHD', rank: 3, icon: '🟢' };
  }
  return { qualityTag: 'HD 720p', shortQuality: 'HD', rank: 4, icon: '🔵' };
}

export function parseUniversalChannelIdentity(
  name?: string | null,
  id?: string | null
): string | null {
  const bein = parseBeinChannelIdentity(name, id);
  if (bein) {
    return `bein:${bein.type}:${bein.num}`;
  }

  const rawId = String(id || '')
    .replace(/^live_tv_(?:panel_[a-f0-9]+|new_auto_[a-f0-9]+)?/i, '')
    .trim();
  const rawNameStr = String(name || '').trim();
  const rawText = separateAttachedQualityTokens(`${rawNameStr} ${rawId}`)
    .trim()
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  if (!rawText) return null;

  const lower = rawText.toLowerCase();

  // Strip country prefixes, VIP tags, and resolution/quality tokens before parsing channel identity
  const cleaned = lower
    .replace(/^\|?[a-z]{2,4}\|?\s*[-:|]\s*/i, ' ')
    .replace(/\[[^\]]*\]|\([^)]*\)/g, ' ')
    .replace(
      /\b(2160p?|1080p?|720p?|576p?|480p?|360p?|240p?|144p?|4k|8k|uhd|fhd|hd|sd|low|hq|med|weak|mobile|h\.?264|h\.?265|hevc|avc|raw|source|vip|backup|bkp|50fps|60fps|hdr|24\/7|ar|arab|arabic|live|tv|channel)\b/gi,
      ' '
    )
    .replace(/\s+[fgl]\s*$/i, ' ')
    .replace(/ضعيف|اقتصادي|جوال|مباشر|قناة|قناه|عربي|عربية|بث|الفضائية|الفضائيه/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return null;

  const extractFirstNum = (str: string, max = 12): number => {
    const m = str.match(/(?:^|[^0-9])0?([1-9][0-9]?)(?:[^0-9]|$)/);
    if (m) {
      const n = Number(m[1]);
      if (n >= 1 && n <= max) return n;
    }
    if (/\bone\b|الأولى|الاولى/.test(str)) return 1;
    if (/\btwo\b|الثانية|الثانيه/.test(str)) return 2;
    if (/\bthree\b|الثالثة|الثالثه/.test(str)) return 3;
    if (/\bfour\b|الرابعة|الرابعه/.test(str)) return 4;
    if (/\bfive\b|الخامسة|الخامسه/.test(str)) return 5;
    if (/\bsix\b|السادسة|السادسه/.test(str)) return 6;
    if (/\bseven\b|السابعة|السابعه/.test(str)) return 7;
    if (/\beight\b|الثامنة|الثامنه/.test(str)) return 8;
    if (/\bnine\b|التاسعة|التاسعه/.test(str)) return 9;
    if (/\bten\b|العاشرة|العاشره/.test(str)) return 10;
    return 1;
  };

  // 1. SSC Sports (SSC 1..7, SSC EXTRA 1..3, SSC NEWS)
  if (/\bssc\b/i.test(cleaned) || /اس\s*اس\s*سي|إس\s*إس\s*سي|الرياضية\s*السعودية\s*ssc/i.test(cleaned)) {
    if (/\bnews\b|اخبار|إخبار/i.test(cleaned)) return 'ssc:news:1';
    if (/\b(extra|xtra)\b|اكسترا|إكسترا/i.test(cleaned)) {
      return `ssc:extra:${extractFirstNum(cleaned, 5)}`;
    }
    return `ssc:main:${extractFirstNum(cleaned, 9)}`;
  }

  // 2. Alkass / Alkaas Sports (Alkass 1..8)
  if (/\b(alkass|alkaas|al\s*kass|al\s*kaas)\b/i.test(cleaned) || /الكأس|الكاس/.test(cleaned)) {
    return `alkass:main:${extractFirstNum(cleaned, 10)}`;
  }

  // 3. Abu Dhabi Sports / AD Sports (Premium 1..2, Asia 1..2, Main 1..6)
  if (
    /\b(ad\s*sports?|abu\s*dhabi\s*sports?)\b/i.test(cleaned) ||
    /(ابوظبي|أبوظبي|ابو\s*ظبي|أبو\s*ظبي)\s*الرياضي/.test(cleaned)
  ) {
    if (/\bpremium\b|بريميوم|برميوم/.test(cleaned)) {
      return `adsports:premium:${extractFirstNum(cleaned, 4)}`;
    }
    if (/\basia\b|آسيا|اسيا/.test(cleaned)) {
      return `adsports:asia:${extractFirstNum(cleaned, 4)}`;
    }
    return `adsports:main:${extractFirstNum(cleaned, 8)}`;
  }

  // 3b. StarzPlay Sports (1..3)
  if (/\b(starz\s*play\s*sports?|starzplay\s*sports?)\b/i.test(cleaned) || /ستارز\s*بلاي\s*(سبورت|الرياضي)/.test(cleaned)) {
    return `starzplay:sports:${extractFirstNum(cleaned, 4)}`;
  }

  // 3c. Shahid Sports (1..8)
  if (/\bshahid\s*sports?\b/i.test(cleaned) || /شاهد\s*(سبورت|الرياضي)/.test(cleaned)) {
    return `shahidsports:main:${extractFirstNum(cleaned, 8)}`;
  }

  // 3d. Shasha Sports / Shasha TV (1..3)
  if (/\bshasha\b/i.test(cleaned) || /شاشا/.test(cleaned)) {
    if (/\bsports?\b|رياض/.test(cleaned)) {
      return `shasha:sport:${extractFirstNum(cleaned, 4)}`;
    }
    return `shasha:tv:${extractFirstNum(cleaned, 4)}`;
  }

  // 3e. STC Sports / STC TV (1..4)
  if (/\bstc\s*(sports?|tv)?\b/i.test(cleaned) && !/\b(cinema|drama|family)\b/i.test(cleaned)) {
    return `stcsports:main:${extractFirstNum(cleaned, 4)}`;
  }

  // 3f. DAZN Live (1..2)
  if (/\bdazn\b/i.test(cleaned)) {
    return `dazn:live:${extractFirstNum(cleaned, 4)}`;
  }

  // 4. ON Time Sports / ON Sport (1..3)
  if (
    /\b(on\s*time\s*sports?|ontime\s*sports?|on\s*sports?|onsport)\b/i.test(cleaned) ||
    /(اون|أون)\s*(تايم\s*)?سبورت/.test(cleaned)
  ) {
    return `ontime:main:${extractFirstNum(cleaned, 4)}`;
  }

  // 5. Dubai Sports / Dubai Racing (1..3)
  if (/\bdubai\s*sports?\b/i.test(cleaned) || /دبي\s*الرياضي/.test(cleaned)) {
    return `dubaisports:main:${extractFirstNum(cleaned, 5)}`;
  }
  if (/\bdubai\s*racing\b/i.test(cleaned) || /دبي\s*ريسينغ|دبي\s*للسباقات/.test(cleaned)) {
    return `dubairacing:main:${extractFirstNum(cleaned, 4)}`;
  }

  // 6. Alwan Sports (1..6)
  if (
    (/\balwan\b/i.test(cleaned) || /(الوان|ألوان)/.test(cleaned)) &&
    !/\b(zee|drama|quran|wathaeq|aflam|mosalsalat|turkey|korea|aghani|bollywood)\b|زي\s*الوان|دراما\s*الوان/i.test(cleaned)
  ) {
    return `alwan:main:${extractFirstNum(cleaned, 9)}`;
  }

  // 7. Thamanya / Thmanyah / Thmanayh / Thmanya Sports (1..4)
  if (/\b(thamanya|thmanyah|thmanayh|thmanya)\b/i.test(cleaned) || /ثمانية|ثمانيه/.test(cleaned)) {
    return `thamanya:main:${extractFirstNum(cleaned, 6)}`;
  }

  // 8. Other Arab Sports Channels (KSA Sports, Arryadia, Sharjah, Kuwait, Iraqia, Oman, Bahrain, Alrabiaa, La Liga Iraq)
  if (/\b(ksa\s*sports?|saudi\s*sports?)\b/i.test(cleaned) || /السعودية\s*الرياضية|الرياضية\s*السعودية/.test(cleaned)) {
    return `ksasports:main:${extractFirstNum(cleaned, 6)}`;
  }
  if (/\barryadia\b/i.test(cleaned) || /المغربية\s*الرياضية|الرياضية\s*المغربية/.test(cleaned)) {
    if (/\bolymp/i.test(cleaned)) return 'arryadia:olympics:1';
    return 'arryadia:main:1';
  }
  if (/\b(sharjah\s*sports?|uaealsharqasport)\b/i.test(cleaned) || /الشارقة\s*الرياضي/.test(cleaned)) {
    return 'sharjahsports:main:1';
  }
  if (/\b(kuwait\s*sports?|ktv\s*sport)\b/i.test(cleaned) || /الكويت\s*الرياضي/.test(cleaned)) {
    if (/\bplus\b|بلس/.test(cleaned)) return 'kuwaitsports:plus:1';
    return `kuwaitsports:main:${extractFirstNum(cleaned, 3)}`;
  }
  if (/\biraqia\s*sports?\b/i.test(cleaned) || /العراقية\s*الرياضي/.test(cleaned)) {
    return 'iraqiasports:main:1';
  }
  if (/\b(oman\s*(tv\s*)?sports?|omansport)\b/i.test(cleaned) || /عمان\s*الرياضي/.test(cleaned)) {
    return 'omansports:main:1';
  }
  if (/\bbahrain\s*sports?\b/i.test(cleaned) || /البحرين\s*الرياضي/.test(cleaned)) {
    return `bahrainsports:main:${extractFirstNum(cleaned, 3)}`;
  }
  if (/\balrabiaa\s*sports?\b/i.test(cleaned) || /الرابعة\s*الرياضي/.test(cleaned)) {
    return `alrabiaasports:main:${extractFirstNum(cleaned, 4)}`;
  }
  if (/\bla\s*liga\s*iraq/i.test(cleaned)) {
    return `laligairaq:main:${extractFirstNum(cleaned, 4)}`;
  }

  // 9. beIN Entertainment & International Sports (beIN Movies 1..4, Series 1..2, Drama, Box Office 1..3, Gourmet, EN 1..4, FR 1..3, NBA)
  if (/\bbe\s*in\b|\bbein\b|بي\s*[اإأ]ن|بين/.test(cleaned)) {
    if (/\b(english|eng|en)\b/i.test(cleaned)) {
      return `beinsp:english:${extractFirstNum(cleaned, 4)}`;
    }
    if (/\b(french|fr)\b/i.test(cleaned) && !/\bmax\b/i.test(cleaned)) {
      return `beinsp:french:${extractFirstNum(cleaned, 4)}`;
    }
    if (/\bnba\b/i.test(cleaned)) {
      return 'beinsp:nba:1';
    }
    if (/\bmovies?\b|أفلام|افلام/.test(cleaned)) {
      if (/\bpremiere\b/i.test(cleaned)) return 'beinent:movies:1';
      if (/\baction\b/i.test(cleaned)) return 'beinent:movies:2';
      if (/\bdrama\b/i.test(cleaned)) return 'beinent:movies:3';
      if (/\bfamily\b/i.test(cleaned)) return 'beinent:movies:4';
      return `beinent:movies:${extractFirstNum(cleaned, 6)}`;
    }
    if (/\bseries\b|مسلسلات/.test(cleaned)) {
      return `beinent:series:${extractFirstNum(cleaned, 4)}`;
    }
    if (/\bdrama\b|دراما/.test(cleaned)) {
      return `beinent:drama:${extractFirstNum(cleaned, 3)}`;
    }
    if (/\bbox\s*office\b|بوكس\s*اوفيس/.test(cleaned)) {
      return `beinent:boxoffice:${extractFirstNum(cleaned, 4)}`;
    }
    if (/\bgourmet\b|جورميه/.test(cleaned)) {
      return 'beinent:gourmet:1';
    }
  }

  // 10. MBC Package (MBC 1..5, Action, Max, Drama, Masr 1..2, Iraq, Bollywood)
  if (/\bmbc\b/i.test(cleaned) || /(ام|إم)\s*بي\s*سي/.test(cleaned)) {
    if (/\b(masr|misr|egypt)\b|مصر/.test(cleaned)) {
      if (/\bdrama\b|دراما/.test(cleaned)) return 'mbc:masrdrama:1';
      return `mbc:masr:${/2|٢/.test(cleaned) ? 2 : 1}`;
    }
    if (/\biraq\b|العراق|عراق/.test(cleaned)) return 'mbc:iraq:1';
    if (/\baction\b|اكشن|أكشن/.test(cleaned)) return 'mbc:action:1';
    if (/\bmax\b|ماكس/.test(cleaned)) return 'mbc:max:1';
    if (/\b(bollywood|bolyod)\b|بوليوود|بوليود/.test(cleaned)) return 'mbc:bollywood:1';
    if (/\bdrama\b|دراما/.test(cleaned)) {
      return /\+|\bplus\b|بلس/.test(cleaned) ? 'mbc:dramaplus:1' : 'mbc:drama:1';
    }
    const mNum = cleaned.match(/(?:^|[^0-9])([1-5])(?:[^0-9]|$)/);
    if (mNum) return `mbc:main:${mNum[1]}`;
    return 'mbc:main:1';
  }

  // 11. Rotana Package
  if (/\brotana\b/i.test(cleaned) || /روتانا/.test(cleaned)) {
    if (/\bcinema\b|سينما/.test(cleaned)) {
      if (/\begy|مصر/i.test(cleaned)) return 'rotana:cinema_egy:1';
      return 'rotana:cinema:1';
    }
    if (/\bcomedy\b|كوميدي/.test(cleaned)) return 'rotana:comedy:1';
    if (/\bdrama\b|دراما/.test(cleaned)) return 'rotana:drama:1';
    if (/\bkhalij|خليجي/.test(cleaned)) return 'rotana:khalijia:1';
    if (/\bclassic|كلاسيك|زمان/.test(cleaned)) return 'rotana:classic:1';
    if (/\bkids\b|كيدز|أطفال|اطفال/.test(cleaned)) return 'rotana:kids:1';
    if (/\baflam\b|أفلام|افلام/.test(cleaned)) return 'rotana:aflam:1';
    if (/\bclip|كليب/.test(cleaned)) return 'rotana:clip:1';
    if (/\bmusic|\bm\+|موسيقى|موسيقي/.test(cleaned)) return 'rotana:music:1';
  }

  // 12. Major News Channels
  if (/\b(al\s*jazeera|aljazeera|qataraljajeera|jsdec)\b/i.test(cleaned) || /الجزيرة|الجزيره/.test(cleaned)) {
    if (/\bmubasher\b|مباشر/.test(cleaned)) return 'news:aljazeera_mubasher';
    if (/\bdoc|وثائقي|\bjsdec\b/.test(cleaned)) return 'news:aljazeera_doc';
    if (/\beng|انجليز|إنجليز/.test(cleaned)) return 'news:aljazeera_en';
    if (/\b(amri|balkans)\b/.test(cleaned)) return null;
    return 'news:aljazeera';
  }
  if (/\b(al\s*arabiya|alarabiya|al\s*arabia|alarabia|uaealarabya)\b/i.test(cleaned) || /\bالعربية\b/.test(cleaned)) {
    if (/\bhadath\b|الحدث/.test(cleaned)) return 'news:alhadath';
    if (/\bprograms?\b|برامج/.test(cleaned)) return 'news:alarabiya_programs';
    return 'news:alarabiya';
  }
  if (/\b(al\s*hadath|alhadath)\b/i.test(cleaned) || /\bالحدث\b/.test(cleaned)) {
    if (/\b(iraq|libya|عراق|ليبيا)\b/i.test(cleaned)) return null;
    return 'news:alhadath';
  }
  if (/\bsky\s*news\b/i.test(cleaned) || /سكاي\s*نيوز/.test(cleaned)) {
    return 'news:skynewsarabia';
  }
  if (/\bbbc\b/i.test(cleaned) || /بي\s*بي\s*سي/.test(cleaned)) {
    if (/\bearth\b/i.test(cleaned)) return null;
    return 'news:bbcarabic';
  }
  if (/\basharq\b/i.test(cleaned) || /الشرق\s*(للأخبار|للاخبار|نيوز)?/.test(cleaned)) {
    if (/\bdoc|وثائقي/.test(cleaned)) return 'doc:asharqdoc';
    if (/\bdiscov|ديسكفري/.test(cleaned)) return 'doc:asharqdiscovery';
    return 'news:asharq';
  }
  if (/\b(mayadeen|almayadin)\b/i.test(cleaned) || /الميادين/.test(cleaned)) {
    return 'news:almayadeen';
  }

  // 13. Kids Channels
  if (/\b(spacetoon|space\s*toon)\b/i.test(cleaned) || /سبيستون|سبيس\s*تون/.test(cleaned)) {
    return 'kids:spacetoon';
  }
  if (/\b(cartoon\s*network|cn\s*arab)/i.test(cleaned) || /كرتون\s*(نتورك|نيتورك)/.test(cleaned)) {
    return 'kids:cn_arabic';
  }
  if (/\b(baraem|baraam)\b/i.test(cleaned) || /براعم/.test(cleaned)) {
    return 'kids:baraem';
  }
  if (/\bjeem\b/i.test(cleaned) || /\bجيم\b/.test(cleaned)) {
    return 'kids:jeem';
  }
  if (/\b(be\s*junior|bejunior)\b/i.test(cleaned)) {
    return 'kids:bejunior';
  }
  if (/\bmajid\b/i.test(cleaned) || /ماجد\s*(للأطفال|للاطفال)?/.test(cleaned)) {
    return 'kids:majid';
  }

  // 13b. Documentary Channels
  if (/\b(nat\s*geo|national\s*geographic|nationale\s*geographic|nationaljeo|natgeowild)\b/i.test(cleaned) || /ناشيونال\s*جيوغرافيك/.test(cleaned)) {
    if (/\bwild\b|البرية/.test(cleaned)) return 'doc:natgeowild';
    if (/\babu\s*dhabi\b|أبوظبي|ابوظبي/.test(cleaned)) return 'doc:natgeo_ad';
    return 'doc:natgeo';
  }
  if (/\b(wathaeqya|al\s*wathaeqya)\b/i.test(cleaned) || /الوثائقية\s*المصرية/.test(cleaned)) {
    return 'doc:wathaeqya';
  }

  // 13c. Moroccan 2M
  if (/\b2m\b/i.test(cleaned) || /المغربية\s*2/.test(cleaned)) {
    return 'ma:2m';
  }

  // 14. Generic normalized channel name for any other MASSTV channel (e.g. OSN, Shahid, Tunisian/Algerian/Egyptian/Gulf channels)
  const primaryNameSegment = String(name || '').split('|').find((seg) => seg.trim().length >= 2) || String(name || '');
  const genericNorm = separateAttachedQualityTokens(primaryNameSegment)
    .toLowerCase()
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/^\|?[a-z]{2,4}\|?\s*[-:|]\s*/i, '')
    .replace(/\[[^\]]*\]|\([^)]*\)/g, ' ')
    .replace(
      /\b(2160p?|1080p?|720p?|576p?|480p?|360p?|240p?|144p?|4k|8k|uhd|fhd|hd|sd|low|hq|med|weak|mobile|h\.?264|h\.?265|hevc|avc|raw|source|vip|backup|bkp|50fps|60fps|hdr|ar|arab|arabic|tv|channel)\b/gi,
      ' '
    )
    .replace(/[^\w\u0600-\u06FF]+/g, ' ')
    .trim()
    .replace(/\s+/g, '_');

  if (genericNorm.length >= 2) {
    return `norm:${genericNorm}`;
  }

  return null;
}

export function formatUnifiedLiveChannelName(rawName: string): string {
  const cleaned = separateAttachedQualityTokens(rawName)
    .replace(/^\|?[a-z]{2,3}\|?\s*[-:|]\s*/i, '')
    .replace(/\((?:h\.?265|hevc|4k|fhd|hd|sd|only\s*events)\)/gi, '')
    .replace(/\b(2160p?|1080p?|720p?|576p?|480p?|360p?|240p?|4k|uhd|fhd|hevc|h\.?265|hd|sd|low|hq)\b/gi, ' ')
    .replace(/\s+[fgl]\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length >= 2 ? cleaned : String(rawName || '').trim();
}

export async function getChannelQualitySummaryFromMasstv(
  channelName?: string | null,
  channelId?: string | null
): Promise<{
  hasMasstv: boolean;
  qualitiesCount: number;
  qualities: string[];
  badge: string;
}> {
  const liveStore =
    cachedAllLiveStreams && cachedAllLiveStreams.expiresAt > Date.now()
      ? cachedAllLiveStreams
      : await ensureAllLiveStreamsLoaded().catch(() => null);

  if (!liveStore) {
    return { hasMasstv: false, qualitiesCount: 0, qualities: [], badge: '' };
  }

  let effectiveName = String(channelName || '').trim();
  const cleanChId = String(channelId || '').trim();
  if (cleanChId.startsWith('mtv_live_') && !effectiveName) {
    const sIdNum = Number(cleanChId.replace(/^mtv_live_/i, '').trim());
    const foundBySid = sIdNum ? liveStore.byStreamId.get(sIdNum) : null;
    if (foundBySid) {
      effectiveName = String(foundBySid.name || foundBySid.n || '').trim();
    }
  }

  const identKey = parseUniversalChannelIdentity(effectiveName, cleanChId);
  if (!identKey) {
    return { hasMasstv: false, qualitiesCount: 0, qualities: [], badge: '' };
  }

  const matched = liveStore.byIdentityKey.get(identKey) || [];
  if (matched.length === 0) {
    return { hasMasstv: false, qualitiesCount: 0, qualities: [], badge: '' };
  }

  const qMap = new Map<string, { shortQuality: string; qualityTag: string; rank: number; icon: string }>();
  for (const c of matched) {
    const nameStr = String(c.name || c.n || effectiveName || '').trim();
    const catIdStr = String(c.category_id || '');
    const qMeta = extractChannelQualityMeta(nameStr, catIdStr);
    if (!qMap.has(qMeta.shortQuality)) {
      qMap.set(qMeta.shortQuality, qMeta);
    }
  }

  const sortedQualities = Array.from(qMap.values()).sort((a, b) => a.rank - b.rank);
  const qualities = sortedQualities.map((q) => q.shortQuality);

  if (qualities.length > 1) {
    return {
      hasMasstv: true,
      qualitiesCount: qualities.length,
      qualities,
      badge: `🌟 كل الجودات (${qualities.join(' • ')})`,
    };
  }

  const single = sortedQualities[0];
  return {
    hasMasstv: true,
    qualitiesCount: 1,
    qualities,
    badge: single ? `${single.icon} جودة ${single.qualityTag}` : '🔵 جودة HD 720p',
  };
}

export async function getMasstvBeinStreamsForChannel(
  channelName?: string | null,
  channelId?: string | null,
  netCode = ''
): Promise<
  Array<{
    streamId: number;
    channelId: string;
    originalName: string;
    qualityTag: string;
    shortQuality: string;
    rank: number;
    icon: string;
    rawUrl: string;
    proxiedStreamUrl: string;
    backupRemuxUrl: string;
  }>
> {
  // Always ensure live stream catalog is available for fast O(1) identity lookup across all 4,738 channels
  const liveStore =
    cachedAllLiveStreams && cachedAllLiveStreams.expiresAt > Date.now()
      ? cachedAllLiveStreams
      : await ensureAllLiveStreamsLoaded().catch(() => null);

  let effectiveName = String(channelName || '').trim();
  const cleanChId = String(channelId || '').trim();

  if (cleanChId.startsWith('mtv_live_') && liveStore) {
    const sIdNum = Number(cleanChId.replace(/^mtv_live_/i, '').trim());
    const foundBySid = sIdNum ? liveStore.byStreamId.get(sIdNum) : null;
    if (foundBySid && !effectiveName) {
      effectiveName = String(foundBySid.name || foundBySid.n || '').trim();
    }
  }

  const identKey = parseUniversalChannelIdentity(effectiveName, cleanChId);
  if (!liveStore || !identKey) return [];

  const matched = liveStore.byIdentityKey.get(identKey) || [];
  if (matched.length === 0) return [];

  const allMapped = matched.map((c: any) => {
    const sId = Number(c.stream_id || c.i || 0);
    const nameStr = String(c.name || c.n || effectiveName || 'LIVE').trim();
    const catIdStr = String(c.category_id || '');
    const qMeta = extractChannelQualityMeta(nameStr, catIdStr);
    const urls = buildMasstvLiveStreamUrls(sId, netCode);
    return {
      streamId: sId,
      channelId: `mtv_live_${sId}`,
      originalName: nameStr,
      qualityTag: qMeta.qualityTag,
      shortQuality: qMeta.shortQuality,
      rank: qMeta.rank,
      icon: qMeta.icon,
      rawUrl: urls.rawUrl,
      proxiedStreamUrl: urls.proxiedStreamUrl,
      backupRemuxUrl: urls.backupRemuxUrl,
    };
  });

  // Strictly keep ONLY 1 real stream per quality tier (4K, HEVC, FHD, HD, SD, LOW) — never invent qualities that don't exist!
  const seenQualities = new Set<string>();
  const uniqueByQuality: typeof allMapped = [];
  for (const item of allMapped) {
    if (seenQualities.has(item.shortQuality)) continue;
    seenQualities.add(item.shortQuality);
    uniqueByQuality.push(item);
  }

  uniqueByQuality.sort((a: any, b: any) => a.rank - b.rank);
  return uniqueByQuality;
}

export async function getMasstvBeinSports1Streams(netCode = '') {
  return getMasstvBeinStreamsForChannel('beIN SPORTS 1', 'live_tv_beinsport1', netCode);
}

export async function getMasstvLiveChannels(
  categoryId: string,
  searchQuery = '',
  netCode = '',
  limit = 400
): Promise<MasstvChannel[]> {
  const q = searchQuery.trim().toLowerCase();
  const cleanCatId = cleanCategoryIdParam(categoryId);
  const liveStore =
    cachedAllLiveStreams && cachedAllLiveStreams.expiresAt > Date.now()
      ? cachedAllLiveStreams
      : await ensureAllLiveStreamsLoaded().catch(() => null);

  let rawList: any[] = [];
  if (liveStore) {
    if (cleanCatId && cleanCatId !== 'all' && !q) {
      if (['442', '444', '503', '411'].includes(cleanCatId)) {
        rawList = [
          ...(liveStore.byCategory.get('442') || []),
          ...(liveStore.byCategory.get('444') || []),
          ...(liveStore.byCategory.get('503') || []),
          ...(liveStore.byCategory.get('411') || []),
        ];
      } else {
        rawList = liveStore.byCategory.get(cleanCatId) || [];
      }
    } else {
      rawList = liveStore.items;
    }
  } else {
    const targetCat = !cleanCatId || cleanCatId === 'all' ? '442' : cleanCatId;
    const fetched = await fetchXtreamJson('get_live_streams', { category_id: targetCat });
    rawList = Array.isArray(fetched) ? fetched : [];
  }

  if (q) {
    rawList = rawList.filter((c) =>
      String(c.name || '').toLowerCase().includes(q)
    );
  }

  // Group duplicate quality cards of the same channel into a single clean multi-quality channel card
  const seenIdentities = new Set<string>();
  const deduplicated: any[] = [];
  for (const c of rawList) {
    const nameStr = String(c.name || c.n || '').trim();
    const identKey = parseUniversalChannelIdentity(nameStr);
    if (identKey && !identKey.startsWith('norm:')) {
      if (seenIdentities.has(identKey)) continue;
      seenIdentities.add(identKey);
    } else if (identKey && identKey.startsWith('norm:') && liveStore) {
      const group = liveStore.byIdentityKey.get(identKey) || [];
      if (group.length > 1) {
        if (seenIdentities.has(identKey)) continue;
        seenIdentities.add(identKey);
      }
    }
    deduplicated.push(c);
    if (deduplicated.length >= limit) break;
  }

  return Promise.all(
    deduplicated.map(async (c: any, idx: number) => {
      const sId = Number(c.stream_id || c.i || 0);
      const urls = buildMasstvLiveStreamUrls(sId, netCode);
      const catIdStr = String(c.category_id || cleanCatId || '');
      const rawNameStr = String(c.name || c.n || `قناة ${idx + 1}`).trim();
      const qSummary = await getChannelQualitySummaryFromMasstv(rawNameStr, `mtv_live_${sId}`);
      const displayName =
        qSummary.qualitiesCount > 1 ? formatUnifiedLiveChannelName(rawNameStr) : rawNameStr;

      const identKey = parseUniversalChannelIdentity(rawNameStr);
      let resolvedImg = normalizeMasstvImage(c.stream_icon || c.l, 160);
      if (!resolvedImg && identKey && liveStore) {
        const siblings = liveStore.byIdentityKey.get(identKey) || [];
        for (const sib of siblings) {
          const sibImg = normalizeMasstvImage(sib.stream_icon || sib.l, 160);
          if (sibImg) {
            resolvedImg = sibImg;
            break;
          }
        }
      }
      if (!resolvedImg) {
        resolvedImg = resolveBrandFallbackLogo(identKey, rawNameStr, 160);
      }

      return {
        id: `mtv_live_${sId}`,
        streamId: sId,
        name: displayName,
        image: resolvedImg,
        categoryId: catIdStr,
        rawCategoryId: catIdStr,
        num: Number(c.num || idx + 1),
        url: urls.rawUrl,
        streamUrl: urls.rawUrl,
        proxiedStreamUrl: urls.proxiedStreamUrl,
        backupRemuxUrl: urls.backupRemuxUrl,
        agent: VLC_UA,
        type: 'tv',
        badge:
          qSummary.badge ||
          (/4k|uhd/i.test(rawNameStr)
            ? '🟣 جودة 4K UHD'
            : /fhd|1080/i.test(rawNameStr)
            ? '🟢 جودة FHD 1080p'
            : '🔵 جودة HD 720p'),
      };
    })
  );
}

export async function getMasstvMovies(
  categoryId: string,
  page = 1,
  searchQuery = '',
  netCode = '',
  pageSize = 60
): Promise<{
  items: MasstvMovie[];
  movies: MasstvMovie[];
  shows: MasstvMovie[];
  total: number;
  page: number;
  pages: number;
  hasMore: boolean;
}> {
  const q = searchQuery.trim().toLowerCase();
  const cleanCatId = cleanCategoryIdParam(categoryId);
  let rawList: any[] = [];

  if (cachedAllVodStreams && cachedAllVodStreams.expiresAt > Date.now()) {
    if (cleanCatId && cleanCatId !== 'all' && !q) {
      rawList = cachedAllVodStreams.byCategory.get(cleanCatId) || [];
    } else {
      rawList = cachedAllVodStreams.items;
    }
  } else if (q) {
    const all = await ensureAllVodStreamsLoaded();
    rawList = all.items;
  } else {
    // Fast path (~150ms) when 25,000-item full VOD cache is still warming in background
    ensureAllVodStreamsLoaded().catch(() => {});
    const defaultCat = cachedBootCategories?.vod?.[0]?.id || '450';
    const targetCat = !cleanCatId || cleanCatId === 'all' ? defaultCat : cleanCatId;
    const fetched = await fetchXtreamJson('get_vod_streams', { category_id: targetCat });
    rawList = Array.isArray(fetched) ? fetched : [];
  }

  if (q) {
    rawList = rawList.filter((m) =>
      String(m.name || m.title || '').toLowerCase().includes(q)
    );
  }

  // Sort newest added first
  rawList = [...rawList].sort((a, b) => Number(b.added || 0) - Number(a.added || 0));

  const total = rawList.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.max(1, Math.min(page, pages));
  const slice = rawList.slice((safePage - 1) * pageSize, safePage * pageSize);

  const items: MasstvMovie[] = slice.map((m: any) => {
    const sId = Number(m.stream_id || m.i || 0);
    const ext = String(m.container_extension || m.x || 'mp4').toLowerCase();
    const urls = buildMasstvVodStreamUrls('movie', sId, ext, netCode);
    const nameStr = String(m.name || m.title || 'فيلم').trim();
    const yearMatch = nameStr.match(/\b(19\d{2}|20\d{2})\b/);
    const catIdStr = String(m.category_id || cleanCatId || '');
    return {
      id: `mtv_movie_${sId}_${ext}`,
      streamId: sId,
      name: nameStr,
      image: normalizeMasstvImage(m.stream_icon || m.p, 320),
      categoryId: catIdStr,
      rawCategoryId: catIdStr,
      rating: m.rating && Number(m.rating) > 0 ? Number(m.rating).toFixed(1) : '8.2',
      year: String(m.year || (yearMatch ? yearMatch[1] : '2026')),
      ext,
      containerExtension: ext,
      added: String(m.added || ''),
      badge: ext.toUpperCase(),
      streamUrl: urls.rawUrl,
      rawUrl: urls.rawUrl,
      proxiedStreamUrl: urls.proxiedStreamUrl,
      directStreamUrl: urls.proxiedStreamUrl,
      backupRemuxUrl: urls.backupRemuxUrl,
      remuxStreamUrl: urls.backupRemuxUrl,
    };
  });

  return {
    items,
    movies: items,
    shows: items,
    total,
    page: safePage,
    pages,
    hasMore: safePage < pages,
  };
}

export async function getMasstvSeriesList(
  categoryId: string,
  page = 1,
  searchQuery = '',
  pageSize = 60
): Promise<{
  items: MasstvSeriesItem[];
  series: MasstvSeriesItem[];
  shows: MasstvSeriesItem[];
  total: number;
  page: number;
  pages: number;
  hasMore: boolean;
}> {
  const q = searchQuery.trim().toLowerCase();
  const cleanCatId = cleanCategoryIdParam(categoryId);
  let rawList: any[] = [];

  if (cachedAllSeriesList && cachedAllSeriesList.expiresAt > Date.now()) {
    if (cleanCatId && cleanCatId !== 'all' && !q) {
      rawList = cachedAllSeriesList.byCategory.get(cleanCatId) || [];
    } else {
      rawList = cachedAllSeriesList.items;
    }
  } else if (q) {
    const all = await ensureAllSeriesLoaded();
    rawList = all.items;
  } else {
    ensureAllSeriesLoaded().catch(() => {});
    const defaultCat = cachedBootCategories?.series?.[0]?.id || '115';
    const targetCat = !cleanCatId || cleanCatId === 'all' ? defaultCat : cleanCatId;
    const fetched = await fetchXtreamJson('get_series', { category_id: targetCat });
    rawList = Array.isArray(fetched) ? fetched : [];
  }

  if (q) {
    rawList = rawList.filter((s) =>
      String(s.name || s.title || '').toLowerCase().includes(q)
    );
  }

  rawList = [...rawList].sort((a, b) => Number(b.last_modified || 0) - Number(a.last_modified || 0));

  const total = rawList.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.max(1, Math.min(page, pages));
  const slice = rawList.slice((safePage - 1) * pageSize, safePage * pageSize);

  const items: MasstvSeriesItem[] = slice.map((s: any) => {
    const sId = Number(s.series_id || s.i || 0);
    const nameStr = String(s.name || s.title || 'مسلسل').trim();
    const backdropArr = Array.isArray(s.backdrop_path) ? s.backdrop_path : [];
    const catIdStr = String(s.category_id || cleanCatId || '');
    const yearStr = String(s.year || (s.releaseDate ? String(s.releaseDate).slice(0, 4) : '2026'));
    return {
      id: `mtv_series_${sId}`,
      seriesId: sId,
      name: nameStr,
      image: normalizeMasstvImage(s.cover || s.p, 320),
      backdrop: normalizeMasstvImage(backdropArr[0] || s.cover, 780),
      categoryId: catIdStr,
      rawCategoryId: catIdStr,
      rating: s.rating && Number(s.rating) > 0 ? Number(s.rating).toFixed(1) : '8.5',
      year: yearStr,
      releaseDate: yearStr,
      plot: String(s.plot || ''),
      cast: String(s.cast || ''),
      genre: String(s.genre || 'دراما وتشويق'),
      badge: 'مسلسل كامل',
    };
  });

  return {
    items,
    series: items,
    shows: items,
    total,
    page: safePage,
    pages,
    hasMore: safePage < pages,
  };
}

export async function getMasstvSeriesEpisodes(
  rawSeriesId: string | number,
  netCode = ''
): Promise<{
  seriesId: string;
  name: string;
  poster: string;
  plot: string;
  info: {
    title: string;
    cover: string;
    plot: string;
    cast: string;
    genre: string;
    rating: string;
  };
  seasons: number[];
  episodes: MasstvEpisode[];
}> {
  const cleanId = String(rawSeriesId).replace(/^mtv_series_/i, '').trim();
  const cached = seriesInfoCache.get(cleanId);
  let rawData: any;
  if (cached && cached.expiresAt > Date.now()) {
    rawData = cached.data;
  } else {
    rawData = await fetchXtreamJson('get_series_info', { series_id: cleanId }, 15000);
    seriesInfoCache.set(cleanId, {
      expiresAt: Date.now() + 20 * 60 * 1000,
      data: rawData,
    });
  }

  const info = rawData?.info || {};
  const episodesBySeason = rawData?.episodes || {};
  const seasons: number[] = [];
  const episodes: MasstvEpisode[] = [];
  const seriesPoster = normalizeMasstvImage(info.cover, 320);
  const seriesName = String(info.name || 'مسلسل');
  const seriesPlot = String(info.plot || '');

  for (const seasonKey of Object.keys(episodesBySeason)) {
    const sNum = Number(seasonKey) || 1;
    if (!seasons.includes(sNum)) seasons.push(sNum);
    const epArr = Array.isArray(episodesBySeason[seasonKey]) ? episodesBySeason[seasonKey] : [];
    for (const ep of epArr) {
      const epId = String(ep.id || '');
      if (!epId) continue;
      const ext = String(ep.container_extension || 'mp4').toLowerCase();
      const epNum = Number(ep.episode_num || 1);
      const urls = buildMasstvVodStreamUrls('series', epId, ext, netCode);
      const rawTitle = String(ep.title || `الحلقة ${epNum}`).trim();
      episodes.push({
        id: `mtv_ep_${epId}_${ext}`,
        episodeId: epId,
        episodeNum: epNum,
        season: Number(ep.season || sNum),
        name: rawTitle,
        title: rawTitle,
        duration: String(ep.info?.duration || ''),
        plot: String(ep.info?.plot || ''),
        image: normalizeMasstvImage(ep.info?.movie_image || ep.info?.cover_big, 320) || seriesPoster,
        ext,
        containerExtension: ext,
        streamUrl: urls.rawUrl,
        rawUrl: urls.rawUrl,
        proxiedStreamUrl: urls.proxiedStreamUrl,
        directStreamUrl: urls.proxiedStreamUrl,
        backupRemuxUrl: urls.backupRemuxUrl,
        remuxStreamUrl: urls.backupRemuxUrl,
      });
    }
  }

  seasons.sort((a, b) => a - b);
  return {
    seriesId: cleanId,
    name: seriesName,
    poster: seriesPoster,
    plot: seriesPlot,
    info: {
      title: seriesName,
      cover: seriesPoster,
      plot: seriesPlot,
      cast: String(info.cast || ''),
      genre: String(info.genre || ''),
      rating: info.rating && Number(info.rating) > 0 ? Number(info.rating).toFixed(1) : '8.5',
    },
    seasons,
    episodes,
  };
}

/**
 * Universal zero-transcode fragmented MP4 remuxer (`/api/masstv/remux/:type/:id`).
 * Copies H.264 video (`-c:v copy`) and converts audio to stereo AAC (`-c:a aac`) on the fly
 * so MKV files with AC3/EAC3 audio or TS streams work on 100% of browsers (including iOS Safari).
 */
export async function streamMasstvRemuxMp4(req: Request, res: Response) {
  const typeParam = String(req.params.type || 'movie').toLowerCase();
  const rawIdParam = String(req.params.id || '').trim();
  if (!rawIdParam) {
    return res.status(400).send('Missing stream id');
  }

  const queryExt = typeof req.query.ext === 'string' && req.query.ext.trim() ? req.query.ext.trim().toLowerCase().replace(/^\./, '') : '';
  const cleanId = rawIdParam.replace(/^mtv_(?:movie|ep|series|live)_/i, '');
  const m = cleanId.match(/^(\d+)(?:\.([a-z0-9]+))?$/i);
  const streamId = m ? m[1] : cleanId.split(/[_.]/)[0].replace(/\D/g, '');

  if (!streamId) {
    return res.status(400).send('Invalid stream id');
  }

  let fileExt = queryExt;
  if (!fileExt) {
    if (m && m[2] && m[2] !== 'mp4') {
      fileExt = m[2].toLowerCase();
    } else {
      const parts = cleanId.split(/[_.]/);
      if (parts.length > 1 && parts[1] && parts[1] !== 'mp4') {
        fileExt = parts[1].toLowerCase();
      } else {
        fileExt = typeParam === 'live' ? 'm3u8' : 'mkv';
      }
    }
  }

  const targetUrl =
    typeParam === 'live'
      ? `${xtreamConfig.host}/live/${xtreamConfig.username}/${xtreamConfig.password}/${streamId}.m3u8`
      : `${xtreamConfig.host}/${typeParam === 'series' || typeParam === 'episode' ? 'series' : 'movie'}/${xtreamConfig.username}/${xtreamConfig.password}/${streamId}.${fileExt}`;

  try {
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Accept-Ranges', 'none');

    const ffArgs = [
      '-hide_banner',
      '-loglevel',
      'error',
      '-user_agent',
      VLC_UA,
      '-reconnect',
      '1',
      '-reconnect_at_eof',
      '1',
      '-reconnect_streamed',
      '1',
      '-reconnect_delay_max',
      '5',
      '-probesize',
      '512k',
      '-analyzeduration',
      '1000000',
      '-i',
      targetUrl,
      '-map',
      '0:v:0',
      '-map',
      '0:a:0?',
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-ac',
      '2',
      '-b:a',
      '128k',
      '-f',
      'mp4',
      '-movflags',
      'frag_keyframe+empty_moov+default_base_moof',
      'pipe:1',
    ];

    const ff = spawn('ffmpeg', ffArgs);

    let ffStderr = '';
    if (ff.stderr) {
      ff.stderr.on('data', (d: Buffer) => {
        if (ffStderr.length < 2000) ffStderr += d.toString();
      });
    }

    let killed = false;
    const cleanup = () => {
      if (!killed) {
        killed = true;
        try {
          ff.kill('SIGKILL');
        } catch {}
      }
    };

    req.on('close', cleanup);
    res.on('close', cleanup);
    res.on('error', cleanup);

    ff.stdout.pipe(res);
    ff.on('error', (err) => {
      cleanup();
      if (!res.headersSent) res.status(502).send(`FFmpeg spawn error: ${err.message}`);
      else res.end();
    });
    ff.on('close', (code) => {
      cleanup();
      if (!res.headersSent && code !== 0) {
        console.warn(`[MASSTV REMUX] FFmpeg exited code ${code} for ${streamId}.${fileExt}:`, ffStderr);
        res.status(502).send(`Remux failed: ${ffStderr.slice(-200) || `exit code ${code}`}`);
      } else if (!res.writableEnded) {
        res.end();
      }
    });
  } catch (err: any) {
    if (!res.headersSent) {
      res.status(502).send(`Remux failed: ${err?.message || 'error'}`);
    } else {
      res.end();
    }
  }
}
