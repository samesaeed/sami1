import { buildMasstvLiveStreamUrls } from '../services/masstv.ts';
import { buildEncryptedStreamProxyUrl } from './streamCipher.ts';
import {
  buildBaseRequest,
  dramaPost,
  parseBackupString,
  resolveSingleStreamOption,
  LIVE_SERVER,
} from './dramalive.ts';
import type { StreamSourceOption } from './types.ts';

export interface UnifiedServerDef {
  index: number;
  label: string;
  baseLabel: string;
  quality: string;
  sourceType: 'masstv' | 'dramalive';
  speedTier: 'ultra' | 'high' | 'medium' | 'auto' | 'fast' | 'low' | 'universal';
  speedBadge: string;
  minSpeed: string;
  streamId?: number;
  isRemux?: boolean;
  dramaIdx?: number;
  latencyMs: number;
}

export function isBeinSports1(channelId: string, channelName: string): boolean {
  const cId = String(channelId || '').toLowerCase().trim();
  const cName = String(channelName || '').toLowerCase().trim();

  // Known specific IDs for beIN SPORTS 1 across DramaLive and MASSTV
  if (cId === 'live_tv_beinsport1' || cId === 'beinsport1') return true;
  if (['354258', '354245', '354226', '354214', '354201', '171036', '248400'].some((id) => cId.includes(id))) {
    // Make sure it's not max/xtra/afc/series
    if (!/max|xtra|afc|series|drama|movie|boxoffice|turkish|french|english|au\b|tr\b|fr\b|en\b/i.test(cName)) {
      return true;
    }
  }

  // Exclude spin-offs and language variants
  if (/max|xtra|afc|series|drama|movie|boxoffice|turkish|french|english|au\b|tr\b|fr\b|en\b/i.test(cName)) {
    return false;
  }

  // Positive name matches for beIN SPORTS 1
  if (/^bein\s+s\.\s*1\b/i.test(cName)) return true;
  if (/^(?:ar:?)?\s*bein\s*sports?\s*(?:fhd|hd|4k|sd|low)?\s*1\b/i.test(cName.replace(/\s+/g, ' '))) return true;
  if (/^(?:ar:?)?\s*bein\s*sp\s*(?:fhd|hd|4k|sd|low)?\s*1\b/i.test(cName.replace(/\s+/g, ' '))) return true;
  if (/بي\s*إ?ن\s*سبورت(?:س)?\s*(?:إتش\s*دي|hd|4k|fhd)?\s*1\b/i.test(cName)) return true;

  return false;
}

