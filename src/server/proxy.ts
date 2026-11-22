import { StreamOptionResult } from './types.ts';

export interface StreamHealthResult {
  healthy: boolean;
  latencyMs: number;
  httpStatus?: number;
  error?: string;
  checkedAt: number;
  rawManifestText?: string;
  finalManifestUrl?: string;
  childVariantUrl?: string;
  childManifestText?: string;
  firstSegmentUrl?: string;
}

// High-speed RAM cache for stream health results:
// - Healthy streams: cached for 60s
// - Broken/404 streams: cached for 180s (prevents hammering dead CDNs)
const streamHealthCache = new Map<string, StreamHealthResult & { expiresAt: number }>();

export function getCachedStreamHealth(cacheKey: string): StreamHealthResult | null {
  const cached = streamHealthCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      healthy: cached.healthy,
      latencyMs: cached.latencyMs,
      httpStatus: cached.httpStatus,
      error: cached.error,
      checkedAt: cached.checkedAt,
      rawManifestText: cached.rawManifestText,
      finalManifestUrl: cached.finalManifestUrl,
      childVariantUrl: cached.childVariantUrl,
      childManifestText: cached.childManifestText,
      firstSegmentUrl: cached.firstSegmentUrl,
    };
  }
  if (cached) {
    streamHealthCache.delete(cacheKey);
  }
  return null;
}

export function setCachedStreamHealth(cacheKey: string, result: StreamHealthResult): void {
  if (streamHealthCache.size > 2000) {
    streamHealthCache.clear();
  }
  const ttl = result.healthy ? 60_000 : 180_000;
  streamHealthCache.set(cacheKey, {
    ...result,
    expiresAt: Date.now() + ttl,
  });
}

/**
 * Fast Health Check & Manifest Pre-Fetcher for a resolved stream option.
 * Verifies HTTP status (200 vs 404/410/502), parses HLS manifests, and captures
 * the manifest text + first segment URL so the proxy can serve them in 0ms from RAM.
 */
