import crypto from 'crypto';

const AES_KEY = Buffer.from('43fc9b1a3f854049', 'utf8');
const MAIN_SERVER = 'https://main.fastconnections.online/api/live/livedrama/v13.0.0/';
const LIVE_SERVER = 'https://li.highperformanceconnect.shop/api/live/livedrama/v13.0.0/';
const REDIRECT_SERVER = 'https://re.highperformanceconnect.shop/redirect/';
const SPORT_SERVER = 'https://sp.highperformanceconnect.shop/sport/';
const VOD_SERVER = 'https://sh.highperformanceconnect.shop/search/v3/';

function encryptPayload(obj: Record<string, unknown>): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-128-cbc', AES_KEY, iv);
  let encrypted = cipher.update(JSON.stringify(obj), 'utf8', 'base64');
  encrypted += cipher.final('base64');
  return `${encrypted}:${iv.toString('base64')}`;
}

function decryptPayload(rawText: string): any {
  const cleaned = rawText.trim();
  const parts = cleaned.split(':');
  if (parts.length < 2) throw new Error('Invalid encrypted response format');
  const ct = Buffer.from(parts[0], 'base64');
  const iv = Buffer.from(parts[1], 'base64');
  const decipher = crypto.createDecipheriv('aes-128-cbc', AES_KEY, iv);
  let decrypted = decipher.update(ct, undefined, 'utf8');
  decrypted += decipher.final('utf8');
  return JSON.parse(decrypted);
}

function buildBaseRequest(fgCode: string = '232425', lang: string = 'ar') {
  return {
    user_id: '1792618160757000_notloggedin.com_dramalive3',
    device_id: 'a7b43c29-6d00-43d2-9d5b-6f944ca3adfa',
    device_api: 'chrome/155.0.8059.12',
    version_name: 'web_241',
    language: lang,
    timezone: 'UTC',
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

function proxyImageUrl(rawUrl: string | undefined | null, width: number = 240): string {
  if (!rawUrl || typeof rawUrl !== 'string' || !rawUrl.trim()) return '';
  return `https://images.weserv.nl/?url=${encodeURIComponent(rawUrl.trim())}&w=${width}&output=webp`;
}

async function dramaPost(endpointUrl: string, bodyObj: Record<string, unknown>) {
  const encryptedBody = encryptPayload(bodyObj);
  const response = await fetch(endpointUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Referer': 'https://web.dramalive.cc/',
      'Origin': 'https://web.dramalive.cc',
      'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36',
    },
    body: encryptedBody,
  });
  if (!response.ok) throw new Error(`Upstream HTTP ${response.status}`);
  const text = await response.text();
  return decryptPayload(text);
}

function unwrapTwoApiStackUrl(rawUrl: string | undefined | null): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (trimmed.includes('twoapistack.work') && trimmed.includes('url=')) {
    try {
      const u = new URL(trimmed);
      const inner = u.searchParams.get('url');
      if (inner && (inner.startsWith('http://') || inner.startsWith('https://'))) {
        return inner;
      }
    } catch {}
    const m = trimmed.match(/url=(https?:\/\/[^&]+)/);
    if (m && m[1]) {
      try {
        return decodeURIComponent(m[1]);
      } catch {
        return m[1];
      }
    }
  }
  return trimmed;
}