export const UNIFIED_BEIN_1_SERVERS: UnifiedServerDef[] = [
  // 1. نت ضعيف جداً وتوفير باقات (144p - 240p)
  {
    index: 0,
    label: 'جودة 1 — 📱 جودة ضعيفة جداً (144p - 240p توفير باقات ونت ضعيف جداً)',
    baseLabel: '📱 ضعيفة جداً',
    quality: '144p',
    sourceType: 'dramalive',
    speedTier: 'low',
    speedBadge: '📱 توفير باقات',
    minSpeed: '512 Kbps',
    dramaIdx: 3,
    latencyMs: 60,
  },

  // 2. نت ضعيف (SD 360p - 480p)
  {
    index: 1,
    label: 'جودة 2 — 🐢 جودة ضعيفة (SD 360p - 480p نت ضعيف)',
    baseLabel: '🐢 ضعيفة SD',
    quality: 'SD',
    sourceType: 'masstv',
    speedTier: 'low',
    speedBadge: '🐢 نت ضعيف SD',
    minSpeed: '1-2 Mbps',
    streamId: 354214,
    latencyMs: 14,
  },

  // 3. بث فوري مباشر بأقل تأخير زمني (Low Latency)
  {
    index: 2,
    label: 'جودة 3 — ⏱️ جودة سريعة (بث فوري بأقل تأخير زمني)',
    baseLabel: '⏱️ سريعة LOW',
    quality: 'LOW',
    sourceType: 'masstv',
    speedTier: 'fast',
    speedBadge: '⏱️ بث فوري',
    minSpeed: '2-3 Mbps',
    streamId: 354201,
    latencyMs: 10,
  },

  // 4. نت متوسط (HD 720p)
  {
    index: 3,
    label: 'جودة 4 — 📶 جودة متوسطة (HD 720p نت متوسط ومستقر)',
    baseLabel: '📶 متوسطة 720p',
    quality: '720p',
    sourceType: 'masstv',
    speedTier: 'medium',
    speedBadge: '📶 نت متوسط HD',
    minSpeed: '4-6 Mbps',
    streamId: 354226,
    latencyMs: 16,
  },

  // 5. نت مستقر وسريع (HD 1080p)
  {
    index: 4,
    label: 'جودة 5 — ⚡ جودة عالية (HD 1080p نت مستقر وسريع)',
    baseLabel: '⚡ عالية HD',
    quality: 'HD',
    sourceType: 'dramalive',
    speedTier: 'high',
    speedBadge: '⚡ نت سريع HD',
    minSpeed: '8-10 Mbps',
    dramaIdx: 1,
    latencyMs: 48,
  },

  // 6. نت قوي وبث سلس (FHD 1080p 60fps)
  {
    index: 5,
    label: 'جودة 6 — ⚡ جودة عالية جداً (FHD 1080p بث نقي وسلس)',
    baseLabel: '⚡ عالية FHD',
    quality: 'FHD',
    sourceType: 'masstv',
    speedTier: 'high',
    speedBadge: '⚡ جودة عالية FHD',
    minSpeed: '10-15 Mbps',
    streamId: 354245,
    latencyMs: 12,
  },

  // 7. نت فائق السرعة (4K Ultra HD)
  {
    index: 6,
    label: 'جودة 7 — 🚀 جودة فائقة (4K Ultra HD نت فائق السرعة)',
    baseLabel: '🚀 فائقة 4K',
    quality: '4K',
    sourceType: 'dramalive',
    speedTier: 'ultra',
    speedBadge: '🚀 جودة فائقة 4K',
    minSpeed: '20-25 Mbps',
    dramaIdx: 2,
    latencyMs: 55,
  },

  // 8. نت ألياف ضوئية فائق الدقة (4K UHD+)
  {
    index: 7,
    label: 'جودة 8 — 🚀 جودة سينمائية فائقة (4K UHD ألترا نت ألياف)',
    baseLabel: '🚀 سينمائية 4K+',
    quality: '4K+',
    sourceType: 'masstv',
    speedTier: 'ultra',
    speedBadge: '🚀 4K ألترا HD',
    minSpeed: '25-30 Mbps',
    streamId: 354258,
    latencyMs: 15,
  },

  // 9. متوافق شامل لجميع الأجهزة والشاشات (MP4 Remux)
  {
    index: 8,
    label: 'جودة 9 — 📺 جودة متوافقة لجميع الأجهزة والشاشات (MP4)',
    baseLabel: '📺 متوافقة MP4',
    quality: 'MP4',
    sourceType: 'masstv',
    speedTier: 'universal',
    speedBadge: '📺 توافق شامل',
    minSpeed: 'شامل',
    streamId: 354245,
    isRemux: true,
    latencyMs: 35,
  },
];

