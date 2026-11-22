import crypto from 'crypto';
import dns from 'dns';
import { StreamSourceOption, StreamOptionResult } from './types.ts';

try {
  dns.setDefaultResultOrder('ipv4first');
} catch {}

const AES_KEY = Buffer.from('43fc9b1a3f854049', 'utf8');
export const MAIN_SERVER = 'https://main.fastconnections.online/api/live/livedrama/v13.0.0/';
export const LIVE_SERVER = 'https://li0.highperformanceconnect.shop/api/live/livedrama/v13.0.0/';
export const REDIRECT_SERVER = 'https://re0.highperformanceconnect.shop/redirect/';
export const SPORT_SERVER = 'https://sp0.highperformanceconnect.shop/sport/';
export const VOD_SERVER = 'https://sh0.highperformanceconnect.shop/search/v3/';
export const DRAMALIVE_WEB_PLAYER_WRAPPER = 'https://li.highperformanceconnect.shop/player/v3/web.html?url=';

export function encryptPayload(obj: Record<string, unknown>): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-128-cbc', AES_KEY, iv);
  let encrypted = cipher.update(JSON.stringify(obj), 'utf8', 'base64');
  encrypted += cipher.final('base64');
  return `${encrypted}:${iv.toString('base64')}`;
}

export function decryptPayload(rawText: string): any {
  const cleaned = rawText.trim();
  const parts = cleaned.split(':');
  if (parts.length < 2) {
    throw new Error('Invalid encrypted response format');
  }
  const ct = Buffer.from(parts[0], 'base64');
  const iv = Buffer.from(parts[1], 'base64');
  const decipher = crypto.createDecipheriv('aes-128-cbc', AES_KEY, iv);
  let decrypted = decipher.update(ct, undefined, 'utf8');
  decrypted += decipher.final('utf8');
  return JSON.parse(decrypted);
}

export function buildBaseRequest(fgCode: string = '232425', lang: string = 'ar') {
  return {
    user_id: '1792618160757000_notloggedin.com_dramalive3',
    device_id: 'a7b43c29-6d00-43d2-9d5b-6f944ca3adfa',
    device_api: 'chrome/155.0.8059.12',
    version_name: 'web_241',
    language: lang,
    timezone: 'Asia/Riyadh',
    device_type: 'pc',
    os_platform: 'web',
    os: 'linux',
    KEY_ACTIVATED_TYPE: fgCode || '232425',
    store: 'web',
    isStoreVersion: true,
    isPremium: false,
    isCoupon_active: false,
    hideAds: false,
    appCount: '{"runCount":1,"adsLoaded":1,"adsShowed":1,"adsFailed":1}',
    mainServer: MAIN_SERVER,
  };
}

export function proxyImageUrl(rawUrl: string | undefined | null, width: number = 280): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  return `https://images.weserv.nl/?url=${encodeURIComponent(trimmed)}&w=${width}&output=webp`;
}

const upstreamCache = new Map<string, { expiresAt: number; data: any }>();
const upstreamInflight = new Map<string, Promise<any>>();

export async function dramaPost(endpointUrl: string, bodyObj: Record<string, unknown>, ttlMs: number = 90_000) {
  const cacheKey = `${endpointUrl}::${JSON.stringify(bodyObj)}`;
  const now = Date.now();
  const cached = upstreamCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }
  const inflight = upstreamInflight.get(cacheKey);
  if (inflight) {
    return inflight;
  }

  const reqPromise = (async () => {
    // Generate potential fallback endpoints for resilience against 404 or server address shifts
    const candidateUrls: string[] = [endpointUrl];

    if (endpointUrl.endsWith('/gcat')) {
      candidateUrls.unshift(endpointUrl.replace(/\/gcat$/, '/glt'));
    } else if (endpointUrl.endsWith('/gscat')) {
      candidateUrls.unshift(endpointUrl.replace(/\/gscat$/, '/gst'));
    }

    if (endpointUrl.includes('livedrama/v13.0.0')) {
      const primaryUrl = candidateUrls[0];
      if (primaryUrl.includes('li0.highperformanceconnect.shop')) {
        candidateUrls.push(primaryUrl.replace('li0.highperformanceconnect.shop', 'li.highperformanceconnect.shop'));
      }
      candidateUrls.push(
        primaryUrl
          .replace('li0.highperformanceconnect.shop', 'main.fastconnections.online')
          .replace('li.highperformanceconnect.shop', 'main.fastconnections.online')
      );
    } else if (endpointUrl.includes('/redirect/')) {
      if (endpointUrl.includes('re0.highperformanceconnect.shop')) {
        candidateUrls.push(endpointUrl.replace('re0.highperformanceconnect.shop', 're.highperformanceconnect.shop'));
      }
    } else if (endpointUrl.includes('/sport/')) {
      if (endpointUrl.includes('sp0.highperformanceconnect.shop')) {
        candidateUrls.push(endpointUrl.replace('sp0.highperformanceconnect.shop', 'sp.highperformanceconnect.shop'));
      }
      candidateUrls.push(
        endpointUrl
          .replace('sp0.highperformanceconnect.shop', 'main.fastconnections.online')
          .replace('sp.highperformanceconnect.shop', 'main.fastconnections.online')
      );
    } else if (endpointUrl.includes('/search/v3/')) {
      const primaryVodUrl = candidateUrls[0];
      if (primaryVodUrl.includes('sh0.highperformanceconnect.shop')) {
        candidateUrls.push(primaryVodUrl.replace('sh0.highperformanceconnect.shop', 'sh.highperformanceconnect.shop'));
      }
      candidateUrls.push(
        primaryVodUrl
          .replace('sh0.highperformanceconnect.shop', 'main.fastconnections.online')
          .replace('sh.highperformanceconnect.shop', 'main.fastconnections.online')
      );
    }

    for (const urlToTry of candidateUrls) {
      try {
        const encryptedBody = encryptPayload(bodyObj);
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 6000);

        const response = await fetch(urlToTry, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Referer': 'https://web.dramalive.cc/',
            'Origin': 'https://web.dramalive.cc',
            'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36',
          },
          body: encryptedBody,
          signal: controller.signal,
        });
        clearTimeout(timeout);

        if (response.ok) {
          const text = await response.text();
          const parsed = decryptPayload(text);
          if (upstreamCache.size > 2000) {
            upstreamCache.clear();
          }
          upstreamCache.set(cacheKey, { expiresAt: Date.now() + ttlMs, data: parsed });
          return parsed;
        }
      } catch {
        // Try next candidate URL
      }
    }

    // If all upstream mirrors fail or 404, return stale cache if present, or safe fallback object
    if (cached) {
      return cached.data;
    }

    return {
      result: 0,
      live: [],
      live_topics: [],
      matches: [],
      categories: [],
      shows: [],
      episodes: [],
      data: [],
      isFallback: true,
    };
  })().finally(() => {
    upstreamInflight.delete(cacheKey);
  });

  upstreamInflight.set(cacheKey, reqPromise);
  return reqPromise;
}