function parseBackupString(primaryUrl: string, primaryAgent: string, backupStr: string) {
  const options: any[] = [];
  const extractLabel = (raw: string, index: number, isPrimary: boolean) => {
    let quality = isPrimary ? 'الرئيسي' : `احتياطي ${index + 1}`;
    if (raw.includes('_description_4K_') || raw.includes('"description":"4K"')) quality = '4K Ultra';
    else if (raw.includes('_description_FHD_') || raw.includes('"description":"FHD"')) quality = 'FHD 1080p';
    else if (raw.includes('_description_HD_') || raw.includes('"description":"HD"')) quality = 'HD 720p';
    else if (raw.includes('_description_SD_') || raw.includes('"description":"SD"')) quality = 'SD متوسطة';
    else if (raw.includes('description_M+_')) quality = 'متعدد الجودات';
    else if (raw.includes('V2redirectV2_')) {
      const m = raw.match(/V2redirectV2_([A-Za-z0-9]+)_/);
      if (m && m[1] !== 'description') quality = m[1];
    } else if (raw.startsWith('{')) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed.description && !parsed.description.includes('description')) quality = parsed.description;
      } catch {}
    }
    return {
      label: isPrimary ? `السيرفر الرئيسي (${quality})` : `سيرفر ${index + 1} (${quality})`,
      quality,
    };
  };

  if (primaryUrl && primaryUrl !== '1') {
    const unwrapPrimary = unwrapTwoApiStackUrl(primaryUrl);
    const info = extractLabel(unwrapPrimary, 0, true);
    options.push({ label: info.label, quality: info.quality, rawUrl: unwrapPrimary, agent: primaryAgent || 'Mozilla' });
  }

  if (backupStr && backupStr.trim()) {
    backupStr.split('-;-').forEach((item) => {
      const trimmed = item.trim();
      if (!trimmed) return;
      const parts = trimmed.split(' -- ');
      if (parts.length >= 2) {
        const rawUrl = unwrapTwoApiStackUrl(parts[0].trim());
        const agent = parts[1].trim();
        if (!rawUrl || options.some((o) => o.rawUrl === rawUrl)) return;
        const info = extractLabel(rawUrl, options.length, false);
        options.push({ label: info.label, quality: info.quality, rawUrl, agent });
      }
    });
  }

  return options;
}

async function extractDirectMediaFromEmbed(
  embedUrl: string
): Promise<{ streamUrl: string; mediaType: string; headers: Record<string, string> } | null> {
  try {
    const clean = unwrapTwoApiStackUrl(embedUrl);
    if (!clean.startsWith('http')) return null;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);

    const upstreamRes = await fetch(clean, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Referer: clean,
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!upstreamRes.ok) return null;
    const html = await upstreamRes.text();

    const directMatch = html.match(/https?:\/\/[^"'\s\\]+\.(?:m3u8|mp4)[^"'\s\\]*/i);
    if (directMatch) {
      const foundUrl = directMatch[0];
      return {
        streamUrl: foundUrl,
        mediaType: foundUrl.includes('.mp4') ? 'mp4' : 'hls',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          Referer: clean,
        },
      };
    }

    const evalMatch = html.match(/eval\(function\(p,a,c,k,e,d\)[\s\S]*?split\('\|'\)\)\)/);
    if (evalMatch) {
      const codeInside = evalMatch[0].replace(/^eval\(/, '(').replace(/\)$/, ')');
      const unpacked = (new Function('return ' + codeInside))();
      const innerMatch = unpacked.match(/https?:\/\/[^"'\s\\]+\.(?:m3u8|mp4)[^"'\s\\]*/i);
      if (innerMatch) {
        const foundUrl = innerMatch[0];
        return {
          streamUrl: foundUrl,
          mediaType: foundUrl.includes('.mp4') ? 'mp4' : 'hls',
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            Referer: clean,
          },
        };
      }
    }
  } catch {
    // Ignore and fallback
  }
  return null;
}

