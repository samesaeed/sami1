export interface MatchHighlightItem {
  id: string;
  dmId: string;
  btolatEmbedUrl?: string;
  backupDmIds?: string[];
  title: string;
  tournament: string;
  thumbnail: string;
  videoUrl: string;
  embedUrl: string;
  publishedAt: string;
  publishedLabel: string;
  duration?: string;
  league: 'all' | 'premier_league' | 'laliga' | 'serie_a' | 'champions' | 'arabic' | 'shorts';
  shortCategory?: 'skills_goals' | 'funny' | 'action_cars' | 'youtube_reels' | 'bein_btolat';
  score?: string;
  isRecent?: boolean;
  isShort?: boolean;
  source?: 'beinsports' | 'btolat' | 'dailymotion' | 'youtube';
}

export function formatRelativeArabicTime(isoDate: string): string {
  try {
    const publishedMs = new Date(isoDate).getTime();
    if (!Number.isFinite(publishedMs)) return 'حديثاً';
    const diffMs = Math.max(0, Date.now() - publishedMs);
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);

    if (diffHours < 1) return 'منذ دقائق 🔥';
    if (diffHours === 1) return 'منذ ساعة 🔥';
    if (diffHours === 2) return 'منذ ساعتين 🔥';
    if (diffHours <= 10) return `منذ ${diffHours} ساعات 🔥`;
    if (diffHours < 24) return 'اليوم 🔥';
    if (diffDays === 1) return 'أمس';
    if (diffDays === 2) return 'منذ يومين';
    if (diffDays <= 7) return `منذ ${diffDays} أيام`;
    if (diffDays <= 14) return 'الأسبوع الماضي';
    if (diffDays <= 30) return `منذ ${Math.floor(diffDays / 7)} أسابيع`;
    return 'ملخص رسمي HD';
  } catch {
    return 'حديثاً';
  }
}

const VERIFIED_HIGHLIGHTS: MatchHighlightItem[] = [
  {
    id: 'hl_dm_k1qIlwFtWb8hcAM6twS',
    dmId: 'k1qIlwFtWb8hcAM6twS',
    backupDmIds: ['xa69a52', 'x8ofb83'],
    title: 'ريال مدريد يعود بالفوز من أرض برشلونة ويحسم الكلاسيكو | ملخص رسمي beIN SPORTS',
    tournament: 'الدوري الإسباني - لا ليغا',
    thumbnail: 'https://s2.dmcdn.net/v/agicM1fydo1_PP4lb/x720',
    videoUrl: 'https://www.dailymotion.com/video/k1qIlwFtWb8hcAM6twS',
    embedUrl: '',
    publishedAt: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(),
    publishedLabel: 'منذ يومين',
    duration: '09:10',
    league: 'laliga',
    source: 'beinsports',
  },
  {
    id: 'hl_dm_k6YGS7y5mY6Lc2M6cSu',
    dmId: 'k6YGS7y5mY6Lc2M6cSu',
    backupDmIds: ['k14Or6v3Bt6tIcM5cb0', 'x8asysb'],
    title: 'ليفربول يضع حداً لتألق برايتون ويهزمه بثنائية | الدوري الإنجليزي beIN SPORTS',
    tournament: 'الدوري الإنجليزي الممتاز',
    thumbnail: 'https://images.weserv.nl/?url=https%3A%2F%2Fmga4k.net%2Fwp-content%2Fuploads%2F2026%2F08%2Fd984d98ad981d8b1d8a8d988d984.png&w=480&output=webp',
    videoUrl: 'https://www.dailymotion.com/video/k6YGS7y5mY6Lc2M6cSu',
    embedUrl: '',
    publishedAt: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(),
    publishedLabel: 'منذ يومين',
    duration: '08:08',
    league: 'premier_league',
    source: 'beinsports',
  },
  {
    id: 'hl_dm_k14Or6v3Bt6tIcM5cb0',
    dmId: 'k14Or6v3Bt6tIcM5cb0',
    backupDmIds: ['k6YGS7y5mY6Lc2M6cSu', 'xa70h4u'],
    title: 'توتنهام يقتنص فوزاً ثميناً من أرض تشيلسي | ملخص الدوري الإنجليزي beIN SPORTS',
    tournament: 'الدوري الإنجليزي الممتاز',
    thumbnail: 'https://images.weserv.nl/?url=https%3A%2F%2Fmga4k.net%2Fwp-content%2Fuploads%2F2026%2F08%2Fd985d8a7d986d8b4d8b3d8aad8b1-d8b3d98ad8aad98a.png&w=480&output=webp',
    videoUrl: 'https://www.dailymotion.com/video/k14Or6v3Bt6tIcM5cb0',
    embedUrl: '',
    publishedAt: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
    publishedLabel: 'منذ 3 أيام',
    duration: '08:55',
    league: 'premier_league',
    source: 'beinsports',
  },
  {
    id: 'hl_dm_kGjfrqQVFvqcWWM9w06',
    dmId: 'kGjfrqQVFvqcWWM9w06',
    backupDmIds: ['k39x5RZENYWWWXM7T6q', 'xa2y4z6'],
    title: 'الشمال يتألق ويحقق فوزه الأول بالتغلب على ضيفه الهلال | دوري أبطال آسيا للنخبة',
    tournament: 'دوري أبطال آسيا للنخبة',
    thumbnail: 'https://s2.dmcdn.net/v/gQKfU1guHzAY792gZ/x720',
    videoUrl: 'https://www.dailymotion.com/video/kGjfrqQVFvqcWWM9w06',
    embedUrl: '',
    publishedAt: new Date(Date.now() - 12 * 3600 * 1000).toISOString(),
    publishedLabel: 'اليوم 🔥',
    duration: '08:12',
    league: 'arabic',
    source: 'beinsports',
  },
  {
    id: 'hl_dm_k5ow0ufc2i4OLtLZQfo',
    dmId: 'k5ow0ufc2i4OLtLZQfo',
    backupDmIds: ['k2pGP6TDzmz4M2LZQAe', 'x9eo0po'],
    title: 'إيسكو يقود ريال بيتيس لتحقيق الفوز أمام فينورد | دوري أبطال أوروبا beIN SPORTS',
    tournament: 'دوري أبطال أوروبا',
    thumbnail: 'https://images.weserv.nl/?url=https%3A%2F%2Fmga4k.net%2Fwp-content%2Fuploads%2F2026%2F08%2Fd98ad988d981d986d8aad988d8b3.png&w=480&output=webp',
    videoUrl: 'https://www.dailymotion.com/video/k5ow0ufc2i4OLtLZQfo',
    embedUrl: '',
    publishedAt: new Date(Date.now() - 6 * 24 * 3600 * 1000).toISOString(),
    publishedLabel: 'منذ 6 أيام',
    duration: '08:49',
    league: 'champions',
    source: 'beinsports',
  },
  {
    id: 'hl_dm_k2pGP6TDzmz4M2LZQAe',
    dmId: 'k2pGP6TDzmz4M2LZQAe',
    backupDmIds: ['k6q7tOJsPcxQAvLZQEG', 'k5ow0ufc2i4OLtLZQfo'],
    title: 'ريال مدريد يحقق فوزاً كبيراً أمام لايبتسيغ | دوري أبطال أوروبا beIN SPORTS',
    tournament: 'دوري أبطال أوروبا',
    thumbnail: 'https://s2.dmcdn.net/v/agicM1fydo1_PP4lb/x720',
    videoUrl: 'https://www.dailymotion.com/video/k2pGP6TDzmz4M2LZQAe',
    embedUrl: '',
    publishedAt: new Date(Date.now() - 6 * 24 * 3600 * 1000).toISOString(),
    publishedLabel: 'منذ 6 أيام',
    duration: '09:11',
    league: 'champions',
    source: 'beinsports',
  },
];

let cachedHighlights: MatchHighlightItem[] = [];
let cacheExpiresAt = 0;

// Cache resolved HLS/MP4 URLs or verified embed URLs for 8 minutes
const resolvedHlsCache = new Map<
  string,
  {
    hlsUrl?: string;
    embedUrl?: string;
    secondaryEmbedUrl?: string;
    secondaryHlsUrl?: string;
    secondaryHeaders?: Record<string, string>;
    mediaType?: 'hls' | 'mp4' | 'iframe';
    pageTitle?: string;
    headers: Record<string, string>;
    expiresAt: number;
  }
>();