export function unwrapTwoApiStackUrl(rawUrl: string | undefined | null): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  let str = rawUrl.trim().replace(/\\\//g, '/');
  if (str.startsWith('{') || str.startsWith('[')) return str;

  let loopCount = 0;
  while (str.includes('twoapistack.work') && loopCount < 5) {
    loopCount++;
    const urlParamMatch = str.match(/[?&]url=([^&]+)/i) || str.match(/[?&]url=([\s\S]+)$/i);
    let extracted = '';
    if (urlParamMatch && urlParamMatch[1]) {
      extracted = urlParamMatch[1].trim();
    } else {
      const idx = str.indexOf('url=');
      if (idx !== -1) {
        extracted = str.slice(idx + 4).trim();
      }
    }
    if (extracted) {
      try {
        const decoded = decodeURIComponent(extracted);
        if (decoded.startsWith('http://') || decoded.startsWith('https://')) {
          extracted = decoded;
        }
      } catch {}
      if (extracted.startsWith('http://') || extracted.startsWith('https://')) {
        str = extracted.replace(/\\\//g, '/');
        continue;
      }
    }
    break;
  }

  return str.replace(/\\\//g, '/').trim();
}

export function parseBackupString(primaryUrl: string, primaryAgent: string, backupStr: string): StreamSourceOption[] {
  const options: StreamSourceOption[] = [];
  const seenKeys = new Set<string>();

  // Exact quality/description extractor from DramaLive Web (alL in main.dart.js)
  const extractDramaDescription = (raw: string, agent: string): string => {
    const trimmed = (raw || '').trim();
    const ag = (agent || '').trim();
    if (!trimmed) return '';

    try {
      if (ag === 'advanced' || ag === 'double_redirect' || trimmed.startsWith('{') || trimmed.startsWith('[')) {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === 'object' && parsed.description) {
          const desc = String(parsed.description).trim();
          if (desc && !desc.toLowerCase().includes('description')) {
            return desc;
          }
        }
      }
    } catch {}

    const descMatch = trimmed.match(/description_(.+?)_/i);
    if (descMatch && descMatch[1] && descMatch[1].toLowerCase() !== 'description') {
      return descMatch[1].trim();
    }

    const v2Match = trimmed.match(/V2redirectV2_([A-Za-z0-9+]+)_/);
    if (v2Match && v2Match[1] && v2Match[1].toLowerCase() !== 'description') {
      return v2Match[1].trim();
    }

    return '';
  };

  const addOption = (rawUrlInput: string, agentInput: string) => {
    const cleanRaw = unwrapTwoApiStackUrl((rawUrlInput || '').trim());
    const cleanAgent = (agentInput || 'Mozilla').trim();
    if (!cleanRaw || cleanRaw === '1' || cleanRaw === '0') return;

    // Exact deduplication key from DramaLive Web (alQ: url + "-" + agent)
    const dedupKey = `${cleanRaw}-${cleanAgent}`;
    if (seenKeys.has(dedupKey)) return;
    seenKeys.add(dedupKey);

    const idx = options.length;
    const desc = extractDramaDescription(cleanRaw, cleanAgent);
    const label = desc ? `سيرفر ${idx + 1} — ${desc}` : `سيرفر ${idx + 1}`;

    options.push({
      label,
      quality: desc || `سيرفر ${idx + 1}`,
      rawUrl: cleanRaw,
      agent: cleanAgent,
    });
  };

  if (primaryUrl && primaryUrl !== '1') {
    addOption(primaryUrl, primaryAgent || 'Mozilla');
  }

  if (backupStr && backupStr.trim().length > 0) {
    const items = backupStr.split('-;-');
    for (const item of items) {
      const trimmed = item.trim();
      if (!trimmed) continue;
      const parts = trimmed.split(' -- ');
      if (parts.length >= 2) {
        addOption(parts[0], parts[1]);
      }
    }
  }

  return options;
}

function decryptRawTextIfNeeded(rawText: string): string {
  const cleaned = (rawText || '').trim();
  if (!cleaned || cleaned.startsWith('<') || cleaned.startsWith('{') || cleaned.startsWith('[')) {
    return rawText;
  }
  const parts = cleaned.split(':');
  if (parts.length !== 2 || parts[0].length < 16) return rawText;
  try {
    const ct = Buffer.from(parts[0], 'base64');
    const iv = Buffer.from(parts[1], 'base64');
    if (iv.length !== 16) return rawText;
    const decipher = crypto.createDecipheriv('aes-128-cbc', AES_KEY, iv);
    let decrypted = decipher.update(ct, undefined, 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted || rawText;
  } catch {
    return rawText;
  }
}

function isValidDirectMediaUrl(candidateUrl: string): boolean {
  if (!candidateUrl || typeof candidateUrl !== 'string') return false;
  const trimmed = candidateUrl.trim().replace(/&amp;/g, '&');
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) return false;
  if (trimmed.includes('\n') || trimmed.includes('\r') || trimmed.includes('<')) return false;
  try {
    const u = new URL(trimmed);
    if (!u.hostname || !u.hostname.includes('.')) return false;
    if (!u.pathname || u.pathname === '/') return false;
    const lowerPath = u.pathname.toLowerCase();
    if (
      lowerPath.endsWith('.png') ||
      lowerPath.endsWith('.jpg') ||
      lowerPath.endsWith('.jpeg') ||
      lowerPath.endsWith('.gif') ||
      lowerPath.endsWith('.svg') ||
      lowerPath.endsWith('.webp') ||
      lowerPath.endsWith('.ico')
    ) {
      return false;
    }
    if (trimmed.includes('filename=oscartv.mp4')) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function resolveGooglePhotosDirectStream(
  rawPhotoUrl: string
): Promise<{ streamUrl: string; mediaType: string; headers: Record<string, string> } | null> {
  try {
    let targetUrl = unwrapTwoApiStackUrl(rawPhotoUrl).trim();
    if (!targetUrl.includes('photos.google.com') && !targetUrl.includes('photos.app.goo.gl')) {
      return null;
    }

    const desktopUa =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36';

    // If shortlink photos.app.goo.gl, resolve 302 redirect to photos.google.com/share/...
    if (targetUrl.includes('photos.app.goo.gl')) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const shortRes = await fetch(targetUrl, {
          redirect: 'manual',
          headers: { 'User-Agent': 'curl/8.0.1' },
          signal: controller.signal,
        });
        clearTimeout(timer);
        const loc = shortRes.headers.get('location');
        if (loc && loc.startsWith('http')) {
          targetUrl = loc;
        }
      } catch {
        clearTimeout(timer);
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    const res = await fetch(targetUrl, {
      headers: {
        'User-Agent': desktopUa,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
      redirect: 'follow',
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) return null;
    const html = await res.text();

    let baseLhUrl = '';
    let has720p = false;

    const photoIdMatch = targetUrl.match(/\/photo\/([A-Za-z0-9_-]+)/);
    const specificPhotoId = photoIdMatch ? photoIdMatch[1] : '';

    if (specificPhotoId) {
      const escapedId = specificPhotoId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const dataUrlRegex = new RegExp(
        `${escapedId}"[^>]*data-url="(https://lh3\\.googleusercontent\\.com/pw/[^"]+)"`,
        'i'
      );
      const dm = html.match(dataUrlRegex);
      if (dm && dm[1]) {
        baseLhUrl = dm[1];
      }

      let searchPos = 0;
      while ((searchPos = html.indexOf(specificPhotoId, searchPos)) !== -1) {
        const windowSlice = html.slice(searchPos, searchPos + 2500);
        const metaIdx = windowSlice.indexOf('"76647426"');
        if (metaIdx !== -1) {
          const metaSlice = windowSlice.slice(metaIdx, metaIdx + 900);
          if (metaSlice.includes('[22,') || metaSlice.includes('[37,')) {
            has720p = true;
          }
          const lhInMeta = metaSlice.match(/https:\/\/lh3\.googleusercontent\.com\/pw\/[A-Za-z0-9_-]+/);
          if (lhInMeta && lhInMeta[0]) {
            baseLhUrl = lhInMeta[0];
          }
          break;
        }
        searchPos += specificPhotoId.length;
      }
    }

    if (!baseLhUrl) {
      const metaIdx = html.indexOf('"76647426"');
      if (metaIdx !== -1) {
        const metaSlice = html.slice(metaIdx, metaIdx + 900);
        if (metaSlice.includes('[22,') || metaSlice.includes('[37,')) {
          has720p = true;
        }
        const lhInMeta = metaSlice.match(/https:\/\/lh3\.googleusercontent\.com\/pw\/[A-Za-z0-9_-]+/);
        if (lhInMeta && lhInMeta[0]) {
          baseLhUrl = lhInMeta[0];
        }
      }
    }

    if (!baseLhUrl) {
      const dm =
        html.match(/data-url="(https:\/\/lh3\.googleusercontent\.com\/pw\/[^"]+)"[^>]*data-isvideo="true"/i) ||
        html.match(/data-isvideo="true"[^>]*data-url="(https:\/\/lh3\.googleusercontent\.com\/pw\/[^"]+)"/i) ||
        html.match(/data-url="(https:\/\/lh3\.googleusercontent\.com\/pw\/[^"]+)"/i);
      if (dm && dm[1]) {
        baseLhUrl = dm[1];
      }
    }

    if (!baseLhUrl) return null;

    baseLhUrl = baseLhUrl.split('=')[0];
    const formatSuffix = has720p ? '=m22' : '=m18';
    const directMp4Url = `${baseLhUrl}${formatSuffix}`;

    return {
      streamUrl: directMp4Url,
      mediaType: 'mp4',
      headers: {
        'User-Agent': desktopUa,
        Referer: 'https://photos.google.com/',
      },
    };
  } catch {
    return null;
  }
}

async function resolveVidaraDirectStream(
  filecode: string
): Promise<{ streamUrl: string; mediaType: string; headers: Record<string, string> } | null> {
  if (!filecode || !/^[A-Za-z0-9_-]{5,}$/.test(filecode.trim())) return null;
  const code = filecode.trim();
  const ua =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
  const mirrors = ['https://gasobni.com', 'https://vidara.to', 'https://vidara.so'];

  for (const mirrorOrigin of mirrors) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(`${mirrorOrigin}/api/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': ua,
          Referer: `${mirrorOrigin}/e/${code}`,
          Origin: mirrorOrigin,
        },
        body: JSON.stringify({ filecode: code, device: 'web', codecs: [] }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const data: any = await res.json();
      const streamUrl = typeof data?.streaming_url === 'string' ? data.streaming_url.trim() : '';
      if (isValidDirectMediaUrl(streamUrl)) {
        return {
          streamUrl,
          mediaType: streamUrl.includes('.mp4') ? 'mp4' : 'hls',
          headers: {
            'User-Agent': ua,
            Referer: `${mirrorOrigin}/`,
            Origin: mirrorOrigin,
          },
        };
      }
    } catch {}
  }
  return null;
}

export function extractMediaFromHtmlText(
  html: string,
  reqHeaders: Record<string, string>
): { streamUrl: string; mediaType: string; headers: Record<string, string> } | null {
  if (!html || typeof html !== 'string') return null;

  // Unescape backslash-escaped URLs first (e.g. https:\/\/... or \/hls\/)
  const normalizedHtml = html.replace(/\\\//g, '/');

  // Check 0: OK.ru data-options embedded JSON
  const okOptsMatch = html.match(/data-options="([^"]+)"/);
  if (okOptsMatch && okOptsMatch[1]) {
    try {
      const rawOpts = okOptsMatch[1]
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, '&')
        .replace(/&#39;/g, "'");
      const parsedOpts = JSON.parse(rawOpts);
      const meta =
        typeof parsedOpts?.flashvars?.metadata === 'string'
          ? JSON.parse(parsedOpts.flashvars.metadata)
          : parsedOpts?.flashvars?.metadata;
      if (meta?.hlsManifestUrl && isValidDirectMediaUrl(meta.hlsManifestUrl)) {
        return {
          streamUrl: meta.hlsManifestUrl,
          mediaType: 'hls',
          headers: reqHeaders,
        };
      }
      if (Array.isArray(meta?.videos) && meta.videos.length > 0) {
        const bestVideo = meta.videos[meta.videos.length - 1];
        if (bestVideo?.url && isValidDirectMediaUrl(bestVideo.url)) {
          return {
            streamUrl: bestVideo.url,
            mediaType: 'mp4',
            headers: reqHeaders,
          };
        }
      }
    } catch {}
  }

  // Check 1: Direct .m3u8 or .mp4 URLs in raw text
  const directMatch = normalizedHtml.match(/https?:\/\/[^"'\s\\<>`]+?\.(?:m3u8|mp4|mpd)(?:\?[^"'\s\\<>`]*)?/i);
  if (directMatch && isValidDirectMediaUrl(directMatch[0])) {
    const foundUrl = directMatch[0].replace(/&amp;/g, '&');
    return {
      streamUrl: foundUrl,
      mediaType: foundUrl.includes('.mp4') ? 'mp4' : (foundUrl.includes('.mpd') ? 'dash' : 'hls'),
      headers: reqHeaders,
    };
  }

  // Check 2: Key-value patterns like file: "...", source: "...", sources: [{file: "..."}], hls: "..."
  const configMatch = normalizedHtml.match(/(?:file|source|src|stream|hls|video|streaming_url)\s*[:=]\s*["'](https?:\/\/[^"'\s\\<>`]+?\.(?:m3u8|mp4|mpd)[^"'\s\\<>`]*)["']/i);
  if (configMatch && configMatch[1] && isValidDirectMediaUrl(configMatch[1])) {
    const foundUrl = configMatch[1].replace(/&amp;/g, '&');
    return {
      streamUrl: foundUrl,
      mediaType: foundUrl.includes('.mp4') ? 'mp4' : (foundUrl.includes('.mpd') ? 'dash' : 'hls'),
      headers: reqHeaders,
    };
  }

  // Check 3: Base64-encoded URLs
  const b64Regex = /["'](aHR0c[a-zA-Z0-9+/=]{20,})["']/g;
  let b64Match;
  while ((b64Match = b64Regex.exec(normalizedHtml)) !== null) {
    try {
      const decoded = Buffer.from(b64Match[1], 'base64').toString('utf8');
      if (isValidDirectMediaUrl(decoded) && (decoded.includes('.m3u8') || decoded.includes('.mp4') || decoded.includes('.mpd'))) {
        return {
          streamUrl: decoded,
          mediaType: decoded.includes('.mp4') ? 'mp4' : (decoded.includes('.mpd') ? 'dash' : 'hls'),
          headers: reqHeaders,
        };
      }
    } catch {}
  }

  // Check 4: Unpack all packed scripts (Dean Edwards Packer: eval(function(p,a,c,k,e,...)))
  const evalRegex = /eval\(function\(p,a,c,k,e,[rd]\)[\s\S]*?split\(['"]\|['"]\)\)\)/g;
  let evalMatch;
  while ((evalMatch = evalRegex.exec(html)) !== null) {
    try {
      const codeInside = evalMatch[0].replace(/^eval\(/, '(').replace(/\)$/, ')');
      const unpacked = (new Function('return ' + codeInside))();
      if (typeof unpacked === 'string') {
        const unpackedClean = unpacked.replace(/\\\//g, '/');
        const innerMatch = unpackedClean.match(/https?:\/\/[^"'\s\\<>`]+?\.(?:m3u8|mp4|mpd)(?:\?[^"'\s\\<>`]*)?/i);
        if (innerMatch && isValidDirectMediaUrl(innerMatch[0])) {
          const foundUrl = innerMatch[0].replace(/&amp;/g, '&');
          return {
            streamUrl: foundUrl,
            mediaType: foundUrl.includes('.mp4') ? 'mp4' : (foundUrl.includes('.mpd') ? 'dash' : 'hls'),
            headers: reqHeaders,
          };
        }
        const innerConfig = unpackedClean.match(/(?:file|source|src|stream|hls|video)\s*[:=]\s*["'](https?:\/\/[^"'\s\\<>`]+?\.(?:m3u8|mp4|mpd)[^"'\s\\<>`]*)["']/i);
        if (innerConfig && innerConfig[1] && isValidDirectMediaUrl(innerConfig[1])) {
          const foundUrl = innerConfig[1].replace(/&amp;/g, '&');
          return {
            streamUrl: foundUrl,
            mediaType: foundUrl.includes('.mp4') ? 'mp4' : (foundUrl.includes('.mpd') ? 'dash' : 'hls'),
            headers: reqHeaders,
          };
        }
      }
    } catch {}
  }

  return null;
}

export async function extractDirectMediaFromEmbed(
  embedUrl: string,
  customReferer?: string
): Promise<{ streamUrl: string; mediaType: string; headers: Record<string, string> } | null> {
  try {
    let clean = unwrapTwoApiStackUrl(embedUrl);
    if (!clean.startsWith('http')) return null;
    if (clean.includes('twoapistack.work')) return null;

    // Fast-path if the embed URL is ALREADY a direct media file (.mp4, .m3u8, .mpd, or Google Photos)
    if (
      isValidDirectMediaUrl(clean) && (
        clean.includes('.mp4') ||
        clean.includes('.m3u8') ||
        clean.includes('.mpd') ||
        clean.includes('googleusercontent.com/pw/')
      )
    ) {
      const isMp4 = clean.includes('.mp4') || clean.includes('googleusercontent.com/pw/');
      const isDash = clean.includes('.mpd');
      return {
        streamUrl: clean,
        mediaType: isMp4 ? 'mp4' : isDash ? 'dash' : 'hls',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          Referer: customReferer || clean,
        },
      };
    }

    // Fast-path for Google Photos shared videos (photos.google.com & photos.app.goo.gl)
    if (clean.includes('photos.google.com') || clean.includes('photos.app.goo.gl')) {
      const resolvedGp = await resolveGooglePhotosDirectStream(clean);
      if (resolvedGp) return resolvedGp;
    }

    // Normalize legacy domains that migrated
    if (clean.includes('anafast.online/')) {
      clean = clean.replace('anafast.online/', 'anafast.org/');
    }

    // Direct extraction for Vidara / Vidaraa / Gasobni embeds
    const vidaraMatch = clean.match(/(?:vidara\.to|vidaraa\.cc|vidara\.so|gasobni\.com)\/e\/([A-Za-z0-9_-]+)/i);
    if (vidaraMatch && vidaraMatch[1]) {
      const resolvedVidara = await resolveVidaraDirectStream(vidaraMatch[1]);
      if (resolvedVidara) return resolvedVidara;
    }

    let cleanUrlObj: URL | null = null;
    try {
      cleanUrlObj = new URL(clean);
    } catch {}

    if (cleanUrlObj) {
      const qUrl =
        cleanUrlObj.searchParams.get('url') ||
        cleanUrlObj.searchParams.get('stream') ||
        cleanUrlObj.searchParams.get('file') ||
        cleanUrlObj.searchParams.get('source') ||
        cleanUrlObj.searchParams.get('src') ||
        cleanUrlObj.searchParams.get('hls') ||
        cleanUrlObj.searchParams.get('link');

      if (qUrl) {
        let candidate = qUrl.trim();
        if (!candidate.startsWith('http') && /^[a-zA-Z0-9+/=]+$/.test(candidate) && candidate.length > 20) {
          try {
            const decoded = Buffer.from(candidate, 'base64').toString('utf8');
            if (decoded.startsWith('http')) {
              candidate = decoded;
            }
          } catch {}
        }
        if (candidate.startsWith('http') && (candidate.includes('.m3u8') || candidate.includes('.mp4') || candidate.includes('.mpd'))) {
          return {
            streamUrl: candidate,
            mediaType: candidate.includes('.mp4') ? 'mp4' : (candidate.includes('.mpd') ? 'dash' : 'hls'),
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
              Referer: clean,
              Origin: cleanUrlObj.origin,
            },
          };
        }
      }
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5500);

    const upstreamRes = await fetch(clean, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Referer: customReferer || clean,
        Origin: cleanUrlObj ? cleanUrlObj.origin : 'https://dramalive.app',
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!upstreamRes.ok) return null;
    const html = await upstreamRes.text();
    if (
      html.includes('File was deleted') ||
      html.includes('File is no longer available') ||
      html.includes('File has been deleted') ||
      html.includes('This domain may be for sale') ||
      html.includes('copyrightsRestricted')
    ) {
      return { streamUrl: '', mediaType: 'dead', headers: {}, isDead: true } as any;
    }

    const origin = cleanUrlObj ? cleanUrlObj.origin : 'https://dramalive.app';
    const reqHeaders = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      Referer: clean,
      Origin: origin,
    };

    const extracted = extractMediaFromHtmlText(html, reqHeaders);
    if (extracted) {
      return extracted;
    }
  } catch {}
  return null;
}

const resolvedOptionCache = new Map<string, { expiresAt: number; data: StreamOptionResult }>();
const resolvedOptionInflight = new Map<string, Promise<StreamOptionResult>>();

export async function resolveSingleStreamOption(
  channelId: string,
  rawUrl: string,
  agent: string,
  fgCode: string,
  depth: number = 0
): Promise<StreamOptionResult> {
  if (depth === 0) {
    const cacheKey = `${channelId}::${agent}::${rawUrl}`;
    const now = Date.now();
    const cached = resolvedOptionCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return cached.data;
    }
    const inflight = resolvedOptionInflight.get(cacheKey);
    if (inflight) {
      return inflight;
    }
    const promise = resolveSingleStreamOptionInner(channelId, rawUrl, agent, fgCode, 0)
      .then((res) => {
        if (resolvedOptionCache.size > 1000) {
          resolvedOptionCache.clear();
        }
        resolvedOptionCache.set(cacheKey, { expiresAt: Date.now() + 60_000, data: res });
        return res;
      })
      .finally(() => {
        resolvedOptionInflight.delete(cacheKey);
      });
    resolvedOptionInflight.set(cacheKey, promise);
    return promise;
  }
  return resolveSingleStreamOptionInner(channelId, rawUrl, agent, fgCode, depth);
}

async function resolveSingleStreamOptionInner(
  channelId: string,
  rawUrl: string,
  agent: string,
  fgCode: string,
  depth: number = 0
): Promise<StreamOptionResult> {
  if (depth > 4) {
    throw new Error('Max redirect resolution depth reached');
  }

  let trimmedUrl = unwrapTwoApiStackUrl(rawUrl.trim());
  if (trimmedUrl.includes('shd-amg-fast-btpls.shahid.net/')) {
    trimmedUrl = trimmedUrl.replace('shd-amg-fast-btpls.shahid.net/', 'shd-amg-fast.edgenextcdn.net/');
  }
  const baseReq = buildBaseRequest(fgCode);

  const wrapSanitizedIframe = (targetIframeUrl: string): string => {
    const clean = unwrapTwoApiStackUrl(targetIframeUrl.trim());
    if (!clean || clean.includes('twoapistack.work')) return '';
    return `/api/player?url=${encodeURIComponent(clean)}`;
  };

  const wrapDirectExternalIframe = (targetIframeUrl: string): string => {
    const clean = unwrapTwoApiStackUrl(targetIframeUrl.trim());
    if (!clean || clean.includes('twoapistack.work')) return '';
    return clean;
  };

  if (agent === 'web-player') {
    const extracted = await extractDirectMediaFromEmbed(trimmedUrl);
    if (extracted && isValidDirectMediaUrl(extracted.streamUrl)) {
      return {
        streamUrl: extracted.streamUrl,
        headers: extracted.headers,
        swap: {},
        mediaType: extracted.mediaType,
        iframeUrl: wrapSanitizedIframe(trimmedUrl),
        directIframeUrl: wrapDirectExternalIframe(trimmedUrl),
      };
    }
    return {
      streamUrl: trimmedUrl,
      headers: {},
      swap: {},
      mediaType: 'iframe',
      iframeUrl: wrapSanitizedIframe(trimmedUrl),
      directIframeUrl: wrapDirectExternalIframe(trimmedUrl),
    };
  }

  if (agent === 'redirect') {
    const res = await dramaPost(`${REDIRECT_SERVER}glbr`, {
      ...baseReq,
      id: channelId,
      url: trimmedUrl,
      agent: 'redirect',
    });
    if (res.result === 0 && res.data && res.data.url && String(res.data.url).trim() !== '1') {
      return resolveSingleStreamOption(
        channelId,
        String(res.data.url).trim(),
        res.data.agent || 'advanced',
        fgCode,
        depth + 1
      );
    }
    throw new Error('Failed to resolve redirect stream');
  }

  if (agent === 'double_redirect') {
    let parsedObj: any = {};
    if (trimmedUrl.startsWith('{')) {
      try {
        parsedObj = JSON.parse(trimmedUrl);
      } catch {}
    }

    let targetFetchUrl = unwrapTwoApiStackUrl(parsedObj.url || (trimmedUrl.startsWith('{') ? '' : trimmedUrl));
    if (targetFetchUrl.includes('anafast.online/')) {
      targetFetchUrl = targetFetchUrl.replace('anafast.online/', 'anafast.org/');
    }
    let iframeCandidate = parsedObj.iframe ? unwrapTwoApiStackUrl(parsedObj.iframe) : '';
    if (iframeCandidate.includes('anafast.online/')) {
      iframeCandidate = iframeCandidate.replace('anafast.online/', 'anafast.org/');
    }

    const reqHeaders: Record<string, string> = parsedObj.headers || {
      'User-Agent':
        parsedObj.agent ||
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36',
    };

    // Direct media pre-check: If targetFetchUrl or iframeCandidate is ALREADY a direct media URL (.mp4, .m3u8, .mpd, or Google Photos), return natively!
    const directCandidate =
      targetFetchUrl && isValidDirectMediaUrl(targetFetchUrl) && (
        targetFetchUrl.includes('.mp4') ||
        targetFetchUrl.includes('.m3u8') ||
        targetFetchUrl.includes('.mpd') ||
        targetFetchUrl.includes('googleusercontent.com/pw/')
      )
        ? targetFetchUrl
        : iframeCandidate && isValidDirectMediaUrl(iframeCandidate) && (
            iframeCandidate.includes('.mp4') ||
            iframeCandidate.includes('.m3u8') ||
            iframeCandidate.includes('.mpd') ||
            iframeCandidate.includes('googleusercontent.com/pw/')
          )
        ? iframeCandidate
        : '';

    if (directCandidate) {
      const isMp4 = directCandidate.includes('.mp4') || directCandidate.includes('googleusercontent.com/pw/');
      const isDash = directCandidate.includes('.mpd');
      return {
        streamUrl: directCandidate,
        headers: reqHeaders,
        swap: {},
        mediaType: isMp4 ? 'mp4' : isDash ? 'dash' : 'hls',
        iframeUrl: undefined,
        directIframeUrl: directCandidate,
      };
    }

    // Fast-path for Google Photos shared videos (photos.google.com & photos.app.goo.gl)
    const gpCandidate =
      targetFetchUrl.includes('photos.google.com') || targetFetchUrl.includes('photos.app.goo.gl')
        ? targetFetchUrl
        : iframeCandidate.includes('photos.google.com') || iframeCandidate.includes('photos.app.goo.gl')
        ? iframeCandidate
        : '';
    if (gpCandidate) {
      const resolvedGp = await resolveGooglePhotosDirectStream(gpCandidate);
      if (resolvedGp) {
        return {
          streamUrl: resolvedGp.streamUrl,
          headers: resolvedGp.headers,
          swap: {},
          mediaType: resolvedGp.mediaType,
          iframeUrl: undefined,
          directIframeUrl: resolvedGp.streamUrl,
        };
      }
    }

    // Fast-path for Vidara / Vidaraa / Gasobni (both /api/stream with filecode and /e/<filecode>)
    const vidaraCodeFromData =
      typeof parsedObj.data === 'object' && parsedObj.data?.filecode
        ? String(parsedObj.data.filecode).trim()
        : '';
    const vidaraMatchUrl = (iframeCandidate || targetFetchUrl).match(
      /(?:vidara\.to|vidaraa\.cc|vidara\.so|gasobni\.com)\/e\/([A-Za-z0-9_-]+)/i
    );
    const vidaraCode = vidaraCodeFromData || (vidaraMatchUrl ? vidaraMatchUrl[1] : '');
    if (vidaraCode) {
      const resolvedVidara = await resolveVidaraDirectStream(vidaraCode);
      if (resolvedVidara) {
        return {
          streamUrl: resolvedVidara.streamUrl,
          headers: resolvedVidara.headers,
          swap: {},
          mediaType: resolvedVidara.mediaType,
          iframeUrl: wrapSanitizedIframe(iframeCandidate || targetFetchUrl),
          directIframeUrl: wrapDirectExternalIframe(iframeCandidate || targetFetchUrl),
        };
      }
    }

    // Step 1: Request proxy fetch URL from gp WITHOUT passing iframe so gp returns `data` proxy URL instead of forcing iframe_data
    let gpProxyFetchUrl = '';
    try {
      const gpRes = await dramaPost(`${REDIRECT_SERVER}gp`, {
        ...baseReq,
        url: targetFetchUrl,
        headers: parsedObj.headers ? JSON.stringify(parsedObj.headers) : '',
        source: 'double_redirect',
      });
      if (gpRes && gpRes.result === 0 && gpRes.data && String(gpRes.data).trim().startsWith('http')) {
        gpProxyFetchUrl = String(gpRes.data).trim();
      }
    } catch {}

    // Step 2: Fetch raw HTML/JSON data (supporting POST when parsedObj.data is present, and decrypting gp proxy responses)
    const hasPostData =
      parsedObj.data &&
      (typeof parsedObj.data === 'object'
        ? Object.keys(parsedObj.data).length > 0
        : String(parsedObj.data).trim().length > 0);

    let rawDataText = '';
    const fetchCandidates = hasPostData
      ? [targetFetchUrl, gpProxyFetchUrl].filter(Boolean)
      : [targetFetchUrl, gpProxyFetchUrl].filter(Boolean);

    for (const urlToFetch of fetchCandidates) {
      if (!urlToFetch || !urlToFetch.startsWith('http')) continue;
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5500);
        const isGpProxy = urlToFetch === gpProxyFetchUrl;

        let method = 'GET';
        let body: string | undefined = undefined;
        const headersToUse: Record<string, string> = isGpProxy
          ? {
              Origin: 'https://web.dramalive.cc',
              Referer: 'https://web.dramalive.cc/',
              'User-Agent': reqHeaders['User-Agent'] || 'Mozilla/5.0',
            }
          : { ...reqHeaders };

        if (hasPostData && !isGpProxy) {
          method = 'POST';
          if (typeof parsedObj.data === 'object') {
            headersToUse['Content-Type'] = 'application/json';
            body = JSON.stringify(parsedObj.data);
          } else {
            headersToUse['Content-Type'] =
              reqHeaders['Content-Type'] || 'application/x-www-form-urlencoded';
            body = String(parsedObj.data);
          }
        }

        const fetchRes = await fetch(urlToFetch, {
          method,
          headers: headersToUse,
          body,
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (fetchRes.ok) {
          const text = await fetchRes.text();
          const decodedText = isGpProxy ? decryptRawTextIfNeeded(text) : text;
          if (
            decodedText.trim().length > 0 &&
            !decodedText.includes('File was deleted') &&
            !decodedText.includes('File is no longer available') &&
            !decodedText.includes('Error code 520')
          ) {
            rawDataText = decodedText;
            break;
          }
        }
      } catch {}
    }

    if (rawDataText.trim().length > 0) {
      // Fast check: Did rawDataText already contain the direct media stream or unpacked stream?
      const directFromRaw = extractMediaFromHtmlText(rawDataText, reqHeaders);
      if (directFromRaw && isValidDirectMediaUrl(directFromRaw.streamUrl)) {
        return {
          streamUrl: directFromRaw.streamUrl,
          headers: directFromRaw.headers,
          swap: {},
          mediaType: directFromRaw.mediaType,
          iframeUrl: wrapSanitizedIframe(iframeCandidate || targetFetchUrl),
          directIframeUrl: wrapDirectExternalIframe(iframeCandidate || targetFetchUrl),
        };
      }

      try {
        const glbdrRes = await dramaPost(`${REDIRECT_SERVER}glbdr`, {
          ...baseReq,
          id: channelId,
          url: trimmedUrl,
          agent: 'double_redirect',
          raw_data: rawDataText,
        });
        if (
          glbdrRes.result === 0 &&
          glbdrRes.data &&
          glbdrRes.data.url &&
          String(glbdrRes.data.url).trim() !== '1'
        ) {
          const resolvedViaGlbdr = await resolveSingleStreamOption(
            channelId,
            String(glbdrRes.data.url).trim(),
            glbdrRes.data.agent || 'advanced',
            fgCode,
            depth + 1
          );
          if (
            resolvedViaGlbdr &&
            (resolvedViaGlbdr.mediaType === 'iframe' || isValidDirectMediaUrl(resolvedViaGlbdr.streamUrl))
          ) {
            return resolvedViaGlbdr;
          }
        }
      } catch {}
    }

    // Step 3: Direct scraper extraction on iframeCandidate or targetFetchUrl
    const customRef = reqHeaders['Referer'] || reqHeaders['referer'];
    const extracted = await extractDirectMediaFromEmbed(iframeCandidate || targetFetchUrl, customRef);
    if ((extracted as any)?.isDead) {
      throw new Error('Embed stream is expired or deleted');
    }
    if (extracted && isValidDirectMediaUrl(extracted.streamUrl)) {
      return {
        streamUrl: extracted.streamUrl,
        headers: extracted.headers,
        swap: {},
        mediaType: extracted.mediaType,
        iframeUrl: wrapSanitizedIframe(iframeCandidate || targetFetchUrl),
        directIframeUrl: wrapDirectExternalIframe(iframeCandidate || targetFetchUrl),
      };
    }

    // Do NOT return dead / expired embeds as iframes (which display "File is no longer available" or blank poster)
    if (
      rawDataText.includes('File was deleted') ||
      rawDataText.includes('File is no longer available') ||
      rawDataText.includes('File has been deleted') ||
      rawDataText.includes('This domain may be for sale')
    ) {
      throw new Error('Embed stream is expired or deleted');
    }

    const targetEmbedRaw = iframeCandidate || targetFetchUrl;
    if (targetEmbedRaw) {
      const targetEmbed = unwrapTwoApiStackUrl(targetEmbedRaw);
      if (targetEmbed && !targetEmbed.includes('twoapistack.work')) {
        const isDirect =
          targetEmbed.includes('.mp4') ||
          targetEmbed.includes('.m3u8') ||
          targetEmbed.includes('.mpd') ||
          targetEmbed.includes('googleusercontent.com/pw/');
        if (isDirect) {
          const isMp4 = targetEmbed.includes('.mp4') || targetEmbed.includes('googleusercontent.com/pw/');
          const isDash = targetEmbed.includes('.mpd');
          return {
            streamUrl: targetEmbed,
            headers: reqHeaders,
            swap: {},
            mediaType: isMp4 ? 'mp4' : isDash ? 'dash' : 'hls',
            iframeUrl: undefined,
            directIframeUrl: targetEmbed,
          };
        }
        return {
          streamUrl: targetEmbed,
          headers: reqHeaders,
          swap: {},
          mediaType: 'iframe',
          iframeUrl: wrapSanitizedIframe(targetEmbed),
          directIframeUrl: wrapDirectExternalIframe(targetEmbed),
        };
      }
    }

    throw new Error('Failed to resolve double_redirect stream');
  }

  if (agent === 'advanced' || trimmedUrl.startsWith('{')) {
    let parsed: any = {};
    try {
      parsed = JSON.parse(trimmedUrl);
    } catch {
      const cleanUrl = unwrapTwoApiStackUrl(trimmedUrl);
      if (!isValidDirectMediaUrl(cleanUrl)) {
        throw new Error('Invalid advanced stream URL');
      }
      return {
        streamUrl: cleanUrl,
        headers: { 'User-Agent': 'Mozilla/5.0' },
        swap: {},
        mediaType: cleanUrl.includes('.mpd') ? 'dash' : cleanUrl.includes('.mp4') ? 'mp4' : 'hls',
      };
    }

    if (parsed.iframe && !parsed.url) {
      const cleanTarget = unwrapTwoApiStackUrl(parsed.iframe);
      if (cleanTarget.includes('twoapistack.work')) {
        throw new Error('Invalid twoapistack stream');
      }
      const isDirect =
        cleanTarget.includes('.mp4') ||
        cleanTarget.includes('.m3u8') ||
        cleanTarget.includes('.mpd') ||
        cleanTarget.includes('googleusercontent.com/pw/');
      if (isDirect) {
        const isMp4 = cleanTarget.includes('.mp4') || cleanTarget.includes('googleusercontent.com/pw/');
        const isDash = cleanTarget.includes('.mpd');
        return {
          streamUrl: cleanTarget,
          headers: parsed.headers || {},
          swap: {},
          mediaType: isMp4 ? 'mp4' : isDash ? 'dash' : 'hls',
          iframeUrl: undefined,
          directIframeUrl: cleanTarget,
        };
      }
      const extracted = await extractDirectMediaFromEmbed(cleanTarget);
      if ((extracted as any)?.isDead) {
        throw new Error('Embed stream is expired or deleted');
      }
      if (extracted && isValidDirectMediaUrl(extracted.streamUrl)) {
        return {
          streamUrl: extracted.streamUrl,
          headers: extracted.headers,
          swap: {},
          mediaType: extracted.mediaType,
          iframeUrl: wrapSanitizedIframe(cleanTarget),
          directIframeUrl: wrapDirectExternalIframe(cleanTarget),
        };
      }
      return {
        streamUrl: cleanTarget,
        headers: parsed.headers || {},
        swap: {},
        mediaType: 'iframe',
        iframeUrl: wrapSanitizedIframe(cleanTarget),
        directIframeUrl: wrapDirectExternalIframe(cleanTarget),
      };
    }

    let finalUrl = unwrapTwoApiStackUrl(parsed.url || '');
    if (finalUrl === '1' || finalUrl === '0' || (!finalUrl.startsWith('http://') && !finalUrl.startsWith('https://'))) {
      finalUrl = '';
    }
    if (!isValidDirectMediaUrl(finalUrl) && !parsed.iframe) {
      throw new Error('Invalid stream URL in advanced payload');
    }
    const headers: Record<string, string> = parsed.headers || {};
    if (parsed.agent && !headers['User-Agent'] && !headers['user-agent']) {
      headers['User-Agent'] = parsed.agent;
    }
    const swap: Record<string, string> = parsed.swap && typeof parsed.swap === 'object' ? parsed.swap : {};
    const cleanIframe = parsed.iframe ? unwrapTwoApiStackUrl(parsed.iframe) : undefined;
    const wrappedIframe = cleanIframe ? wrapSanitizedIframe(cleanIframe) : undefined;
    const directIframe = cleanIframe ? wrapDirectExternalIframe(cleanIframe) : undefined;

    // If cleanIframe is present and finalUrl is empty or not a direct stream, extract direct media or consult DramaLive gp endpoint
    if (cleanIframe && (!finalUrl || finalUrl === cleanIframe)) {
      const extractedFromIframe = await extractDirectMediaFromEmbed(cleanIframe);
      if (extractedFromIframe && isValidDirectMediaUrl(extractedFromIframe.streamUrl)) {
        return {
          streamUrl: extractedFromIframe.streamUrl,
          headers: extractedFromIframe.headers,
          swap,
          mediaType: extractedFromIframe.mediaType,
          iframeUrl: wrappedIframe,
          directIframeUrl: directIframe,
        };
      }
      try {
        const gpRes = await dramaPost(`${REDIRECT_SERVER}gp`, {
          ...baseReq,
          url: finalUrl || cleanIframe,
          headers: Object.keys(headers).length > 0 ? JSON.stringify(headers) : '',
          source: 'live',
          iframe: cleanIframe,
        });
        if (gpRes && gpRes.result === 0) {
          if (gpRes.data && String(gpRes.data).trim().startsWith('http')) {
            finalUrl = String(gpRes.data).trim();
          } else if (gpRes.iframe_data && String(gpRes.iframe_data).trim().length > 0) {
            return {
              streamUrl: cleanIframe,
              headers,
              swap,
              mediaType: 'iframe',
              iframeUrl: wrapSanitizedIframe(cleanIframe),
              directIframeUrl: directIframe || String(gpRes.iframe_data).trim(),
            };
          }
        }
      } catch {}

      if (!finalUrl || !finalUrl.startsWith('http')) {
        return {
          streamUrl: cleanIframe,
          headers,
          swap,
          mediaType: 'iframe',
          iframeUrl: wrappedIframe,
          directIframeUrl: directIframe,
        };
      }
    }

    const mediaType =
      parsed.mediatype ||
      (finalUrl.includes('.mpd') ? 'dash' : finalUrl.includes('.mp4') ? 'mp4' : 'hls');

    return {
      streamUrl: finalUrl,
      headers,
      swap,
      mediaType,
      iframeUrl: wrappedIframe,
      directIframeUrl: directIframe,
      drm: parsed.drm || undefined,
    };
  }

  if (!trimmedUrl || trimmedUrl === '1' || trimmedUrl === '0' || (!trimmedUrl.startsWith('http://') && !trimmedUrl.startsWith('https://'))) {
    throw new Error('Invalid direct stream URL');
  }

  const headers: Record<string, string> = {};
  if (agent && !['shai', 'hls', 'dash', 'ss'].includes(agent.toLowerCase())) {
    headers['User-Agent'] = agent.includes('Mozilla')
      ? 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36'
      : agent;
  } else {
    headers['User-Agent'] = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36';
  }

  return {
    streamUrl: trimmedUrl,
    headers,
    swap: {},
    mediaType: trimmedUrl.includes('.mpd') ? 'dash' : 'hls',
  };
}

export const LEGACY_CHANNEL_SEARCH_MAP: Record<string, string> = {
  live_tv_beinsport1: 'beIN SPORTS 1',
  live_tv_beinsport2: 'beIN SPORTS 2',
  live_tv_beinsport3: 'beIN SPORTS 3',
  live_tv_beinsport4: 'beIN SPORTS 4',
  live_tv_ssc1: 'SSC 1',
  live_tv_ssc2: 'SSC 2',
  live_tv_alkass1: 'Alkass One',
  live_tv_ad_sports1: 'AD Sports 1',
};