export async function resolveUnifiedBeinSports1(
  optionIndex: number,
  fgCode: string,
  netCode: string = ''
): Promise<{
  activeOptionIndex: number;
  options: any[];
  streamUrl: string;
  proxiedStreamUrl: string;
  mediaType: string;
  iframeUrl: string | null;
  headers: Record<string, string>;
  latencyMs: number;
}> {
  const VLC_UA = 'VLC/3.0.20 LibVLC/3.0.20';
  const requestedIdx = Math.min(Math.max(0, optionIndex), UNIFIED_BEIN_1_SERVERS.length - 1);
  const targetDef = UNIFIED_BEIN_1_SERVERS[requestedIdx];

  const formattedOptions = UNIFIED_BEIN_1_SERVERS.map((s) => {
    let optStreamUrl: string | null = null;
    if (s.sourceType === 'masstv' && s.streamId) {
      const u = buildMasstvLiveStreamUrls(s.streamId, netCode);
      optStreamUrl = s.isRemux ? u.backupRemuxUrl : u.proxiedStreamUrl;
    }
    return {
      index: s.index,
      label: s.label,
      baseLabel: s.baseLabel,
      quality: s.quality,
      sourceType: s.sourceType,
      speedTier: s.speedTier,
      speedBadge: s.speedBadge,
      minSpeed: s.minSpeed,
      healthy: true,
      latencyMs: s.latencyMs,
      streamUrl: optStreamUrl,
      isSmart: true,
    };
  });

  if (targetDef.sourceType === 'masstv' && targetDef.streamId) {
    const urls = buildMasstvLiveStreamUrls(targetDef.streamId, netCode);
    const useRemux = Boolean(targetDef.isRemux);
    return {
      activeOptionIndex: targetDef.index,
      options: formattedOptions,
      streamUrl: useRemux ? urls.backupRemuxUrl : urls.rawUrl,
      proxiedStreamUrl: useRemux ? urls.backupRemuxUrl : urls.proxiedStreamUrl,
      mediaType: useRemux ? 'mp4' : 'hls',
      iframeUrl: null,
      headers: { 'User-Agent': VLC_UA },
      latencyMs: targetDef.latencyMs,
    };
  }

  // Handle DramaLive source server
  try {
    const dramaRes = await dramaPost(
      `${LIVE_SERVER}glasbi`,
      {
        ...buildBaseRequest(fgCode),
        id: 'live_tv_beinsport1',
      },
      180_000
    );
    const liveObj =
      typeof dramaRes.live === 'string' ? JSON.parse(dramaRes.live) : dramaRes.live;

    const dramaOptions = parseBackupString(
      liveObj?.url || '',
      liveObj?.agent || '',
      liveObj?.backup || ''
    );

    const dramaChosen = dramaOptions[targetDef.dramaIdx ?? 0] || dramaOptions[0];
    if (dramaChosen) {
      const resolved = await resolveSingleStreamOption(
        'live_tv_beinsport1',
        dramaChosen.rawUrl,
        dramaChosen.agent,
        fgCode
      );

      if (resolved && ((resolved.streamUrl && resolved.streamUrl !== '1' && resolved.streamUrl !== '0') || resolved.iframeUrl)) {
        const isDirect =
          (resolved.mediaType === 'hls' ||
            resolved.mediaType === 'mp4' ||
            resolved.mediaType === 'dash') &&
          Boolean(resolved.streamUrl && resolved.streamUrl !== '1' && resolved.streamUrl !== '0');

        const proxiedPath = isDirect
          ? buildEncryptedStreamProxyUrl({
              url: resolved.streamUrl,
              headers: resolved.headers || {},
              swap: resolved.swap || {},
              code: netCode,
            })
          : null;
        const safeStreamUrl =
          proxiedPath || (resolved.streamUrl && resolved.streamUrl !== '1' && resolved.streamUrl !== '0' ? resolved.streamUrl : '');

        return {
          activeOptionIndex: targetDef.index,
          options: formattedOptions,
          streamUrl: safeStreamUrl,
          proxiedStreamUrl: safeStreamUrl,
          mediaType: isDirect ? (resolved.mediaType || 'hls') : 'iframe',
          iframeUrl: isDirect ? null : (resolved.iframeUrl || safeStreamUrl || null),
          headers: {},
          latencyMs: targetDef.latencyMs,
        };
      }
    }
  } catch (err: any) {
    console.warn('[UnifiedChannel] DramaLive server failed, falling back to MASSTV FHD:', err.message);
  }

  // Fallback to MASSTV FHD 1080p if resolution failed
  const fallbackUrls = buildMasstvLiveStreamUrls(354245, netCode);
  return {
    activeOptionIndex: targetDef?.index ?? 6,
    options: formattedOptions,
    streamUrl: fallbackUrls.rawUrl,
    proxiedStreamUrl: fallbackUrls.proxiedStreamUrl,
    mediaType: 'hls',
    iframeUrl: null,
    headers: { 'User-Agent': VLC_UA },
    latencyMs: 12,
  };
}