function cleanHighlightTitleForSearch(rawTitle: string): string {
  return String(rawTitle || '')
    .replace(/\|\s*beIN SPORTS.*$/i, '')
    .replace(/\|\s*شورتس.*$/i, '')
    .replace(/-\s*بطولات.*$/i, '')
    .replace(/\(بطولات[^)]*\)/gi, '')
    .replace(/\(beIN[^)]*\)/gi, '')
    .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractCoreMatchKeywords(rawTitle: string): string[] {
  const stopWords = new Set([
    'ملخص',
    'واهداف',
    'وأهداف',
    'اهداف',
    'أهداف',
    'هدف',
    'هدفا',
    'ثنائية',
    'ثلاثية',
    'رباعية',
    'خماسية',
    'مباراة',
    'اليوم',
    'امس',
    'أمس',
    'في',
    'من',
    'على',
    'ضد',
    'امام',
    'أمام',
    'الدوري',
    'كأس',
    'كاس',
    'بطولة',
    'بطولات',
    'دوري',
    'أبطال',
    'ابطال',
    'الجولة',
    'نصف',
    'نهائي',
    'ربع',
    'اياب',
    'إياب',
    'ذهاب',
    'رسمي',
    'كامل',
    'فوز',
    'انتصار',
    'تعادل',
    'خسارة',
    'مرمى',
    'الايطالي',
    'الإيطالي',
    'الاسباني',
    'الإسباني',
    'الانجليزي',
    'الإنجليزي',
    'الالماني',
    'الألماني',
    'الفرنسي',
    'السعودي',
    'المصري',
    'روشن',
    'اوروبا',
    'أوروبا',
    'اسيا',
    'آسيا',
    'افريقيا',
    'أفريقيا',
  ]);
  const clean = cleanHighlightTitleForSearch(rawTitle);
  return clean
    .split(/\s+/)
    .map((w) => w.replace(/^و/, '').trim())
    .filter((w) => w.length >= 3 && !stopWords.has(w) && !/^\d+$/.test(w));
}

const ARABIC_TO_ENGLISH_FOOTBALL_MAP: Array<[RegExp, string]> = [
  // Serie A
  [/إنتر\s*ميلان|انتر\s*ميلان|إنتر|انتر/gi, 'Inter'],
  [/إي\s*سي\s*ميلان|ميلان/gi, 'Milan'],
  [/يوفنتوس|يوفي/gi, 'Juventus'],
  [/نابولي/gi, 'Napoli'],
  [/روما/gi, 'Roma'],
  [/لاتسيو/gi, 'Lazio'],
  [/أتالانتا|اتالانتا/gi, 'Atalanta'],
  [/فيورنتينا/gi, 'Fiorentina'],
  [/بولونيا/gi, 'Bologna'],
  [/أودينيزي|اودينيزي/gi, 'Udinese'],
  [/مونزا/gi, 'Monza'],
  [/تورينو/gi, 'Torino'],
  // La Liga
  [/ريال\s*مدريد|الملكي/gi, 'Real Madrid'],
  [/برشلونة|البارسا/gi, 'Barcelona'],
  [/أتلتيكو\s*مدريد|اتلتيكو\s*مدريد|أتلتيكو|اتلتيكو/gi, 'Atletico Madrid'],
  [/ديبورتيفو\s*ألافيس|ألافيس|الافيس/gi, 'Alaves'],
  [/إشبيلية|اشبيلية/gi, 'Sevilla'],
  [/ريال\s*بيتيس|بيتيس/gi, 'Real Betis'],
  [/ريال\s*سوسيداد|سوسيداد/gi, 'Real Sociedad'],
  [/أتلتيك\s*بيلباو|بيلباو|بلباو/gi, 'Athletic Bilbao'],
  [/فالنسيا/gi, 'Valencia'],
  [/فياريال/gi, 'Villarreal'],
  [/جيرونا/gi, 'Girona'],
  [/سيلتا\s*فيغو|سيلتا/gi, 'Celta Vigo'],
  [/أوساسونا|اوساسونا/gi, 'Osasuna'],
  [/مايوركا/gi, 'Mallorca'],
  // Premier League
  [/مانشستر\s*سيتي|السيتي/gi, 'Manchester City'],
  [/مانشستر\s*يونايتد|اليونايتد/gi, 'Manchester United'],
  [/ليفربول/gi, 'Liverpool'],
  [/أرسنال|ارسنال|آرسنال/gi, 'Arsenal'],
  [/تشيلسي|تشلسي/gi, 'Chelsea'],
  [/توتنهام/gi, 'Tottenham'],
  [/نيوكاسل/gi, 'Newcastle'],
  [/أستون\s*فيلا|استون\s*فيلا/gi, 'Aston Villa'],
  [/برايتون/gi, 'Brighton'],
  [/وست\s*هام/gi, 'West Ham'],
  [/إيفرتون|ايفرتون/gi, 'Everton'],
  [/فولهام/gi, 'Fulham'],
  [/بورنموث/gi, 'Bournemouth'],
  [/برينتفورد/gi, 'Brentford'],
  [/كريستال\s*بالاس/gi, 'Crystal Palace'],
  [/وولفرهامبتون|وولفز/gi, 'Wolves'],
  [/نوتنغهام|نوتنجهام/gi, 'Nottingham Forest'],
  [/ليستر/gi, 'Leicester'],
  // Bundesliga & Ligue 1 & Europe
  [/بايرن\s*ميونخ|بايرن\s*ميونيخ|بايرن/gi, 'Bayern'],
  [/بوروسيا\s*دورتموند|دورتموند/gi, 'Dortmund'],
  [/باير\s*ليفركوزن|ليفركوزن/gi, 'Leverkusen'],
  [/لايبزيغ|لايبتسيغ/gi, 'Leipzig'],
  [/شتوتغارت|شتوتجارت/gi, 'Stuttgart'],
  [/أينتراخت\s*فرانكفورت|فرانكفورت/gi, 'Frankfurt'],
  [/باريس\s*سان\s*جيرمان|باريس/gi, 'PSG'],
  [/مارسيليا/gi, 'Marseille'],
  [/موناكو/gi, 'Monaco'],
  [/ليون/gi, 'Lyon'],
  [/ليل/gi, 'Lille'],
  [/بنفيكا/gi, 'Benfica'],
  [/بورتو/gi, 'Porto'],
  [/سبورتينغ|سبورتنج/gi, 'Sporting'],
  [/أياكس|اياكس/gi, 'Ajax'],
  [/أيندهوفن|ايندهوفن/gi, 'PSV'],
  [/فينورد/gi, 'Feyenoord'],
  [/كلوب\s*بروج/gi, 'Club Brugge'],
  [/غلطة\s*سراي|جالاتا\s*سراي/gi, 'Galatasaray'],
  [/فنربخشة/gi, 'Fenerbahce'],
  // Saudi Roshn League, Egyptian League & Arab Clubs
  [/الهلال/gi, 'Al Hilal'],
  [/النصر/gi, 'Al Nassr'],
  [/الاتحاد/gi, 'Al Ittihad'],
  [/الأهلي|الاهلي/gi, 'Al Ahli'],
  [/الشباب/gi, 'Al Shabab'],
  [/الاتفاق/gi, 'Al Ettifaq'],
  [/الفتح/gi, 'Al Fateh'],
  [/التعاون/gi, 'Al Taawoun'],
  [/القادسية/gi, 'Al Qadsiah'],
  [/الرائد/gi, 'Al Raed'],
  [/ضمك/gi, 'Damac'],
  [/الفيحاء/gi, 'Al Fayha'],
  [/الوحدة/gi, 'Al Wehda'],
  [/الخليج/gi, 'Al Khaleej'],
  [/الأخدود|الاخدود/gi, 'Al Okhdood'],
  [/الرياض/gi, 'Al Riyadh'],
  [/العروبة/gi, 'Al Orobah'],
  [/الخلود/gi, 'Al Kholood'],
  [/الزمالك/gi, 'Zamalek'],
  [/بيراميدز/gi, 'Pyramids'],
  [/المصري/gi, 'Al Masry'],
  [/سموحة/gi, 'Smouha'],
  [/سيراميكا/gi, 'Ceramica'],
  [/زد/gi, 'ZED'],
  [/الترجي/gi, 'Esperance'],
  [/الوداد/gi, 'Wydad'],
  [/الرجاء/gi, 'Raja'],
  [/نهضة\s*بركان|بركان/gi, 'Berkane'],
  [/العين/gi, 'Al Ain'],
  [/السد/gi, 'Al Sadd'],
  [/الريان/gi, 'Al Rayyan'],
  [/الغرافة/gi, 'Al Gharafa'],
  [/الشمال/gi, 'Al Shamal'],
  // Key Players
  [/روبين\s*نفيز|روبن\s*نيفيز|روبين\s*نيفيز|نفيز|نيفيز/gi, 'Ruben Neves Al Hilal'],
  [/كريستيانو\s*رونالدو|رونالدو/gi, 'Cristiano Ronaldo Al Nassr'],
  [/محمد\s*صلاح|صلاح/gi, 'Mohamed Salah Liverpool'],
  [/عمر\s*مرموش|مرموش/gi, 'Omar Marmoush'],
  [/كريم\s*بنزيما|بنزيما/gi, 'Benzema Al Ittihad'],
  [/ميتروفيتش/gi, 'Mitrovic Al Hilal'],
  [/سالم\s*الدوسري/gi, 'Salem Al Dawsari Al Hilal'],
  [/رياض\s*محرز|محرز/gi, 'Riyad Mahrez Al Ahli'],
  [/كيليان\s*مبابي|مبابي/gi, 'Mbappe Real Madrid'],
  [/فينيسيوس/gi, 'Vinicius Real Madrid'],
  [/بيلينغهام|بيلينجهام/gi, 'Bellingham Real Madrid'],
  [/لامين\s*يامال|يامال/gi, 'Lamine Yamal Barcelona'],
  [/ليفاندوفسكي/gi, 'Lewandowski Barcelona'],
  [/رافينيا/gi, 'Raphinha Barcelona'],
  [/هالاند/gi, 'Haaland Manchester City'],
  [/هاري\s*كين/gi, 'Harry Kane Bayern'],
  [/لاوتارو/gi, 'Lautaro Inter'],
  [/رافائيل\s*لياو|لياو/gi, 'Rafael Leao Milan'],
];