async function resolveSingleStreamOption(
  channelId: string,
  rawUrl: string,
  agent: string,
  fgCode: string,
  depth: number = 0
): Promise<any> {
  if (depth > 4) throw new Error('Max redirect resolution depth reached');
  const trimmedUrl = unwrapTwoApiStackUrl(rawUrl.trim());
  const baseReq = buildBaseRequest(fgCode);

  if (agent === 'redirect') {
    const res = await dramaPost(`${REDIRECT_SERVER}glbr`, { ...baseReq, id: channelId, url: trimmedUrl, agent: 'redirect' });
    if (res.result === 0 && res.data && res.data.url) {
      return resolveSingleStreamOption(channelId, res.data.url, res.data.agent || 'advanced', fgCode, depth + 1);
    }
    throw new Error('Failed to resolve redirect stream');
  }

  if (agent === 'double_redirect') {
    let parsedObj: any = {};
    if (trimmedUrl.startsWith('{')) {
      try { parsedObj = JSON.parse(trimmedUrl); } catch {}
    }
    if (parsedObj.iframe) {
      const cleanTarget = unwrapTwoApiStackUrl(parsedObj.iframe);
      const extracted = await extractDirectMediaFromEmbed(cleanTarget);
      if (extracted) {
        return {
          streamUrl: extracted.streamUrl,
          headers: extracted.headers,
          swap: {},
          mediaType: extracted.mediaType,
          iframeUrl: `/api/player?url=${encodeURIComponent(cleanTarget)}`,
          directIframeUrl: cleanTarget,
        };
      }
      return {
        streamUrl: cleanTarget,
        headers: parsedObj.headers || {},
        swap: {},
        mediaType: 'iframe',
        iframeUrl: `/api/player?url=${encodeURIComponent(cleanTarget)}`,
        directIframeUrl: cleanTarget,
      };
    }
    const targetFetchUrl = parsedObj.url || trimmedUrl;
    const reqHeaders: Record<string, string> = parsedObj.headers || { 'User-Agent': parsedObj.agent || 'Mozilla/5.0' };
    const fetchRes = await fetch(targetFetchUrl, { headers: reqHeaders });
    const rawDataText = await fetchRes.text();

    const glbdrRes = await dramaPost(`${REDIRECT_SERVER}glbdr`, {
      ...baseReq,
      id: channelId,
      url: trimmedUrl,
      agent: 'double_redirect',
      raw_data: rawDataText,
    });
    if (glbdrRes.result === 0 && glbdrRes.data && glbdrRes.data.url) {
      return resolveSingleStreamOption(channelId, glbdrRes.data.url, glbdrRes.data.agent || 'advanced', fgCode, depth + 1);
    }
    throw new Error('Failed to resolve double_redirect stream');
  }

  if (agent === 'advanced' || trimmedUrl.startsWith('{')) {
    let parsed: any = {};
    try { parsed = JSON.parse(trimmedUrl); } catch {
      const cleanUrl = unwrapTwoApiStackUrl(trimmedUrl);
      return { streamUrl: cleanUrl, headers: { 'User-Agent': 'Mozilla/5.0' }, swap: {}, mediaType: 'hls' };
    }
    if (parsed.iframe && !parsed.url) {
      const cleanTarget = unwrapTwoApiStackUrl(parsed.iframe);
      const extracted = await extractDirectMediaFromEmbed(cleanTarget);
      if (extracted) {
        return {
          streamUrl: extracted.streamUrl,
          headers: extracted.headers,
          swap: {},
          mediaType: extracted.mediaType,
          iframeUrl: `/api/player?url=${encodeURIComponent(cleanTarget)}`,
          directIframeUrl: cleanTarget,
        };
      }
      return {
        streamUrl: cleanTarget,
        headers: parsed.headers || {},
        swap: {},
        mediaType: 'iframe',
        iframeUrl: `/api/player?url=${encodeURIComponent(cleanTarget)}`,
        directIframeUrl: cleanTarget,
      };
    }
    const finalUrl = unwrapTwoApiStackUrl(parsed.url || '');
    const headers: Record<string, string> = parsed.headers || {};
    if (parsed.agent && !headers['User-Agent']) headers['User-Agent'] = parsed.agent;
    const swap = parsed.swap && typeof parsed.swap === 'object' ? parsed.swap : {};
    const cleanIframe = parsed.iframe ? unwrapTwoApiStackUrl(parsed.iframe) : undefined;
    return {
      streamUrl: finalUrl,
      headers,
      swap,
      mediaType: parsed.mediatype || 'hls',
      iframeUrl: cleanIframe ? `/api/player?url=${encodeURIComponent(cleanIframe)}` : undefined,
      directIframeUrl: cleanIframe,
    };
  }

  return {
    streamUrl: trimmedUrl,
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/149.0.0.0 Safari/537.36' },
    swap: {},
    mediaType: trimmedUrl.includes('.mpd') ? 'dash' : 'hls',
  };
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const urlObj = new URL(req.url, `https://${req.headers.host || 'localhost'}`);
  const pathname = urlObj.pathname;

  try {
    if (pathname === '/api/topics') {
      const fgCode = urlObj.searchParams.get('fgCode') || '232425';
      const type = urlObj.searchParams.get('type') || 'tv';
      const lang = urlObj.searchParams.get('lang') || 'ar';
      const data = await dramaPost(`${LIVE_SERVER}glt`, { ...buildBaseRequest(fgCode, lang), type });
      const topics = (data.live_topics || []).map((t: any) => ({
        id: t.id_topic,
        name: t.name_topic,
        image: proxyImageUrl(t.img_url_topic, 160),
      }));
      return res.status(200).json({ result: 0, topics });
    }

    if (pathname === '/api/channels') {
      const fgCode = urlObj.searchParams.get('fgCode') || '232425';
      const topic = urlObj.searchParams.get('topic') || 'hot_now';
      const type = urlObj.searchParams.get('type') || 'tv';
      const lang = urlObj.searchParams.get('lang') || 'ar';
      const data = await dramaPost(`${LIVE_SERVER}glbt`, { ...buildBaseRequest(fgCode, lang), type, topic });
      const channels = (data.live || []).map((ch: any) => ({
        id: ch.id_live,
        name: ch.name,
        url: ch.url,
        agent: ch.agent,
        backup: ch.backup || '',
        topicId: ch.id_topic || topic,
        type: ch.type || type,
        image: proxyImageUrl(ch.img_url, 240),
      }));
      return res.status(200).json({ result: 0, channels });
    }

    if (pathname === '/api/search-channels') {
      const fgCode = urlObj.searchParams.get('fgCode') || '232425';
      const word = (urlObj.searchParams.get('q') || '').trim();
      const lang = urlObj.searchParams.get('lang') || 'ar';
      if (!word) return res.status(200).json({ result: 0, channels: [] });
      const data = await dramaPost(`${LIVE_SERVER}sl`, { ...buildBaseRequest(fgCode, lang), word });
      const channels = (data.live || []).map((ch: any) => ({
        id: ch.id_live,
        name: ch.name,
        url: ch.url,
        agent: ch.agent,
        backup: ch.backup || '',
        topicId: ch.id_topic || 'search',
        type: ch.type || 'tv',
        image: proxyImageUrl(ch.img_url, 240),
      }));
      return res.status(200).json({ result: 0, channels });
    }

    if (pathname === '/api/sport-matches') {
      const fgCode = urlObj.searchParams.get('fgCode') || '232425';
      const lang = urlObj.searchParams.get('lang') || 'ar';
      const data = await dramaPost(`${SPORT_SERVER}gm`, buildBaseRequest(fgCode, lang));
      const rawMatches = Array.isArray(data.data) ? data.data : [];
      const matches = rawMatches.map((m: any, idx: number) => ({
        id: m.id || `match_${idx}`,
        title: m.title || `${m.firstTeam || ''} vs ${m.secondtTeam || m.secondTeam || ''}`,
        tournament: m.topic || 'مباريات اليوم',
        time: (m.date || '').replace(/[()]/g, '').trim(),
        channelId: m.channel || '',
        url: m.url || '',
        firstTeam: m.firstTeam || '',
        firstTeamImage: proxyImageUrl(m.firstTeamImage, 160),
        firstTeamScore: m.firstTeamScore ?? '-',
        secondTeam: m.secondtTeam || m.secondTeam || '',
        secondTeamImage: proxyImageUrl(m.secondtTeamImage || m.secondTeamImage, 160),
        secondTeamScore: m.secondtTeamScore ?? m.secondTeamScore ?? '-',
      }));
      return res.status(200).json({ result: 0, matches });
    }

    if (pathname === '/api/vod/topics') {
      const fgCode = urlObj.searchParams.get('fgCode') || '232425';
      const data = await dramaPost(`${VOD_SERVER}gst`, buildBaseRequest(fgCode, 'ar'));
      const topics = (data.data || []).map((t: any) => ({ id: t.id, name: t.name, image: proxyImageUrl(t.image, 200) }));
      return res.status(200).json({ result: 0, topics });
    }

    if (pathname === '/api/vod/shows') {
      const fgCode = urlObj.searchParams.get('fgCode') || '232425';
      const topicId = urlObj.searchParams.get('topicId') || 'most_watched';
      const page = urlObj.searchParams.get('page') || '1';
      const q = (urlObj.searchParams.get('q') || '').trim();
      const data = q
        ? await dramaPost(`${VOD_SERVER}ss`, { ...buildBaseRequest(fgCode, 'ar'), word: q, smart_search: 'true' })
        : await dramaPost(`${VOD_SERVER}gsp`, { ...buildBaseRequest(fgCode, 'ar'), id: topicId, page });
      const shows = (data.data || []).map((s: any) => ({ id: s.id, name: s.name, image: proxyImageUrl(s.image, 300) }));
      return res.status(200).json({ result: 0, shows });
    }

    if (pathname === '/api/vod/episodes') {
      const fgCode = urlObj.searchParams.get('fgCode') || '232425';
      const showId = urlObj.searchParams.get('showId') || '';
      const data = await dramaPost(`${VOD_SERVER}gse`, { ...buildBaseRequest(fgCode, 'ar'), id: showId });
      const episodes = (data.data || []).map((ep: any) => ({ id: ep.id, name: ep.name, parentId: ep.parent_id || showId }));
      return res.status(200).json({ result: 0, episodes });
    }

    if (pathname === '/api/vod/resolve' && req.method === 'POST') {
      const { episodeId, fgCode = '232425', optionIndex = 0 } = req.body || {};
      const asoData = await dramaPost(`${VOD_SERVER}aso`, { ...buildBaseRequest(fgCode), id: episodeId });
      const rawList = Array.isArray(asoData.data) ? asoData.data : [];
      if (!rawList.length) return res.status(404).json({ error: 'لا توجد سيرفرات لهذه الحلقة' });
      const firstEntry = rawList[0];
      const options = parseBackupString(firstEntry.id || firstEntry.url || '', firstEntry.agent || 'double_redirect', firstEntry.backup || '');
      const chosenIdx = Math.min(Math.max(0, Number(optionIndex) || 0), options.length - 1);
      const resolved = await resolveSingleStreamOption(episodeId, options[chosenIdx].rawUrl, options[chosenIdx].agent, fgCode);
      const proxyParams = new URLSearchParams({
        url: resolved.streamUrl,
        headers: JSON.stringify(resolved.headers || {}),
        swap: JSON.stringify(resolved.swap || {}),
      });
      const isDirectMedia =
        resolved.mediaType === 'hls' ||
        resolved.mediaType === 'mp4' ||
        resolved.mediaType === 'dash';

      return res.status(200).json({
        result: 0,
        activeOptionIndex: chosenIdx,
        options: options.map((o, idx) => ({ index: idx, label: o.label, quality: o.quality, agent: o.agent })),
        streamUrl: resolved.streamUrl,
        proxiedStreamUrl: isDirectMedia ? `/api/stream-proxy?${proxyParams.toString()}` : null,
        mediaType: resolved.mediaType,
        iframeUrl: isDirectMedia ? null : resolved.iframeUrl,
        fallbackIframeUrl: resolved.iframeUrl,
        directIframeUrl: resolved.directIframeUrl || resolved.streamUrl,
      });
    }

    if (pathname === '/api/resolve-channel' && req.method === 'POST') {
      const { channelId, fgCode = '232425', optionIndex = 0, directRawUrl, directAgent } = req.body || {};
      let options: any[] = [];
      if (directRawUrl) {
        options = [{ label: 'سيرفر مباشر', rawUrl: directRawUrl, agent: directAgent || 'Mozilla', quality: 'HD' }];
      } else {
        const glasbiData = await dramaPost(`${LIVE_SERVER}glasbi`, { ...buildBaseRequest(fgCode), id: channelId });
        const liveObj = typeof glasbiData.live === 'string' ? JSON.parse(glasbiData.live) : glasbiData.live;
        if (!liveObj) return res.status(404).json({ error: 'لم يتم العثور على القناة' });
        options = parseBackupString(liveObj.url || '', liveObj.agent || '', liveObj.backup || '');
      }
      if (!options.length) return res.status(404).json({ error: 'لا توجد سيرفرات متاحة' });

      const startIdx = Math.min(Math.max(0, Number(optionIndex) || 0), options.length - 1);
      for (let attempt = 0; attempt < Math.min(options.length, 4); attempt++) {
        const currentIdx = (startIdx + attempt) % options.length;
        try {
          const resolved = await resolveSingleStreamOption(channelId, options[currentIdx].rawUrl, options[currentIdx].agent, fgCode);
          if (resolved.streamUrl) {
            const proxyParams = new URLSearchParams({
              url: resolved.streamUrl,
              headers: JSON.stringify(resolved.headers || {}),
              swap: JSON.stringify(resolved.swap || {}),
            });
            return res.status(200).json({
              result: 0,
              activeOptionIndex: currentIdx,
              options: options.map((o, idx) => ({ index: idx, label: o.label, quality: o.quality, agent: o.agent })),
              streamUrl: resolved.streamUrl,
              proxiedStreamUrl: `/api/stream-proxy?${proxyParams.toString()}`,
              mediaType: resolved.mediaType,
              iframeUrl: resolved.iframeUrl,
            });
          }
        } catch {}
      }
      return res.status(502).json({ error: 'تعذر الاتصال بالسيرفر' });
    }

    if (pathname === '/api/stream-proxy') {
      const targetUrl = urlObj.searchParams.get('url');
      if (!targetUrl) return res.status(400).send('Missing url');
      let customHeaders: Record<string, string> = {};
      let swapRules: Record<string, string> = {};
      try { customHeaders = JSON.parse(urlObj.searchParams.get('headers') || '{}'); } catch {}
      try { swapRules = JSON.parse(urlObj.searchParams.get('swap') || '{}'); } catch {}

      const outgoingHeaders: Record<string, string> = {
        'User-Agent': customHeaders['User-Agent'] || 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/149.0.0.0 Safari/537.36',
        Accept: '*/*',
      };
      if (customHeaders['Referer']) outgoingHeaders['Referer'] = customHeaders['Referer'];
      if (customHeaders['Origin']) outgoingHeaders['Origin'] = customHeaders['Origin'];

      const upstream = await fetch(targetUrl, { headers: outgoingHeaders, redirect: 'follow' });
      if (!upstream.ok) return res.status(upstream.status).send(`Upstream ${upstream.status}`);

      const finalResponseUrl = upstream.url || targetUrl;
      const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
      const isLikelyManifest = finalResponseUrl.includes('.m3u8') || finalResponseUrl.endsWith('.html') || contentType.includes('mpegurl') || contentType.includes('text/');

      if (isLikelyManifest) {
        const buffer = Buffer.from(await upstream.arrayBuffer());
        if (buffer.subarray(0, 64).toString('utf8').trim().startsWith('#EXTM3U')) {
          let manifestText = buffer.toString('utf8');
          for (const [k, v] of Object.entries(swapRules)) {
            if (k) manifestText = manifestText.split(k).join(v);
          }
          const baseUrlObj = new URL(finalResponseUrl);
          const headersStr = JSON.stringify(customHeaders);
          const swapStr = JSON.stringify(swapRules);

          const wrapProxyUrl = (rawUri: string) => {
            let resolvedUri = rawUri.trim();
            try { resolvedUri = new URL(resolvedUri, baseUrlObj).toString(); } catch {}
            const p = new URLSearchParams({ url: resolvedUri, headers: headersStr, swap: swapStr });
            return `/api/stream-proxy?${p.toString()}`;
          };

          const rewritten = manifestText
            .split(/\r?\n/)
            .map((line) => {
              const t = line.trim();
              if (!t) return line;
              if (t.startsWith('#')) return line.replace(/URI="([^"]+)"/g, (_, u) => `URI="${wrapProxyUrl(u)}"`);
              return wrapProxyUrl(t);
            })
            .join('\n');

          res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
          return res.status(200).send(rewritten);
        }
        res.setHeader('Content-Type', contentType || 'video/mp2t');
        return res.status(200).send(buffer);
      }

      res.setHeader('Content-Type', contentType.includes('javascript') ? 'video/mp2t' : contentType || 'video/mp2t');
      const arrayBuffer = await upstream.arrayBuffer();
      return res.status(200).send(Buffer.from(arrayBuffer));
    }

    if (pathname === '/api/player') {
      let targetUrl = urlObj.searchParams.get('url') || '';
      if (!targetUrl) return res.status(400).send('Missing url');
      targetUrl = unwrapTwoApiStackUrl(targetUrl);

      const directParam = urlObj.searchParams.get('direct') === '1' || urlObj.searchParams.get('raw') === '1';
      if (directParam) {
        res.writeHead(302, { Location: targetUrl });
        return res.end();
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

          // Neutralize sandbox check scripts and blockers safely
          const sandboxScriptRegex = /<script\b[^>]*>(?:(?!<\/script>)[\s\S])*?Disable sandbox to play the video(?:(?!<\/script>)[\s\S])*?<\/script>/gi;
          let sanitized = origHtml
            .replace(sandboxScriptRegex, '<!-- sandbox script removed -->')
            .replace(/hasAttribute\(['"]sandbox['"]\)/gi, 'hasAttribute("data-disabled-sb")')
            .replace(/Disable sandbox to play the video/gi, '');

          if (!sanitized.includes('<base ')) {
            sanitized = sanitized.replace(/<head>/i, `<head>\n<base href="${origin}/">`);
          }

          const topBarHtml = `
          <div id="sp-player-bar" style="position:fixed;top:8px;left:8px;z-index:9999999;direction:ltr;pointer-events:auto;">
            <a href="${targetUrl}" target="_blank" rel="noopener noreferrer" style="background:rgba(15,23,42,0.85);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);color:#38bdf8;padding:4px 10px;border-radius:8px;text-decoration:none;font-weight:600;font-size:11px;display:flex;align-items:center;gap:4px;border:1px solid rgba(56,189,248,0.3);box-shadow:0 4px 12px rgba(0,0,0,0.5);transition:transform 0.2s, background 0.2s;" title="فتح في نافذة كاملة جديدة">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
              <span>نافذة كاملة ↗</span>
            </a>
          </div>
          <style>
            html, body { margin: 0 !important; padding: 0 !important; width: 100% !important; height: 100% !important; overflow: hidden !important; background: #000 !important; }
          </style>
          `;

          sanitized = sanitized.replace(/<body[^>]*>/i, (m) => `${m}\n${topBarHtml}`);
          return res.status(200).send(sanitized);
        }
      } catch (err) {
        // Fallback
      }

      return res.status(200).send(`<!DOCTYPE html>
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
    }

    return res.status(200).json({ status: 'SamiLive API Ready' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}