export async function checkStreamHealth(
  resolved: StreamOptionResult,
  resolveDurationMs: number = 0,
  timeoutMs: number = 1800
): Promise<StreamHealthResult> {
  const targetUrl = resolved.streamUrl || resolved.iframeUrl || '';
  if (!targetUrl || targetUrl === '1' || targetUrl === '0' || !targetUrl.startsWith('http')) {
    return {
      healthy: false,
      latencyMs: 99999,
      error: 'رابط فارغ أو غير صالح',
      checkedAt: Date.now(),
    };
  }

  const cacheKey = `${resolved.mediaType}::${targetUrl}`;
  const cached = getCachedStreamHealth(cacheKey);
  if (cached) {
    return cached;
  }

  const pingStart = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let urlObj: URL | null = null;
    try {
      urlObj = new URL(targetUrl);
    } catch {}

    const defaultReferer = urlObj ? `${urlObj.origin}/` : 'https://dramalive.app/';
    const defaultOrigin = urlObj ? urlObj.origin : 'https://dramalive.app';

    const outgoingHeaders: Record<string, string> = {
      'User-Agent':
        resolved.headers['User-Agent'] ||
        resolved.headers['user-agent'] ||
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36',
      Accept: '*/*',
      Referer: resolved.headers['Referer'] || resolved.headers['referer'] || defaultReferer,
      Origin: resolved.headers['Origin'] || resolved.headers['origin'] || defaultOrigin,
    };

    // If stream is an iframe embed
    if (resolved.mediaType === 'iframe' || !resolved.streamUrl) {
      const iframeTarget = resolved.iframeUrl || resolved.directIframeUrl || targetUrl;
      const resp = await fetch(iframeTarget, {
        method: 'GET',
        headers: outgoingHeaders,
        redirect: 'follow',
        signal: controller.signal,
      });

      if (!resp.ok) {
        const res: StreamHealthResult = {
          healthy: false,
          latencyMs: 99999,
          httpStatus: resp.status,
          error: `HTTP ${resp.status}`,
          checkedAt: Date.now(),
        };
        setCachedStreamHealth(cacheKey, res);
        return res;
      }

      let sample = '';
      if (resp.body) {
        const reader = resp.body.getReader();
        try {
          const { value } = await reader.read();
          if (value) {
            sample = Buffer.from(value.subarray(0, 3072)).toString('utf8').toLowerCase();
          }
        } catch {}
        try { await reader.cancel(); } catch {}
      }

      if (
        sample.includes('file was deleted') ||
        sample.includes('file is no longer available') ||
        sample.includes('file has been deleted') ||
        sample.includes('domain protected') ||
        sample.includes('access denied')
      ) {
        const res: StreamHealthResult = {
          healthy: false,
          latencyMs: 99999,
          httpStatus: 404,
          error: 'الملف محذوف أو معطل (File deleted)',
          checkedAt: Date.now(),
        };
        setCachedStreamHealth(cacheKey, res);
        return res;
      }

      const res: StreamHealthResult = {
        healthy: true,
        latencyMs: Math.max(40, Math.round(Date.now() - pingStart + resolveDurationMs * 0.25)),
        httpStatus: resp.status,
        checkedAt: Date.now(),
      };
      setCachedStreamHealth(cacheKey, res);
      return res;
    }

    // Direct Media: HLS (.m3u8), MP4 (.mp4), DASH (.mpd)
    const isMp4Media =
      resolved.mediaType === 'mp4' ||
      (!targetUrl.includes('.m3u8') && /\.mp4(\?|&|$)/i.test(targetUrl));

    const resp = await fetch(targetUrl, {
      method: 'GET',
      headers: isMp4Media ? { ...outgoingHeaders, Range: 'bytes=0-2048' } : outgoingHeaders,
      redirect: 'follow',
      signal: controller.signal,
    });

    if (!resp.ok && resp.status !== 206) {
      const res: StreamHealthResult = {
        healthy: false,
        latencyMs: 99999,
        httpStatus: resp.status,
        error: `HTTP ${resp.status} Not Found`,
        checkedAt: Date.now(),
      };
      setCachedStreamHealth(cacheKey, res);
      return res;
    }

    const finalUrl = resp.url || targetUrl;
    if (isMp4Media) {
      try { await resp.body?.cancel(); } catch {}
      const totalLatency = Date.now() - pingStart;
      const res: StreamHealthResult = {
        healthy: true,
        latencyMs: Math.max(25, Math.round(totalLatency + resolveDurationMs * 0.25)),
        httpStatus: resp.status,
        checkedAt: Date.now(),
      };
      setCachedStreamHealth(cacheKey, res);
      return res;
    }

    let textBody = '';
    if (resp.body) {
      const reader = resp.body.getReader();
      const chunks: Uint8Array[] = [];
      let totalBytes = 0;
      try {
        while (totalBytes < 65536) {
          const { done, value } = await reader.read();
          if (done || !value) break;
          chunks.push(value);
          totalBytes += value.length;
        }
      } catch {}
      try { await reader.cancel(); } catch {}
      textBody = Buffer.concat(chunks).toString('utf8');
    }

    const lowerSample = textBody.toLowerCase();
    if (
      lowerSample.includes('domain protected') ||
      lowerSample.includes('access denied') ||
      lowerSample.includes('forbidden') ||
      lowerSample.includes('not allowed')
    ) {
      const res: StreamHealthResult = {
        healthy: false,
        latencyMs: 99999,
        httpStatus: 403,
        error: 'البث محمي أو غير مصرح به (Domain Protected)',
        checkedAt: Date.now(),
      };
      setCachedStreamHealth(cacheKey, res);
      return res;
    }

    let childVariantUrl: string | undefined;
    let childManifestText: string | undefined;
    let firstSegmentUrl: string | undefined;

    // If it's an HLS manifest (#EXTM3U), extract child variant / first segment for instant pre-warming
    if (textBody.startsWith('#EXTM3U') || textBody.includes('#EXT-X-STREAM-INF') || textBody.includes('#EXTINF')) {
      let mediaManifestText = textBody;
      let mediaBaseUrl = finalUrl;

      // Handle Master Playlist: pick lowest/fastest variant for instant startup
      if (mediaManifestText.includes('#EXT-X-STREAM-INF')) {
        const mLines = mediaManifestText.split(/\r?\n/);
        const variants: { uri: string; bw: number; height: number }[] = [];
        for (let i = 0; i < mLines.length; i++) {
          const line = mLines[i].trim();
          if (line.startsWith('#EXT-X-STREAM-INF')) {
            if (line.toLowerCase().includes('video="none"')) continue;
            const bwMatch = line.match(/BANDWIDTH=(\d+)/i);
            const resMatch = line.match(/RESOLUTION=\d+x(\d+)/i);
            const bw = bwMatch ? parseInt(bwMatch[1], 10) : 9999999;
            const height = resMatch ? parseInt(resMatch[1], 10) : 9999;
            while (i + 1 < mLines.length) {
              i++;
              const cand = mLines[i].trim();
              if (cand && !cand.startsWith('#')) {
                variants.push({ uri: cand, bw, height });
                break;
              }
            }
          }
        }

        if (variants.length > 0) {
          variants.sort((a, b) => (a.height - b.height) || (a.bw - b.bw));
          const chosenVariantUri = variants[0].uri;
          try {
            const childUrl = new URL(chosenVariantUri, new URL(finalUrl)).toString();
            const childController = new AbortController();
            const childTimer = setTimeout(() => childController.abort(), 950);
            const childResp = await fetch(childUrl, {
              method: 'GET',
              headers: {
                'User-Agent': outgoingHeaders['User-Agent'],
                Referer: outgoingHeaders['Referer'],
                Origin: outgoingHeaders['Origin'],
                Accept: '*/*',
              },
              redirect: 'follow',
              signal: childController.signal,
            });
            clearTimeout(childTimer);

            if (childResp.status === 404 || childResp.status === 410) {
              const res: StreamHealthResult = {
                healthy: false,
                latencyMs: 99999,
                httpStatus: childResp.status,
                error: `قائمة الجودة معطلة (${childResp.status})`,
                checkedAt: Date.now(),
              };
              setCachedStreamHealth(cacheKey, res);
              return res;
            }

            if (childResp.ok) {
              mediaBaseUrl = childResp.url || childUrl;
              mediaManifestText = await childResp.text();
              childVariantUrl = childUrl;
              childManifestText = mediaManifestText;
            }
          } catch {
            // Do not fail master manifest if child probe exceeded 950ms under high load
          }
        }
      }

      // Extract first playable segment URL from media manifest
      const pLines = mediaManifestText.split(/\r?\n/);
      let firstSegCandidate = '';
      for (const line of pLines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        if (trimmed.startsWith('#EXT-X-MAP:')) {
          const m = trimmed.match(/URI="([^"]+)"/i);
          if (m && m[1]) {
            firstSegCandidate = m[1].trim();
            break;
          }
        }
        if (!trimmed.startsWith('#')) {
          firstSegCandidate = trimmed;
          break;
        }
      }

      if (firstSegCandidate) {
        try {
          firstSegmentUrl = new URL(firstSegCandidate, new URL(mediaBaseUrl)).toString();
        } catch {}
      }
    }

    const totalLatency = Date.now() - pingStart;
    const res: StreamHealthResult = {
      healthy: true,
      latencyMs: Math.max(20, Math.round(totalLatency + resolveDurationMs * 0.25)),
      httpStatus: resp.status,
      checkedAt: Date.now(),
      rawManifestText: textBody.startsWith('#EXTM3U') ? textBody : undefined,
      finalManifestUrl: finalUrl,
      childVariantUrl,
      childManifestText,
      firstSegmentUrl,
    };
    setCachedStreamHealth(cacheKey, res);
    return res;
  } catch (err: any) {
    const res: StreamHealthResult = {
      healthy: false,
      latencyMs: 99999,
      error: err.name === 'AbortError' ? 'انتهت مهلة استجابة السيرفر (Timeout)' : (err.message || 'خطأ في الاتصال'),
      checkedAt: Date.now(),
    };
    setCachedStreamHealth(cacheKey, res);
    return res;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Legacy wrapper for probeResolvedStreamLatency
 */
export async function probeResolvedStreamLatency(
  resolved: StreamOptionResult,
  resolveDurationMs: number,
  timeoutMs: number = 2500
): Promise<{ alive: boolean; latencyMs: number }> {
  const result = await checkStreamHealth(resolved, resolveDurationMs, timeoutMs);
  return {
    alive: result.healthy,
    latencyMs: result.latencyMs,
  };
}