function extractEnglishMatchKeywords(rawTitle: string): string[] {
  const found: string[] = [];
  let working = String(rawTitle || '');
  for (const [regex, eng] of ARABIC_TO_ENGLISH_FOOTBALL_MAP) {
    if (regex.test(working)) {
      if (!found.includes(eng)) found.push(eng);
      working = working.replace(regex, ' ');
    }
  }
  return found;
}

export async function findMatchingDailymotionIdsForTitle(
  title: string,
  excludeDmId?: string
): Promise<string[]> {
  const cleanQuery = cleanHighlightTitleForSearch(title);
  if (!cleanQuery || cleanQuery.length < 4) return [];

  const keywords = extractCoreMatchKeywords(cleanQuery);
  const englishEntities = extractEnglishMatchKeywords(title);
  const scoreMatch = String(title || '').match(/\(\s*(\d+)\s*[-–]\s*(\d+)\s*\)/);
  const scoreStr = scoreMatch ? `${scoreMatch[1]}-${scoreMatch[2]}` : '';

  const matchedIds: string[] = [];
  const seen = new Set<string>(excludeDmId ? [excludeDmId] : []);

  // 1. Check cached beIN SPORTS highlights if at least 2 team/player keywords match
  if (keywords.length >= 2) {
    for (const item of cachedHighlights) {
      if (item.source === 'beinsports' && item.dmId && !seen.has(item.dmId)) {
        const hitCount = keywords.filter((kw) => item.title.includes(kw)).length;
        if (hitCount >= 2) {
          seen.add(item.dmId);
          matchedIds.push(item.dmId);
        }
      }
    }
  }

  // 2. Build targeted Dailymotion search queries (English recent/relevance + Arabic relevance)
  const queriesToRun: Array<{ q: string; sort: 'recent' | 'relevance' }> = [];
  if (englishEntities.length >= 2) {
    const pairStr = englishEntities.slice(0, 2).join(' ');
    queriesToRun.push({ q: pairStr, sort: 'recent' });
    queriesToRun.push({ q: `${pairStr} highlights`, sort: 'relevance' });
  } else if (englishEntities.length === 1) {
    queriesToRun.push({ q: `${englishEntities[0]} goal highlights`, sort: 'relevance' });
  }
  const arabicQ = keywords.length >= 2 ? `ملخص مباراة ${keywords.slice(0, 4).join(' ')}` : cleanQuery;
  queriesToRun.push({ q: arabicQ, sort: 'relevance' });

  const englishTokens = englishEntities
    .flatMap((e) => e.toLowerCase().split(/\s+/))
    .filter((w) => w.length >= 3 && w !== 'club');

  const nonFootballNoise = /سورة|قرآن|تفسير|الحمل|الرحم|افرازات|oraci[oó]n|sermon|imam|طبخ|وصفة/i;

  try {
    const searchResponses = await Promise.all(
      queriesToRun.map(async ({ q, sort }) => {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 3800);
          const url = `https://api.dailymotion.com/videos?search=${encodeURIComponent(q)}&sort=${sort}&shorter_than=25&limit=8&fields=id,title,duration,created_time`;
          const res = await fetch(url, { signal: controller.signal });
          clearTimeout(timer);
          if (!res.ok) return [];
          const data = await res.json();
          return Array.isArray(data?.list) ? data.list : [];
        } catch {
          return [];
        }
      })
    );

    const scoredCandidates: Array<{ id: string; score: number }> = [];
    for (const list of searchResponses) {
      for (const v of list) {
        const id = String(v?.id || '').trim();
        const vTitle = String(v?.title || '');
        const vTitleLower = vTitle.toLowerCase();
        const dur = Number(v?.duration || 0);
        if (!id || seen.has(id) || dur < 15 || nonFootballNoise.test(vTitle)) continue;

        const arHits = keywords.filter((kw) => vTitle.includes(kw)).length;
        const enHits = englishTokens.filter((tk) => vTitleLower.includes(tk)).length;
        if (arHits < 1 && enHits < 1) continue;

        let rank = arHits * 12 + enHits * 18;
        if (scoreStr && vTitle.includes(scoreStr)) rank += 35;
        if (/highlight|ملخص|أهداف|اهداف|goal|gol|ziele/i.test(vTitle)) rank += 15;
        const createdSec = Number(v?.created_time || 0);
        if (createdSec > 1780000000) rank += 45; // Strongly prioritize recent 2026 match videos
        else if (createdSec > 1735689600) rank += 20;

        seen.add(id);
        scoredCandidates.push({ id, score: rank });
      }
    }

    scoredCandidates.sort((a, b) => b.score - a.score);
    for (const cand of scoredCandidates.slice(0, 4)) {
      matchedIds.push(cand.id);
    }
  } catch {}

  return matchedIds;
}

function categorizeLeague(title: string, blockName: string = ''): MatchHighlightItem['league'] {
  const t = `${title} ${blockName}`.toLowerCase();
  if (
    t.includes('إنجلترا') ||
    t.includes('الإنجليزي') ||
    t.includes('الانجليزي') ||
    t.includes('كاراباو') ||
    t.includes('كاس الرابطة الانجليزية') ||
    t.includes('سيتي') ||
    t.includes('ليفربول') ||
    t.includes('تشيلسي') ||
    t.includes('تشلسي') ||
    t.includes('أرسنال') ||
    t.includes('ارسنال') ||
    t.includes('آرسنال') ||
    t.includes('يونايتد') ||
    t.includes('توتنهام') ||
    t.includes('نيوكاسل') ||
    t.includes('أستون فيلا') ||
    t.includes('استون فيلا') ||
    t.includes('برايتون') ||
    t.includes('إيفرتون') ||
    t.includes('ايفرتون')
  ) {
    return 'premier_league';
  }
  if (
    t.includes('إسبانيا') ||
    t.includes('الإسباني') ||
    t.includes('الاسباني') ||
    t.includes('برشلونة') ||
    t.includes('مدريد') ||
    t.includes('أتلتيكو') ||
    t.includes('اتلتيكو') ||
    t.includes('أتليتيك') ||
    t.includes('فالنسيا') ||
    t.includes('بيلباو') ||
    t.includes('بيتيس') ||
    t.includes('كأس الملك') ||
    t.includes('ألافيس') ||
    t.includes('اشبيلية') ||
    t.includes('إشبيلية') ||
    t.includes('سوسيداد') ||
    t.includes('جيرونا') ||
    t.includes('كلاسيكو') ||
    t.includes('الكلاسيكو')
  ) {
    return 'laliga';
  }
  if (
    t.includes('إيطاليا') ||
    t.includes('الإيطالي') ||
    t.includes('الايطالي') ||
    t.includes('ميلان') ||
    t.includes('يوفنتوس') ||
    t.includes('إنتر') ||
    t.includes('انتر') ||
    t.includes('نابولي') ||
    t.includes('روما') ||
    t.includes('لاتسيو') ||
    t.includes('أتالانتا') ||
    t.includes('اتالانتا') ||
    t.includes('أودينيزي') ||
    t.includes('مونزا')
  ) {
    return 'serie_a';
  }
  if (
    t.includes('أبطال أوروبا') ||
    t.includes('ابطال اوروبا') ||
    t.includes('الدوري الأوروبي') ||
    t.includes('المؤتمر الأوروبي') ||
    t.includes('الدوري الفرنسي') ||
    t.includes('دوري الأمم الأوروبية') ||
    t.includes('تصفيات كأس العالم - أوروبا') ||
    t.includes('champions') ||
    t.includes('بايرن') ||
    t.includes('باريس') ||
    t.includes('ليون') ||
    t.includes('موناكو') ||
    t.includes('دورتموند') ||
    t.includes('ليفركوزن') ||
    t.includes('أوروبا') ||
    t.includes('اوروبا')
  ) {
    return 'champions';
  }
  if (
    t.includes('آسيا') ||
    t.includes('اسيا') ||
    t.includes('أفريقيا') ||
    t.includes('افريقيا') ||
    t.includes('إفريقيا') ||
    t.includes('الهلال') ||
    t.includes('النصر') ||
    t.includes('الأهلي') ||
    t.includes('الاهلي') ||
    t.includes('الاتحاد') ||
    t.includes('الزمالك') ||
    t.includes('بيراميدز') ||
    t.includes('الشباب') ||
    t.includes('القادسية') ||
    t.includes('الاتفاق') ||
    t.includes('السعودي') ||
    t.includes('روشن') ||
    t.includes('المصري') ||
    t.includes('المغرب') ||
    t.includes('الرجاء') ||
    t.includes('الوداد') ||
    t.includes('الترجي') ||
    t.includes('العين') ||
    t.includes('السد') ||
    t.includes('الشمال') ||
    t.includes('الغرافة') ||
    t.includes('بركان') ||
    t.includes('العراق') ||
    t.includes('الأردن') ||
    t.includes('قطر') ||
    t.includes('مصر') ||
    t.includes('تونس') ||
    t.includes('الجزائر')
  ) {
    return 'arabic';
  }
  return 'all';
}

