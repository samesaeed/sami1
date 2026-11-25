import crypto from 'crypto';
import zlib from 'zlib';
import { Request, Response, NextFunction } from 'express';
import { getClientIp } from './auth.ts';

const CIPHER_SECRET = process.env.STREAM_CIPHER_SECRET || 'SAMI_PLUS_IRON_SHIELD_AES256_GCM_KEY_2026_V1';
const CIPHER_KEY = crypto.scryptSync(CIPHER_SECRET, 'streampulse-aes256-salt-v1', 32);

export interface EncryptedStreamPayload {
  url: string;
  headers: Record<string, string>;
  swap: Record<string, string>;
  onlyLowest: boolean;
}

export function encryptStreamProxyToken(payload: {
  url: string;
  headers?: Record<string, string> | string;
  swap?: Record<string, string> | string;
  onlyLowest?: boolean | string;
}): string {
  const cleanUrl = String(payload.url || '').trim();
  if (!cleanUrl || (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://'))) return '';

  let headersObj: Record<string, string> = {};
  if (typeof payload.headers === 'string' && payload.headers.trim()) {
    try {
      headersObj = JSON.parse(payload.headers);
    } catch {}
  } else if (payload.headers && typeof payload.headers === 'object') {
    headersObj = payload.headers;
  }

  let swapObj: Record<string, string> = {};
  if (typeof payload.swap === 'string' && payload.swap.trim()) {
    try {
      swapObj = JSON.parse(payload.swap);
    } catch {}
  } else if (payload.swap && typeof payload.swap === 'object') {
    swapObj = payload.swap;
  }

  const compact: Record<string, any> = { u: cleanUrl };
  if (Object.keys(headersObj).length > 0) compact.h = headersObj;
  if (Object.keys(swapObj).length > 0) compact.sw = swapObj;
  if (payload.onlyLowest === true || payload.onlyLowest === '1') compact.l = 1;

  const compressed = zlib.deflateRawSync(Buffer.from(JSON.stringify(compact), 'utf8'));
  // Deterministic 12-byte IV derived via HMAC-SHA256 so identical segments produce cache-friendly URLs while remaining cryptographically authenticated
  const iv = crypto.createHmac('sha256', CIPHER_KEY).update(compressed).digest().subarray(0, 12);
  const cipher = crypto.createCipheriv('aes-256-gcm', CIPHER_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(compressed), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return Buffer.concat([iv, authTag, encrypted]).toString('base64url');
}

export function decryptStreamProxyToken(token: string): EncryptedStreamPayload | null {
  try {
    const cleanToken = String(token || '').trim();
    if (!cleanToken) return null;
    const raw = Buffer.from(cleanToken, 'base64url');
    if (raw.length < 29) return null; // 12-byte IV + 16-byte AuthTag + >= 1 byte payload

    const iv = raw.subarray(0, 12);
    const authTag = raw.subarray(12, 28);
    const ciphertext = raw.subarray(28);

    const decipher = crypto.createDecipheriv('aes-256-gcm', CIPHER_KEY, iv);
    decipher.setAuthTag(authTag);
    const compressed = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    const jsonStr = zlib.inflateRawSync(compressed).toString('utf8');
    const parsed = JSON.parse(jsonStr);

    if (!parsed || typeof parsed.u !== 'string' || !parsed.u) return null;
    return {
      url: parsed.u,
      headers: parsed.h && typeof parsed.h === 'object' ? parsed.h : {},
      swap: parsed.sw && typeof parsed.sw === 'object' ? parsed.sw : {},
      onlyLowest: parsed.l === 1 || parsed.l === true,
    };
  } catch {
    return null;
  }
}

export function buildEncryptedStreamProxyUrl(params: {
  url: string;
  headers?: Record<string, string> | string;
  swap?: Record<string, string> | string;
  onlyLowest?: boolean | string;
  code?: string;
  appToken?: string;
  download?: boolean | string;
  filename?: string;
}): string {
  const rawUrl = String(params.url || '').trim();
  if (!rawUrl || rawUrl === '1' || rawUrl === '0') return '';
  if (rawUrl.startsWith('/api/stream-proxy?')) {
    return rawUrl;
  }
  if (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://')) {
    return '';
  }

  const token = encryptStreamProxyToken({
    url: rawUrl,
    headers: params.headers,
    swap: params.swap,
    onlyLowest: params.onlyLowest,
  });
  if (!token) return '';

  const lowerU = rawUrl.toLowerCase();
  const fmt = lowerU.includes('.m3u8')
    ? '.m3u8'
    : lowerU.includes('.mkv')
    ? '.mkv'
    : lowerU.includes('.mp4')
    ? '.mp4'
    : '';

  const qs = new URLSearchParams();
  qs.set('s', token);
  if (params.onlyLowest === true || params.onlyLowest === '1') {
    qs.set('onlyLowest', '1');
  }
  if (params.download === true || params.download === '1') {
    qs.set('download', '1');
  }
  if (params.filename) {
    qs.set('filename', params.filename);
  }
  if (params.code) {
    qs.set('code', params.code);
  }
  if (params.appToken) {
    qs.set('appToken', params.appToken);
  }
  if (fmt) {
    qs.set('fmt', fmt);
  }
  return `/api/stream-proxy?${qs.toString()}`;
}

// Anti-Scraper & Rate Limiter state for JSON API endpoints
const apiRateBuckets = new Map<string, { count: number; windowStart: number }>();
const SCRAPER_UA_REGEX = /\b(curl|python-requests|python-urllib|aiohttp|httpx|postmanruntime|insomnia|httrack|wget|scrapy|go-http-client|libwww-perl|java\/|php\/)\b/i;

export function apiSecurityShieldMiddleware(req: Request, res: Response, next: NextFunction) {
  const pathStr = req.path || '';
  if (!pathStr.startsWith('/api/')) {
    return next();
  }

  // Allow health check endpoints
  if (pathStr === '/api/health' || pathStr === '/api.json') {
    return next();
  }

  const ua = String(req.headers['user-agent'] || '').trim();
  const clientIp = getClientIp(req);
  const isLocalhost = clientIp === '127.0.0.1' || clientIp === '::1' || clientIp === '::ffff:127.0.0.1';

  // Media streaming routes (/api/stream-proxy, /api/image-proxy, /api/masstv/remux) may be accessed by legitimate video players (VLC, ExoPlayer, Safari)
  const isMediaRoute =
    pathStr.startsWith('/api/stream-proxy') ||
    pathStr.startsWith('/api/image-proxy') ||
    pathStr.startsWith('/api/masstv/remux') ||
    pathStr.startsWith('/api/vod/download');

  const isAppApiRoute = pathStr.startsWith('/api/app/');

  // Block automated CLI scrapers (curl, python-requests, Postman, wget, etc.) on JSON API routes from external IPs
  if (!isLocalhost && !isMediaRoute && ((!isAppApiRoute && !ua) || (ua && SCRAPER_UA_REGEX.test(ua)))) {
    return res.status(403).json({
      result: -1,
      error: 'Access Denied: Automated scraping tools and non-browser clients are blocked by Iron Shield.',
    });
  }

  // Rate limit JSON API resolution endpoints per IP (max 240 JSON requests per 60 seconds)
  if (!isLocalhost && !isMediaRoute) {
    const now = Date.now();
    const bucket = apiRateBuckets.get(clientIp);
    if (!bucket || now - bucket.windowStart > 60_000) {
      apiRateBuckets.set(clientIp, { count: 1, windowStart: now });
    } else {
      bucket.count += 1;
      if (bucket.count > 240) {
        return res.status(429).json({
          result: -1,
          error: 'تم تجاوز الحد المسموح للطلبات المتتالية، يرجى الانتظار لحظات والمحاولة مجدداً.',
        });
      }
    }

    if (apiRateBuckets.size > 5000) {
      for (const [k, v] of apiRateBuckets.entries()) {
        if (now - v.windowStart > 60_000) apiRateBuckets.delete(k);
      }
    }
  }

  next();
}