function detectTournament(title: string, blockName: string = ''): string {
  const combined = `${blockName} ${title}`;
  if (combined.includes('أبطال آسيا') || combined.includes('ابطال اسيا')) return 'دوري أبطال آسيا للنخبة';
  if (combined.includes('أبطال أفريقيا') || combined.includes('أبطال إفريقيا') || combined.includes('ابطال افريقيا')) return 'دوري أبطال أفريقيا';
  if (combined.includes('أبطال أوروبا') || combined.includes('ابطال اوروبا')) return 'دوري أبطال أوروبا';
  if (combined.includes('الدوري الأوروبي')) return 'الدوري الأوروبي (Europa League)';
  if (combined.includes('المؤتمر الأوروبي')) return 'دوري المؤتمر الأوروبي';
  if (combined.includes('دوري الأمم الأوروبية')) return 'دوري الأمم الأوروبية';
  if (combined.includes('تصفيات آسيا')) return 'تصفيات آسيا لكأس العالم';
  if (combined.includes('تصفيات أفريقيا') || combined.includes('تصفيات إفريقيا')) return 'تصفيات أفريقيا لكأس العالم';
  if (combined.includes('تصفيات كأس العالم - أوروبا')) return 'تصفيات أوروبا لكأس العالم';
  if (combined.includes('كونميبول') || combined.includes('أمريكا الجنوبية')) return 'تصفيات أمريكا الجنوبية';
  if (combined.includes('كأس العالم')) return 'كأس العالم FIFA 2026™';
  if (combined.includes('NBA')) return 'دوري السلة الأمريكي NBA';
  if (combined.includes('التنس')) return 'بطولات التنس العالمية';
  if (combined.includes('الرابطة الانجليزية') || combined.includes('الكاراباو') || combined.includes('كاراباو')) return 'كأس الرابطة الإنجليزية';
  if (combined.includes('الدوري الإنجليزي') || combined.includes('الدوري الانجليزي') || combined.includes('ليفربول') || combined.includes('مانشستر') || combined.includes('ارسنال') || combined.includes('أرسنال') || combined.includes('تشيلسي') || combined.includes('تشلسي')) return 'الدوري الإنجليزي الممتاز';
  if (combined.includes('الدوري الإسباني') || combined.includes('الدوري الاسباني') || combined.includes('مدريد') || combined.includes('برشلونة') || combined.includes('كلاسيكو')) return 'الدوري الإسباني (LaLiga)';
  if (combined.includes('الدوري الإيطالي') || combined.includes('الدوري الايطالي') || combined.includes('ميلان') || combined.includes('يوفنتوس') || combined.includes('نابولي')) return 'الدوري الإيطالي (Serie A)';
  if (combined.includes('الدوري الفرنسي') || combined.includes('باريس')) return 'الدوري الفرنسي (Ligue 1)';
  if (combined.includes('الهلال') || combined.includes('النصر') || combined.includes('الاتحاد') || combined.includes('القادسية') || combined.includes('الشباب') || combined.includes('روشن')) return 'دوري روشن والبطولات الآسيوية';
  if (combined.includes('الأهلي') || combined.includes('الاهلي') || combined.includes('الزمالك') || combined.includes('بيراميدز')) return 'البطولات العربية والأفريقية';
  return blockName && blockName !== 'Video Carousel - Automatic' ? blockName : 'بطولات كرة القدم العالمية';
}

function formatDurationSec(seconds: number): string {
  const s = Math.max(30, Number(seconds) || 480);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export async function extractDailymotionHlsUrl(dmId: string): Promise<string | null> {
  const cleanId = dmId.replace(/^hl_dm_/i, '').trim();
  if (!cleanId) return null;

  const now = Date.now();
  const cached = resolvedHlsCache.get(cleanId);
  if (cached && cached.expiresAt > now && cached.hlsUrl) {
    return cached.hlsUrl;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const embedder = cleanId.startsWith('k')
      ? 'https://www.beinsports.com'
      : `https://www.dailymotion.com/video/${cleanId}`;
    const metaUrl = `https://www.dailymotion.com/player/metadata/video/${encodeURIComponent(cleanId)}?embedder=${encodeURIComponent(embedder)}`;
    const res = await fetch(metaUrl, {
      headers: {
        Referer: 'https://www.beinsports.com/',
        Origin: 'https://www.beinsports.com',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) return null;
    const meta = await res.json();
    if (meta.error) return null;

    const autoList = meta?.qualities?.auto;
    const hlsUrl = Array.isArray(autoList) && autoList[0]?.url ? String(autoList[0].url) : null;
    if (hlsUrl && hlsUrl.startsWith('http')) {
      resolvedHlsCache.set(cleanId, {
        hlsUrl,
        mediaType: 'hls',
        headers: {
          Referer: 'https://www.dailymotion.com/',
          Origin: 'https://www.dailymotion.com',
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        },
        expiresAt: now + 8 * 60 * 1000,
      });
      return hlsUrl;
    }
  } catch {}

  return null;
}

export async function extractBtolatMedia(
  btolatVideoIdOrEmbed: string,
  titleHint: string = ''
): Promise<{
  hlsUrl?: string;
  embedUrl?: string;
  secondaryEmbedUrl?: string;
  secondaryHlsUrl?: string;
  secondaryHeaders?: Record<string, string>;
  mediaType?: 'hls' | 'mp4' | 'iframe';
  pageTitle?: string;
  headers: Record<string, string>;
} | null> {
  const cleanKey = btolatVideoIdOrEmbed.replace(/^hl_bt_/i, '').trim();
  if (!cleanKey) return null;

  const now = Date.now();
  const cached = resolvedHlsCache.get(`bt_${cleanKey}`);
  if (cached && cached.expiresAt > now) {
    return {
      hlsUrl: cached.hlsUrl,
      embedUrl: cached.embedUrl,
      secondaryEmbedUrl: cached.secondaryEmbedUrl,
      secondaryHlsUrl: cached.secondaryHlsUrl,
      secondaryHeaders: cached.secondaryHeaders,
      mediaType: cached.mediaType,
      pageTitle: cached.pageTitle,
      headers: cached.headers,
    };
  }

  try {
    let embedUrl = cleanKey.startsWith('http') ? cleanKey : '';
    let pageHtml = '';
    let pageTitle = titleHint;

    if (!embedUrl) {
      const pageRes = await fetch(`https://www.btolat.com/video/${encodeURIComponent(cleanKey)}`, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        },
      });
      if (pageRes.ok) {
        pageHtml = await pageRes.text();
        const ogTitleMatch =
          pageHtml.match(/<meta[^>]+property="og:title"[^>]+content="([^"]+)"/i) ||
          pageHtml.match(/<title>([^<]+)<\/title>/i);
        if (ogTitleMatch?.[1]) {
          pageTitle = ogTitleMatch[1].replace(/\s*-\s*بطولات.*$/i, '').trim() || pageTitle;
        }

        // 1. Check JSON-LD embedURL
        const embedMatch = pageHtml.match(/"embedURL"\s*:\s*"([^"]+)"/i);
        if (embedMatch?.[1] && embedMatch[1].trim()) {
          embedUrl = embedMatch[1].trim();
        }

        // 2. If JSON-LD embedURL is empty, check <iframe data-src="..."> or <iframe src="..."> inside the video page
        if (!embedUrl) {
          const iframeCandidates = [
            ...pageHtml.matchAll(/<iframe[^>]+(?:data-src|src)=["']([^"']+)["'][^>]*>/gi),
          ].map((m) => m[1].trim());
          for (const cand of iframeCandidates) {
            if (
              !cand ||
              cand.includes('googletagmanager.com') ||
              cand.includes('doubleclick.net') ||
              cand.includes('googlesyndication')
            ) {
              continue;
            }
            embedUrl = cand.startsWith('//') ? `https:${cand}` : cand;
            break;
          }
        }
      }
    }

    // Case 1: Twitter / X Embed inside Btolat (e.g. Serie A, Bundesliga, Roshn League tweets)
    const tweetIdMatch =
      embedUrl.match(/Tweet\.html\?[^"']*id=(\d+)/i) ||
      embedUrl.match(/(?:twitter\.com|x\.com)\/[^/]+\/status\/(\d+)/i) ||
      pageHtml.match(/Tweet\.html\?[^"']*id=(\d+)/i) ||
      pageHtml.match(/(?:twitter\.com|x\.com)\/[^/]+\/status\/(\d+)/i);

    if (tweetIdMatch?.[1]) {
      const tweetId = tweetIdMatch[1];
      const twitterCleanEmbed = `https://platform.twitter.com/embed/Tweet.html?id=${tweetId}&theme=dark&lang=ar&dnt=true`;

      try {
        const synRes = await fetch(
          `https://cdn.syndication.twimg.com/tweet-result?id=${encodeURIComponent(tweetId)}&lang=ar&token=a`,
          {
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
              Referer: 'https://platform.twitter.com/',
            },
          }
        );

        if (synRes.ok) {
          const synJson = await synRes.json();
          const availabilityStatus = synJson?.mediaDetails?.[0]?.ext_media_availability?.status;
          const isGeoblocked =
            availabilityStatus === 'Unavailable' ||
            synJson?.mediaDetails?.[0]?.ext_media_availability?.reason === 'Geoblocked';

          const variants: Array<{ content_type?: string; type?: string; url?: string; bitrate?: number }> =
            synJson?.mediaDetails?.[0]?.video_info?.variants ||
            synJson?.video?.variants ||
            [];

          const mp4Variants = variants
            .filter((v) => (v.content_type === 'video/mp4' || v.type === 'video/mp4') && v.url)
            .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
          const hlsVariant = variants.find(
            (v) =>
              (v.content_type === 'application/x-mpegURL' || v.type === 'application/x-mpegURL') &&
              v.url
          );

          // If not geoblocked, return direct MP4/HLS from Twitter CDN immediately
          if (!isGeoblocked && (mp4Variants.length > 0 || hlsVariant?.url)) {
            const directUrl = String(mp4Variants[0]?.url || hlsVariant?.url);
            const isMp4 = Boolean(mp4Variants[0]?.url);
            const twHeaders = {
              Referer: 'https://platform.twitter.com/',
              Origin: 'https://platform.twitter.com',
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            };
            resolvedHlsCache.set(`bt_${cleanKey}`, {
              hlsUrl: directUrl,
              secondaryEmbedUrl: twitterCleanEmbed,
              mediaType: isMp4 ? 'mp4' : 'hls',
              pageTitle,
              headers: twHeaders,
              expiresAt: now + 10 * 60 * 1000,
            });
            return {
              hlsUrl: directUrl,
              secondaryEmbedUrl: twitterCleanEmbed,
              mediaType: isMp4 ? 'mp4' : 'hls',
              pageTitle,
              headers: twHeaders,
            };
          }
        }
      } catch {}

      // If the tweet video is geoblocked on the server (e.g., ADSportsTV / beIN MENA tweet),
      // find the exact same match on Dailymotion by its match title and extract direct .m3u8 HLS streams!
      const dmMatchIds = await findMatchingDailymotionIdsForTitle(pageTitle);
      const resolvedDmStreams: string[] = [];
      for (const dmId of dmMatchIds) {
        const hls = await extractDailymotionHlsUrl(dmId);
        if (hls && !resolvedDmStreams.includes(hls)) {
          resolvedDmStreams.push(hls);
          if (resolvedDmStreams.length >= 2) break;
        }
      }

      const dmHeaders = {
        Referer: 'https://www.dailymotion.com/',
        Origin: 'https://www.dailymotion.com',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      };

      if (resolvedDmStreams.length > 0) {
        resolvedHlsCache.set(`bt_${cleanKey}`, {
          hlsUrl: resolvedDmStreams[0],
          secondaryHlsUrl: resolvedDmStreams[1],
          secondaryHeaders: resolvedDmStreams[1] ? dmHeaders : undefined,
          mediaType: 'hls',
          pageTitle,
          headers: dmHeaders,
          expiresAt: now + 10 * 60 * 1000,
        });
        return {
          hlsUrl: resolvedDmStreams[0],
          secondaryHlsUrl: resolvedDmStreams[1],
          secondaryHeaders: resolvedDmStreams[1] ? dmHeaders : undefined,
          mediaType: 'hls',
          pageTitle,
          headers: dmHeaders,
        };
      }

      return null;
    }

    if (
      !embedUrl ||
      embedUrl.includes('youtube.com/embed/') ||
      embedUrl.includes('youtube-nocookie.com/embed/') ||
      embedUrl.includes('youtu.be/')
    ) {
      // Resolve direct native HLS streams for this match title (no YouTube iframe player)
      if (pageTitle) {
        const dmMatchIds = await findMatchingDailymotionIdsForTitle(pageTitle);
        const resolvedDmStreams: string[] = [];
        for (const dmId of dmMatchIds) {
          const hls = await extractDailymotionHlsUrl(dmId);
          if (hls && !resolvedDmStreams.includes(hls)) {
            resolvedDmStreams.push(hls);
            if (resolvedDmStreams.length >= 2) break;
          }
        }
        if (resolvedDmStreams.length > 0) {
          const dmHeaders = {
            Referer: 'https://www.dailymotion.com/',
            Origin: 'https://www.dailymotion.com',
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          };
          resolvedHlsCache.set(`bt_${cleanKey}`, {
            hlsUrl: resolvedDmStreams[0],
            secondaryHlsUrl: resolvedDmStreams[1],
            secondaryHeaders: resolvedDmStreams[1] ? dmHeaders : undefined,
            mediaType: 'hls',
            pageTitle,
            headers: dmHeaders,
            expiresAt: now + 10 * 60 * 1000,
          });
          return {
            hlsUrl: resolvedDmStreams[0],
            secondaryHlsUrl: resolvedDmStreams[1],
            secondaryHeaders: resolvedDmStreams[1] ? dmHeaders : undefined,
            mediaType: 'hls',
            pageTitle,
            headers: dmHeaders,
          };
        }
      }
      return null;
    }

    // Case 3: Dailymotion Embed inside Btolat
    const dmEmbedMatch =
      embedUrl.match(/dailymotion\.com\/embed\/video\/([a-zA-Z0-9]+)/i) ||
      embedUrl.match(/dailymotion\.com\/player\.html\?[^"']*video=([a-zA-Z0-9]+)/i);
    if (dmEmbedMatch?.[1]) {
      const dmHls = await extractDailymotionHlsUrl(dmEmbedMatch[1]);
      if (dmHls) {
        const dmHeaders = {
          Referer: 'https://www.dailymotion.com/',
          Origin: 'https://www.dailymotion.com',
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        };
        resolvedHlsCache.set(`bt_${cleanKey}`, {
          hlsUrl: dmHls,
          mediaType: 'hls',
          pageTitle,
          headers: dmHeaders,
          expiresAt: now + 8 * 60 * 1000,
        });
        return { hlsUrl: dmHls, mediaType: 'hls', pageTitle, headers: dmHeaders };
      }
    }

    // Case 4: VortexVisionWorks / Stad90 / Streamable page containing direct HLS .m3u8 or .mp4
    const embedRes = await fetch(embedUrl, {
      headers: {
        Referer: 'https://www.btolat.com/',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      },
    });
    if (embedRes.ok) {
      const embedHtml = await embedRes.text();

      // Extract src:{hls:'//rty1.stad90.com/.../0.m3u8?token=...'} or any .m3u8 URL
      const hlsMatch =
        embedHtml.match(/src\s*:\s*\{\s*hls\s*:\s*['"]([^'"]+\.m3u8[^'"]*)['"]/i) ||
        embedHtml.match(/['"]((?:https?:)?\/\/[^'"]+\.m3u8[^'"]*)['"]/i);
      if (hlsMatch?.[1]) {
        const rawHls = hlsMatch[1].startsWith('//') ? `https:${hlsMatch[1]}` : hlsMatch[1];
        const embedOrigin = new URL(embedUrl).origin;
        const headers = {
          Referer: `${embedOrigin}/`,
          Origin: embedOrigin,
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        };
        resolvedHlsCache.set(`bt_${cleanKey}`, {
          hlsUrl: rawHls,
          mediaType: 'hls',
          pageTitle,
          headers,
          expiresAt: now + 8 * 60 * 1000,
        });
        return { hlsUrl: rawHls, mediaType: 'hls', pageTitle, headers };
      }

      const mp4Match = embedHtml.match(/['"]((?:https?:)?\/\/[^'"]+\.mp4[^'"]*)['"]/i);
      if (mp4Match?.[1]) {
        const rawMp4 = mp4Match[1].startsWith('//') ? `https:${mp4Match[1]}` : mp4Match[1];
        const embedOrigin = new URL(embedUrl).origin;
        const headers = {
          Referer: `${embedOrigin}/`,
          Origin: embedOrigin,
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        };
        resolvedHlsCache.set(`bt_${cleanKey}`, {
          hlsUrl: rawMp4,
          mediaType: 'mp4',
          pageTitle,
          headers,
          expiresAt: now + 8 * 60 * 1000,
        });
        return { hlsUrl: rawMp4, mediaType: 'mp4', pageTitle, headers };
      }
    }
  } catch {}

  return null;
}

/**
 * 1. Fetch ALL official Arabic videos & match highlights across ALL blocks in beIN SPORTS MENA Video Hub
 * (https://www.beinsports.com/ar-mena/فيديو) — all 40 items per block!
 */
async function fetchBeinSportsOfficialHighlights(): Promise<MatchHighlightItem[]> {
  const results: MatchHighlightItem[] = [];
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    const url = 'https://www.beinsports.com/ar-mena/%D9%81%D9%8A%D8%AF%D9%8A%D9%88';
    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return results;

    const html = await res.text();
    const nextDataMatch = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    if (!nextDataMatch?.[1]) return results;

    const nextData = JSON.parse(nextDataMatch[1]);
    const queries = nextData?.props?.pageProps?.initialState?.api?.queries || {};
    const layoutKey = Object.keys(queries).find((k) => k.startsWith('getLayout('));
    if (!layoutKey) return results;

    const mainBlocks = queries[layoutKey]?.data?.items?.[0]?.page_template?.main_blocks || [];
    const seenKeys = new Set<string>();

    // Pull EVERY block and ALL 40 items per block without leaving anything behind
    const shortsPlaylistIds = new Set<string>(['xa4nse']);
    for (const block of mainBlocks) {
      if (block?._type === 'block___shorts_rail_block' && block?.playlist_id) {
        shortsPlaylistIds.add(String(block.playlist_id).trim());
      }
      const blockTitle = String(block?.title || '').trim();
      if (!Array.isArray(block?.items) || block.items.length === 0) continue;

      for (const item of block.items) {
        try {
          const title = String(item?.title || '').trim();
          const pubDate = String(item?.publication_date || item?._last_modified || new Date().toISOString());
          const vmRaw = item?.video_manager?.video_manager__video_manager;
          if (!title || !vmRaw) continue;

          const vmArr = JSON.parse(vmRaw);
          const vm = Array.isArray(vmArr) ? vmArr[0] : null;
          if (!vm || !vm.url) continue;

          const dmMatch = String(vm.url).match(/\/video\/([a-zA-Z0-9]+)/);
          const dmId = dmMatch?.[1] ? dmMatch[1].trim() : '';
          const durSec = Number(vm.duration || 0);

          if (!dmId || seenKeys.has(dmId) || durSec < 5) continue;
          seenKeys.add(dmId);

          // Pick high-res thumbnail from resizedThumbnails or hero_image_manager
          let thumb =
            vm.resizedThumbnails?.[0]?.url720 ||
            vm.resizedThumbnails?.[0]?.url480 ||
            vm.thumbnail ||
            '';
          if (!thumb && item?.hero_image_manager?.hero_image_manager__element) {
            try {
              const heroArr = JSON.parse(item.hero_image_manager.hero_image_manager__element);
              if (heroArr?.[0]?.externalLink) thumb = heroArr[0].externalLink;
            } catch {}
          }

          const league = categorizeLeague(title, blockTitle);
          const tournament = detectTournament(title, blockTitle);

          results.push({
            id: `hl_dm_${dmId}`,
            dmId,
            backupDmIds: [],
            title: `${title} | beIN SPORTS`,
            tournament,
            thumbnail: thumb || 'https://s2.dmcdn.net/v/agicM1fydo1_PP4lb/x720',
            videoUrl: `https://www.dailymotion.com/video/${dmId}`,
            embedUrl: '',
            publishedAt: pubDate,
            publishedLabel: formatRelativeArabicTime(pubDate),
            duration: formatDurationSec(durSec),
            league,
            isRecent: true,
            isShort: false,
            source: 'beinsports',
          });
        } catch {}
      }
    }

    // Also pull ALL official beIN SPORTS Vertical 9:16 Shorts from Dailymotion playlist(s) (e.g., xa4nse)
    for (const plId of shortsPlaylistIds) {
      try {
        const plRes = await fetch(
          `https://api.dailymotion.com/playlist/${encodeURIComponent(plId)}/videos?fields=id,title,thumbnail_720_url,duration,created_time,aspect_ratio&limit=50`
        );
        if (plRes.ok) {
          const plJson = await plRes.json();
          const list = Array.isArray(plJson?.list) ? plJson.list : [];
          for (const v of list) {
            const dmId = String(v?.id || '').trim();
            const rawTitle = String(v?.title || '')
              .replace(/[\u202a-\u202e\u200e\u200f]/g, '')
              .trim();
            if (!dmId || !rawTitle || seenKeys.has(dmId)) continue;
            const ratio = Number(v?.aspect_ratio || 0.5625);
            if (ratio > 0.9) continue; // Keep only vertical portrait 9:16 shorts
            seenKeys.add(dmId);
            const durSec = Number(v?.duration || 45);
            const createdIso = v?.created_time
              ? new Date(Number(v.created_time) * 1000).toISOString()
              : new Date().toISOString();
            results.push({
              id: `hl_dm_${dmId}`,
              dmId,
              backupDmIds: [],
              title: `${rawTitle} | شورتس beIN ⚡`,
              tournament: 'مقاطع beIN القصيرة ⚡',
              thumbnail: v?.thumbnail_720_url || 'https://s2.dmcdn.net/v/gQNlA1guKQgZ0rDyB/x720',
              videoUrl: `https://www.dailymotion.com/video/${dmId}`,
              embedUrl: '',
              publishedAt: createdIso,
              publishedLabel: formatRelativeArabicTime(createdIso),
              duration: formatDurationSec(durSec),
              league: 'shorts',
              shortCategory: 'bein_btolat',
              isRecent: true,
              isShort: true,
              source: 'beinsports',
            });
          }
        }
      } catch {}
    }
  } catch (err) {
    console.warn('beIN SPORTS fetch warning:', (err as Error)?.message);
  }
  return results;
}

function parseBtolatHtmlCards(
  html: string,
  seenBtIds: Set<string>,
  results: MatchHighlightItem[]
): { lastRowId: string; lasRowDate: string } | null {
  const cardRegex = /<a href="\/video\/(\d+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;

  while ((match = cardRegex.exec(html)) !== null) {
    const btId = match[1];
    const inner = match[2];
    if (!btId || seenBtIds.has(btId)) continue;

    const titleMatch = inner.match(/<h3>([\s\S]*?)<\/h3>/i) || inner.match(/alt="([^"]+)"/i);
    const rawTitle = (titleMatch?.[1] || '').replace(/<[^>]+>/g, '').trim();
    if (!rawTitle) continue;

    const imgMatch = inner.match(/data-src="([^"]+)"/i) || inner.match(/src="([^"]+\.jpg[^"]*)"/i);
    const thumb = imgMatch?.[1] || 'https://s2.dmcdn.net/v/agicM1fydo1_PP4lb/x720';

    const dateMatch = thumb.match(/\/(\d{4})\/(\d{2})\/(\d{2})\//);
    const pubIso = dateMatch
      ? new Date(`${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}T20:00:00Z`).toISOString()
      : new Date().toISOString();

    seenBtIds.add(btId);
    const league = categorizeLeague(rawTitle);
    const isFullSummary = rawTitle.includes('ملخص مباراة') || rawTitle.includes('اهداف مباراة') || rawTitle.includes('أهداف مباراة');

    results.push({
      id: `hl_bt_${btId}`,
      dmId: btId,
      backupDmIds: [],
      title: rawTitle,
      tournament: detectTournament(rawTitle),
      thumbnail: thumb,
      videoUrl: `https://www.btolat.com/video/${btId}`,
      embedUrl: '',
      publishedAt: pubIso,
      publishedLabel: formatRelativeArabicTime(pubIso),
      duration: isFullSummary ? '08:45' : '01:15',
      league,
      isRecent: true,
      isShort: false,
      source: 'btolat',
    });
  }

  const xrows = [...html.matchAll(/class="[^"]*xrow[^"]*"[^>]*data-val="([^"]+)"[^>]*data-date="([^"]+)"/gi)];
  if (xrows.length > 0) {
    const last = xrows[xrows.length - 1];
    return { lastRowId: last[1], lasRowDate: last[2] };
  }
  return null;
}

/**
 * 2. Fetch ALL recent videos, goals & match highlights across multiple pages from Btolat.com
 * (including Saudi Roshn League, Egyptian Premier League, European & African competitions, and YouTube embeds)
 */
async function fetchBtolatRecentHighlights(): Promise<MatchHighlightItem[]> {
  const results: MatchHighlightItem[] = [];
  const seenBtIds = new Set<string>();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch('https://www.btolat.com/video', {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return results;

    const html = await res.text();
    let cursor = parseBtolatHtmlCards(html, seenBtIds, results);

    // Fetch 3 additional LoadMore pages from Btolat so we get ~60 videos covering all leagues
    for (let page = 1; page <= 3; page++) {
      if (!cursor) break;
      try {
        const body = new URLSearchParams({
          lastRowId: cursor.lastRowId,
          lasRowDate: cursor.lasRowDate,
        });
        const moreRes = await fetch('https://www.btolat.com/api/video/LoadMore/0', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          },
          body,
        });
        if (!moreRes.ok) break;
        const moreJson = await moreRes.json();
        if (!moreJson?.success || !moreJson?.html) break;
        cursor = parseBtolatHtmlCards(String(moreJson.html), seenBtIds, results);
      } catch {
        break;
      }
    }
  } catch {}
  return results;
}

export interface RecentMatchPairing {
  firstTeam: string;
  secondTeam: string;
  tournament?: string;
}

/**
 * 3. Fetch 100% True Vertical 9:16 Portrait Native HLS Shorts & Reels across all categories
 * (Zero YouTube iframes — plays directly inside our native <video> player with instant HLS startup)
 */
async function fetchDiverseSocialAndYouTubeShorts(): Promise<MatchHighlightItem[]> {
  const results: MatchHighlightItem[] = [];
  const seenShortIds = new Set<string>();

  const dmVerticalQueries: Array<{
    q: string;
    cat: NonNullable<MatchHighlightItem['shortCategory']>;
    badgeLabel: string;
  }> = [
    // Football Skills & Goals (Vertical 9:16)
    { q: 'football skills goals shorts', cat: 'skills_goals', badgeLabel: 'شورتس 9:16 • مهارات وأهداف ⚽' },
    { q: 'هدف خيالي كرة قدم shorts', cat: 'skills_goals', badgeLabel: 'شورتس 9:16 • أهداف نارية 🔥' },
    { q: 'رونالدو ميسي مبابي صلاح shorts', cat: 'skills_goals', badgeLabel: 'شورتس 9:16 • نجوم الكرة ⭐' },
    { q: 'الدوري السعودي الهلال النصر الاتحاد', cat: 'skills_goals', badgeLabel: 'شورتس 9:16 • الكرة العربية 🇸🇦' },
    // Funny & Viral Moments (Vertical 9:16)
    { q: 'مقاطع مضحكة طرائف كوميديا', cat: 'funny', badgeLabel: 'ريلز 9:16 • طرائف ومواقف 😂' },
    { q: 'funny moments viral reels shorts', cat: 'funny', badgeLabel: 'ريلز 9:16 • كوميديا وترند 😂' },
    { q: 'funny football fails moments shorts', cat: 'funny', badgeLabel: 'ريلز 9:16 • طرائف رياضية 🤣' },
    // Supercars, Speed & Action (Vertical 9:16)
    { q: 'سيارات سرعة تفحيط تعديل', cat: 'action_cars', badgeLabel: 'شورتس 9:16 • سيارات وسرعة 🏎️' },
    { q: 'supercars drift racing shorts', cat: 'action_cars', badgeLabel: 'شورتس 9:16 • سيارات خارقة 🏎️' },
    { q: 'مصارعة ملاكمة قتال أكشن knockouts', cat: 'action_cars', badgeLabel: 'شورتس 9:16 • أكشن ونزالات 🥊' },
    // General Viral Reels & Amazing Clips (Vertical 9:16)
    { q: 'غرائب وعجائب منوعات مذهلة', cat: 'youtube_reels', badgeLabel: 'ريلز 9:16 • منوعات مذهلة 🌟' },
    { q: 'ترند تيك توك ريلز منوعات', cat: 'youtube_reels', badgeLabel: 'ريلز 9:16 • ترند ومنوعات 🔥' },
    { q: 'amazing viral reels satisfying shorts', cat: 'youtube_reels', badgeLabel: 'ريلز 9:16 • لقطات خاطفة ⚡' },
    { q: 'رياضة حماس تحدي مغامرات shorts', cat: 'bein_btolat', badgeLabel: 'شورتس 9:16 • حماس وتحديات 🏆' },
  ];

  await Promise.all(
    dmVerticalQueries.map(async ({ q, cat, badgeLabel }) => {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4800);
        const url = `https://api.dailymotion.com/videos?search=${encodeURIComponent(q)}&shorter_than=2&sort=visited&limit=50&fields=id,title,thumbnail_720_url,duration,created_time,aspect_ratio`;
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(timer);
        if (!res.ok) return;
        const data = await res.json();
        const list = Array.isArray(data?.list) ? data.list : [];
        for (const v of list) {
          const dmId = String(v?.id || '').trim();
          const rawTitle = String(v?.title || '')
            .replace(/#shorts|#viral|#trending|#reels|#tiktok|#fyp/gi, '')
            .trim();
          const durSec = Number(v?.duration || 30);
          const ratio = Number(v?.aspect_ratio || 1.777);
          // Strict 9:16 vertical portrait check (aspect_ratio <= 0.85) so every Short is tall portrait
          if (!dmId || !rawTitle || durSec < 5 || durSec > 120 || ratio > 0.85) continue;
          const fullId = `hl_dm_${dmId}`;
          if (seenShortIds.has(fullId)) continue;
          seenShortIds.add(fullId);

          const createdIso = v?.created_time
            ? new Date(Number(v.created_time) * 1000).toISOString()
            : new Date().toISOString();

          results.push({
            id: fullId,
            dmId,
            backupDmIds: [],
            title: rawTitle,
            tournament: badgeLabel,
            thumbnail: v?.thumbnail_720_url || 'https://s2.dmcdn.net/v/gQNlA1guKQgZ0rDyB/x720',
            videoUrl: `https://www.dailymotion.com/video/${dmId}`,
            embedUrl: '',
            publishedAt: createdIso,
            publishedLabel: 'شورتس 9:16 ⚡',
            duration: formatDurationSec(durSec),
            league: 'shorts',
            shortCategory: cat,
            isRecent: true,
            isShort: true,
            source: 'dailymotion',
          });
        }
      } catch {}
    })
  );

  return results;
}

export function getCachedDirectHlsForHighlight(item: MatchHighlightItem): {
  hlsUrl: string;
  headers: Record<string, string>;
} | null {
  const cleanId = String(item.dmId || item.id || '').replace(/^hl_dm_/i, '').trim();
  if (!cleanId) return null;
  const cached = resolvedHlsCache.get(cleanId);
  if (cached && cached.expiresAt > Date.now() && cached.hlsUrl) {
    return { hlsUrl: cached.hlsUrl, headers: cached.headers };
  }
  return null;
}

export async function prewarmShortsHlsCache(items: MatchHighlightItem[], limit: number = 12): Promise<void> {
  const now = Date.now();
  const targets = items
    .filter((item) => item.isShort && item.id.startsWith('hl_dm_'))
    .slice(0, limit)
    .filter((item) => {
      const cleanId = item.dmId.replace(/^hl_dm_/i, '').trim();
      const cached = resolvedHlsCache.get(cleanId);
      return !cached || cached.expiresAt <= now || !cached.hlsUrl;
    });

  if (targets.length === 0) return;

  await Promise.allSettled(
    targets.map((item) => extractDailymotionHlsUrl(item.dmId))
  );
}

export async function fetchLiveMatchHighlights(
  options: {
    forceRefresh?: boolean;
    recentMatches?: RecentMatchPairing[];
  } = {}
): Promise<MatchHighlightItem[]> {
  const now = Date.now();
  if (!options.forceRefresh && cachedHighlights.length > 0 && cacheExpiresAt > now) {
    return cachedHighlights.map((item) => ({
      ...item,
      publishedLabel: item.isRecent ? formatRelativeArabicTime(item.publishedAt) : item.publishedLabel,
    }));
  }

  // Fetch in parallel from:
  // 1) Official beIN SPORTS MENA Video Hub (ALL blocks, all 40 videos per block + beIN Vertical 9:16 Shorts)
  // 2) Btolat.com Video Hub + 3 LoadMore pages (all goals, summaries, Saudi/Egyptian/European leagues)
  // 3) True Vertical 9:16 Native HLS Viral Shorts & Reels across all categories
  const [beinHighlights, btolatHighlights, diverseShorts] = await Promise.all([
    fetchBeinSportsOfficialHighlights(),
    fetchBtolatRecentHighlights(),
    fetchDiverseSocialAndYouTubeShorts(),
  ]);

  // Tag beIN short items with their shortCategory
  for (const item of beinHighlights) {
    if (item.isShort && !item.shortCategory) {
      item.shortCategory = 'bein_btolat';
    }
  }

  const combinedFresh = [...beinHighlights, ...btolatHighlights, ...diverseShorts];

  // Sort all fresh items newest first by publication timestamp
  combinedFresh.sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  // Deduplicate by ID so every unique video is preserved
  const seenIds = new Set<string>();
  const uniqueFresh: MatchHighlightItem[] = [];

  for (const item of combinedFresh) {
    if (seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    uniqueFresh.push(item);
  }

  // Append VERIFIED_HIGHLIGHTS at the end as guaranteed fallback
  for (const v of VERIFIED_HIGHLIGHTS) {
    if (!seenIds.has(v.id)) {
      seenIds.add(v.id);
      uniqueFresh.push(v);
    }
  }

  cachedHighlights = uniqueFresh;
  cacheExpiresAt = now + 10 * 60 * 1000;

  // Fire-and-forget pre-warming of the top Shorts so they are ready in 0ms
  const shortsToWarm = uniqueFresh.filter((h) => h.isShort).slice(0, 16);
  prewarmShortsHlsCache(shortsToWarm, 16).catch(() => {});

  return cachedHighlights;
}

export function findHighlightById(id: string): MatchHighlightItem | undefined {
  const found =
    cachedHighlights.find((h) => h.id === id) ||
    VERIFIED_HIGHLIGHTS.find((h) => h.id === id);
  if (found) return found;

  if (id.startsWith('hl_bt_')) {
    const btId = id.replace(/^hl_bt_/, '').trim();
    const nowIso = new Date().toISOString();
    return {
      id,
      dmId: btId,
      backupDmIds: [],
      title: '',
      tournament: 'بطولات كرة القدم',
      thumbnail: 'https://s2.dmcdn.net/v/agicM1fydo1_PP4lb/x720',
      videoUrl: `https://www.btolat.com/video/${btId}`,
      embedUrl: '',
      publishedAt: nowIso,
      publishedLabel: 'اليوم 🔥',
      duration: '08:30',
      league: 'all',
      source: 'btolat',
    };
  }

  if (id.startsWith('hl_dm_')) {
    const dmId = id.replace(/^hl_dm_/, '').trim();
    const nowIso = new Date().toISOString();
    return {
      id,
      dmId,
      backupDmIds: [],
      title: '',
      tournament: 'بطولات كرة القدم',
      thumbnail: 'https://s2.dmcdn.net/v/agicM1fydo1_PP4lb/x720',
      videoUrl: `https://www.dailymotion.com/video/${dmId}`,
      embedUrl: '',
      publishedAt: nowIso,
      publishedLabel: 'حديثاً',
      duration: '09:00',
      league: 'all',
      source: 'beinsports',
    };
  }

  if (id.startsWith('hl_yt_')) {
    const ytId = id.replace(/^hl_yt_/, '').trim();
    const nowIso = new Date().toISOString();
    return {
      id,
      dmId: ytId,
      backupDmIds: [],
      title: 'مقطع شورتس مميز 🔥',
      tournament: 'يوتيوب شورتس ⚡',
      thumbnail: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
      videoUrl: `https://www.youtube.com/shorts/${ytId}`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&controls=0&modestbranding=1&rel=0&iv_load_policy=3&disablekb=1&fs=0&playsinline=1&enablejsapi=1`,
      publishedAt: nowIso,
      publishedLabel: 'يوتيوب شورتس 🔥',
      duration: '00:45',
      league: 'shorts',
      isShort: true,
      source: 'youtube',
    };
  }

  return undefined;
}

export async function resolveHighlightDirectStream(
  episodeId: string,
  optionIndex: number = 0,
  titleHint: string = ''
): Promise<{
  streamUrl: string;
  iframeUrl?: string;
  mediaType?: 'hls' | 'mp4' | 'iframe';
  headers: Record<string, string>;
  options: Array<{ index: number; label: string; baseLabel: string; quality: string; agent: string; healthy: boolean }>;
  activeOptionIndex: number;
  title: string;
} | null> {
  const hl = findHighlightById(episodeId);
  const effectiveTitle = String(titleHint || hl?.title || '').trim();

  // 1. Direct Shorts / YouTube-prefixed IDs (hl_yt_*) — resolve to direct native HLS streams
  if (episodeId.startsWith('hl_yt_')) {
    const searchTitle = effectiveTitle || 'ملخص وأهداف كرة قدم';
    const dmIds = await findMatchingDailymotionIdsForTitle(searchTitle);
    for (const dmId of dmIds) {
      const hlsUrl = await extractDailymotionHlsUrl(dmId);
      if (hlsUrl) {
        return {
          streamUrl: hlsUrl,
          mediaType: 'hls',
          headers: {
            Referer: 'https://www.dailymotion.com/',
            Origin: 'https://www.dailymotion.com',
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          },
          options: [
            {
              index: 0,
              label: 'سيرفر البث المباشر 1 (داخل المشغل 1080p HD)',
              baseLabel: 'سيرفر البث المباشر 1',
              quality: '1080p HD',
              agent: 'hls_direct',
              healthy: true,
            },
          ],
          activeOptionIndex: 0,
          title: searchTitle,
        };
      }
    }
    return null;
  }

  // 2. Btolat Highlights (hl_bt_*) — ALL server options strictly resolve THIS match's direct native HLS/MP4 video
  if (episodeId.startsWith('hl_bt_')) {
    const btId = hl?.dmId || episodeId.replace(/^hl_bt_/, '').trim();
    const btMedia = await extractBtolatMedia(btId, effectiveTitle);
    const resolvedTitle = btMedia?.pageTitle || effectiveTitle || 'ملخص وأهداف المباراة (بطولات HD)';

    if (btMedia) {
      type CandidateSource = {
        label: string;
        baseLabel: string;
        mediaType: 'hls' | 'mp4';
        streamUrl: string;
        headers: Record<string, string>;
      };

      const candidates: CandidateSource[] = [];

      if (btMedia.hlsUrl) {
        candidates.push({
          label:
            btMedia.mediaType === 'mp4'
              ? 'سيرفر بطولات الرئيسي 1 (فيديو مباشر MP4 HD)'
              : 'سيرفر بطولات الرئيسي 1 (بث مباشر 1080p HD)',
          baseLabel: 'سيرفر بطولات الرئيسي 1',
          mediaType: btMedia.mediaType === 'mp4' ? 'mp4' : 'hls',
          streamUrl: btMedia.hlsUrl,
          headers: btMedia.headers || {},
        });
      }

      if (btMedia.secondaryHlsUrl && !candidates.some((c) => c.streamUrl === btMedia.secondaryHlsUrl)) {
        candidates.push({
          label: 'سيرفر الملخص البديل 2 (HLS متعدد الجودات)',
          baseLabel: 'سيرفر الملخص البديل 2',
          mediaType: 'hls',
          streamUrl: btMedia.secondaryHlsUrl,
          headers: btMedia.secondaryHeaders || {
            Referer: 'https://www.dailymotion.com/',
            Origin: 'https://www.dailymotion.com',
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          },
        });
      }

      // Add up to 3 direct native HLS server options for the exact same match
      if (candidates.length < 3 && resolvedTitle) {
        const dmBackupIds = await findMatchingDailymotionIdsForTitle(resolvedTitle);
        for (const dmId of dmBackupIds) {
          const dmHls = await extractDailymotionHlsUrl(dmId);
          if (dmHls && !candidates.some((c) => c.streamUrl === dmHls)) {
            const nextNum = candidates.length + 1;
            candidates.push({
              label:
                nextNum === 1
                  ? 'سيرفر بطولات الرئيسي 1 (بث مباشر 1080p HD)'
                  : `سيرفر البث الاحتياطي ${nextNum} (نفس المباراة HLS)`,
              baseLabel: nextNum === 1 ? 'سيرفر بطولات الرئيسي 1' : `سيرفر البث الاحتياطي ${nextNum}`,
              mediaType: 'hls',
              streamUrl: dmHls,
              headers: {
                Referer: 'https://www.dailymotion.com/',
                Origin: 'https://www.dailymotion.com',
                'User-Agent':
                  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
              },
            });
            if (candidates.length >= 3) break;
          }
        }
      }

      if (candidates.length > 0) {
        const chosenIdx = Math.min(Math.max(0, optionIndex), candidates.length - 1);
        const chosen = candidates[chosenIdx];
        const options = candidates.map((c, idx) => ({
          index: idx,
          label: c.label,
          baseLabel: c.baseLabel,
          quality: '1080p HD',
          agent: 'hls_direct',
          healthy: true,
        }));

        return {
          streamUrl: chosen.streamUrl,
          mediaType: chosen.mediaType,
          headers: chosen.headers,
          options,
          activeOptionIndex: chosenIdx,
          title: resolvedTitle,
        };
      }
    }

    return null;
  }

  // 3. beIN SPORTS / Dailymotion Highlights (hl_dm_*) — strictly for THIS video or title-matched backups
  const primaryDmId = hl?.dmId || episodeId.replace(/^hl_dm_/, '').trim();
  if (!primaryDmId) return null;

  const matchedBackupDmIds =
    optionIndex > 0 && effectiveTitle
      ? await findMatchingDailymotionIdsForTitle(effectiveTitle, primaryDmId)
      : [];

  const candidateDmIds = Array.from(
    new Set([primaryDmId, ...(hl?.backupDmIds || []), ...matchedBackupDmIds].filter(Boolean))
  );

  const startIdx = Math.min(Math.max(0, optionIndex), Math.max(0, candidateDmIds.length - 1));
  const orderedIds = [
    candidateDmIds[startIdx],
    ...candidateDmIds.filter((_, idx) => idx !== startIdx),
  ].filter(Boolean);

  let resolvedHls: string | null = null;
  let chosenOptionIdx = startIdx;

  for (let i = 0; i < orderedIds.length; i++) {
    const dmId = orderedIds[i];
    const hlsUrl = await extractDailymotionHlsUrl(dmId);
    if (hlsUrl) {
      resolvedHls = hlsUrl;
      chosenOptionIdx = i === 0 ? startIdx : candidateDmIds.indexOf(dmId);
      if (chosenOptionIdx < 0) chosenOptionIdx = 0;
      break;
    }
  }

  if (!resolvedHls) {
    // Fallback to official Dailymotion embed player for this exact video ID (never another match!)
    const dmEmbedUrl = `https://geo.dailymotion.com/player.html?video=${encodeURIComponent(primaryDmId)}`;
    return {
      streamUrl: '',
      iframeUrl: dmEmbedUrl,
      mediaType: 'iframe',
      headers: {},
      options: [
        {
          index: 0,
          label: 'مشغل beIN SPORTS المدمج 1 (1080p HD)',
          baseLabel: 'مشغل beIN SPORTS المدمج 1',
          quality: '1080p HD',
          agent: 'official_embed',
          healthy: true,
        },
      ],
      activeOptionIndex: 0,
      title: effectiveTitle || 'ملخص وأهداف المباراة (beIN SPORTS HD)',
    };
  }

  const serverLabels = [
    'سيرفر beIN SPORTS الرسمي 1 (داخل الموقع 1080p HD)',
    'سيرفر الملخص البديل 2 (HLS متعدد الجودات)',
    'سيرفر الملخص الاحتياطي 3 (بث مستقر مباشر)',
  ];

  const options = serverLabels.slice(0, Math.max(1, Math.min(3, candidateDmIds.length))).map((label, idx) => ({
    index: idx,
    label,
    baseLabel: label,
    quality: '1080p HD',
    agent: 'hls_direct',
    healthy: true,
  }));

  return {
    streamUrl: resolvedHls,
    mediaType: 'hls',
    headers: {
      Referer: 'https://www.dailymotion.com/',
      Origin: 'https://www.dailymotion.com',
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    },
    options,
    activeOptionIndex: Math.min(chosenOptionIdx, options.length - 1),
    title: effectiveTitle || 'ملخص وأهداف المباراة (beIN SPORTS HD)',
  };
}
