const BASE_365_URL = "https://webws.365scores.com/web";
const DEFAULT_PARAMS = {
  appTypeId: 5,
  langId: 27, // Arabic
  timezoneName: "Asia/Riyadh",
  userCountryId: 131,
};

const HEADERS_365 = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Accept: "application/json, text/plain, */*",
  Origin: "https://www.365scores.com",
  Referer: "https://www.365scores.com/ar/football",
};

async function fetch365Get(
  url: string,
  opts: { params?: Record<string, any>; headers?: Record<string, string>; timeout?: number } = {}
): Promise<{ data: any }> {
  const u = new URL(url);
  if (opts.params) {
    for (const [k, v] of Object.entries(opts.params)) {
      if (v !== undefined && v !== null) {
        u.searchParams.set(k, String(v));
      }
    }
  }
  const res = await fetch(u.toString(), {
    headers: opts.headers || HEADERS_365,
    signal: AbortSignal.timeout(opts.timeout || 8000),
  });
  if (!res.ok) {
    throw new Error(`365Scores HTTP ${res.status}`);
  }
  const data = await res.json();
  return { data };
}

export interface PlayerStatEntry365 {
  type: number;
  name: string;
  shortName?: string;
  value: string;
  categoryId?: number;
  isTop?: boolean;
}

export interface Player365 {
  id: number;
  athleteId: number;
  name: string;
  shortName: string;
  jerseyNum: number;
  positionName: string;
  formationPositionName: string;
  status: number; // 1 = Starting, 2 = Substitute, 3 = Missing/Injured
  statusText?: string;
  injuryType?: string;
  expectedReturn?: string;
  ranking: number; // Player rating e.g. 7.8
  photo: string;
  age?: number;
  height?: number;
  nationality?: string;
  countryFlag?: string;
  heatMap?: string;
  yardFormation?: {
    line: number;
    fieldPosition: number;
    fieldLine: number;
    fieldSide: number;
  };
  stats: {
    goals: number;
    assists: number;
    yellowCards: number;
    redCards: number;
    minutesPlayed?: string;
    substitutedOutMinute?: string;
    substitutedInMinute?: string;
    replacedBy?: string;
  };
  detailedStats?: PlayerStatEntry365[];
}

export interface TeamLineup365 {
  status: string;
  formation: string;
  starters: Player365[];
  substitutes: Player365[];
  missing: Player365[];
  coach?: {
    id: number;
    athleteId?: number;
    name: string;
    photo: string;
    age?: number;
    nationality?: string;
    countryFlag?: string;
  };
}

export interface StatItem365 {
  id: number;
  name: string;
  categoryName: string;
  homeValue: string;
  awayValue: string;
  homePct: number;
  awayPct: number;
  isPrimary: boolean;
}

export interface MatchEvent365 {
  id: string;
  minute: string;
  addedTime?: string;
  teamSide: "home" | "away";
  typeId: number;
  typeName: string;
  icon: "goal" | "own_goal" | "penalty" | "missed_penalty" | "yellow_card" | "red_card" | "substitution" | "var" | "other";
  playerName: string;
  playerPhoto: string;
  secondaryPlayerName?: string; // Assist or subbed out player
  secondaryPlayerPhoto?: string;
  description?: string;
  scoreAfter?: string;
}

export interface TopPerformerCategory365 {
  name: string;
  homePlayer?: {
    id: number;
    athleteId: number;
    name: string;
    shortName: string;
    positionName: string;
    ranking: number;
    photo: string;
    stats: Array<{ name: string; value: string }>;
  };
  awayPlayer?: {
    id: number;
    athleteId: number;
    name: string;
    shortName: string;
    positionName: string;
    ranking: number;
    photo: string;
    stats: Array<{ name: string; value: string }>;
  };
}

export interface MatchCenter365Data {
  gameId: number;
  competitionId: number;
  competitionName: string;
  competitionLogo: string;
  stageName?: string;
  roundName?: string;
  startTime: string;
  statusText: string;
  gameTimeDisplay: string;
  halfTimeScore?: string;
  actualPlayTime?: {
    title: string;
    actualTimeName: string;
    totalTimeName: string;
  };
  isLive: boolean;
  isFinished: boolean;
  homeTeam: {
    id: number;
    name: string;
    logo: string;
    score: number;
    color: string;
    redCards: number;
    lineup?: TeamLineup365;
  };
  awayTeam: {
    id: number;
    name: string;
    logo: string;
    score: number;
    color: string;
    redCards: number;
    lineup?: TeamLineup365;
  };
  venue?: {
    name: string;
    city?: string;
    capacity?: number;
  };
  referee?: {
    name: string;
    country?: string;
  };
  tvChannels: string[];
  winDescription?: string;
  events: MatchEvent365[];
  stats: StatItem365[];
  topPerformers?: TopPerformerCategory365[];
  predictions?: {
    totalVotes: number;
    homePct: number;
    drawPct: number;
    awayPct: number;
    homeVotes: number;
    drawVotes: number;
    awayVotes: number;
  };
}

export function getCompetitorLogo(id: number): string {
  if (!id || id <= 0) return "";
  return `https://imagecache.365scores.com/image/upload/f_png,w_96,h_96,c_limit,q_auto:eco,dpr_2,d_Competitors:default1.png/v1/Competitors/${id}`;
}

export function getCompetitionLogo(id: number): string {
  if (!id || id <= 0) return "";
  return `https://imagecache.365scores.com/image/upload/f_png,w_64,h_64,c_limit,q_auto:eco,dpr_2,d_Countries:Round:default.png/v1/Competitions/${id}`;
}

export function resolveCompetitionLogo(competitionId?: number, tournamentName?: string): string {
  if (competitionId && competitionId > 0) {
    return getCompetitionLogo(competitionId);
  }
  const t = String(tournamentName || "")
    .toLowerCase()
    .replace(/أ|إ|آ/g, "ا")
    .replace(/ة/g, "ه");
  if (!t) return "";

  if (t.includes("ابطال اوروبا") || t.includes("champions league")) return getCompetitionLogo(572);
  if (t.includes("المؤتمر الاوروبي") || t.includes("conference league")) return getCompetitionLogo(7685);
  if (t.includes("الدوري الاوروبي") || t.includes("europa league")) return getCompetitionLogo(573);
  if (t.includes("الرابطه الانجليزيه") || t.includes("كاس الرابطه الانجليزيه") || t.includes("carabao")) return getCompetitionLogo(6986);
  if (t.includes("الاتحاد الانجليزي") || t.includes("fa cup")) return getCompetitionLogo(8);
  if (t.includes("الدوري الانجليزي") || t.includes("بريميرليج") || t.includes("premier league")) return getCompetitionLogo(7);
  if (t.includes("ملك اسبانيا") || t.includes("copa del rey")) return getCompetitionLogo(13);
  if (t.includes("الدوري الاسباني") || t.includes("لا ليجا") || t.includes("laliga")) return getCompetitionLogo(11);
  if (t.includes("كاس ايطاليا") || t.includes("coppa italia")) return getCompetitionLogo(20);
  if (t.includes("الدوري الايطالي") || t.includes("سيريا ا") || t.includes("serie a")) return getCompetitionLogo(17);
  if (t.includes("كاس المانيا") || t.includes("dfb")) return getCompetitionLogo(28);
  if (t.includes("الدوري الالماني") || t.includes("بوندسليجا") || t.includes("bundesliga")) return getCompetitionLogo(25);
  if (t.includes("كاس فرنسا")) return getCompetitionLogo(37);
  if (t.includes("الدوري الفرنسي") || t.includes("ligue 1")) return getCompetitionLogo(35);
  if (t.includes("خادم الحرمين") || t.includes("كاس الملك")) return getCompetitionLogo(652);
  if (t.includes("السعودي") || t.includes("روشن")) return getCompetitionLogo(649);
  if (t.includes("كاس مصر")) return getCompetitionLogo(553);
  if (t.includes("الرابطه المصريه")) return getCompetitionLogo(7808);
  if (t.includes("الدوري المصري")) return getCompetitionLogo(552);
  if (t.includes("الدوري العراقي") || t.includes("نجوم العراق")) return getCompetitionLogo(6822);
  if (t.includes("ابطال اسيا للنخبه") || t.includes("ابطال اسيا")) return getCompetitionLogo(623);
  if (t.includes("اسيا 2") || t.includes("الاتحاد الاسيوي")) return getCompetitionLogo(568);
  if (t.includes("ابطال الخليج")) return getCompetitionLogo(8400);
  if (t.includes("ابطال افريقيا")) return getCompetitionLogo(570);
  if (t.includes("الكونفدراليه")) return getCompetitionLogo(571);
  if (t.includes("الدوري المغربي") || t.includes("البطوله الاحترافيه")) return getCompetitionLogo(557);
  if (t.includes("الدوري الجزائري")) return getCompetitionLogo(560);
  if (t.includes("التونسي") || t.includes("التونسيه")) return getCompetitionLogo(554);
  if (t.includes("الدوري القطري") || t.includes("نجوم قطر")) return getCompetitionLogo(634);
  if (t.includes("الدوري الاماراتي") || t.includes("ادنوك")) return getCompetitionLogo(639);
  if (t.includes("الدوري العماني")) return getCompetitionLogo(5480);
  if (t.includes("الدوري التركي")) return getCompetitionLogo(77);
  if (t.includes("كاس تركيا")) return getCompetitionLogo(80);
  if (t.includes("الدوري البرتغالي")) return getCompetitionLogo(63);
  if (t.includes("الدوري الهولندي")) return getCompetitionLogo(57);
  if (t.includes("الدوري البرازيلي")) return getCompetitionLogo(113);
  if (t.includes("الدوري الارجنتيني")) return getCompetitionLogo(72);
  if (t.includes("كاس العالم")) return getCompetitionLogo(352);
  if (t.includes("امم اوروبا") || t.includes("يورو")) return getCompetitionLogo(366);
  if (t.includes("امم افريقيا")) return getCompetitionLogo(382);
  if (t.includes("كاس اسيا")) return getCompetitionLogo(384);

  return "";
}

export function getAthletePhoto(athleteId: number): string {
  if (!athleteId || athleteId <= 0 || athleteId === 10649) {
    return "https://imagecache.365scores.com/image/upload/f_png,w_96,h_96,c_limit,q_auto:eco,dpr_2,d_Athletes:default.png/v1/Athletes/default";
  }
  return `https://imagecache.365scores.com/image/upload/f_png,w_96,h_96,c_limit,q_auto:eco,dpr_2,d_Athletes:default.png/v1/Athletes/${athleteId}`;
}

export function getCountryFlag(countryId: number): string {
  if (!countryId || countryId <= 0) return "";
  return `https://imagecache.365scores.com/image/upload/f_png,w_48,h_48,c_limit,q_auto:eco,dpr_2,d_Countries:Round:default.png/v1/Countries/Round/${countryId}`;
}

// Cache for allscores (today's matches)
let cachedAllScores: any[] = [];
let cachedAllScoresTimestamp = 0;
let cachedAllScoresDateKey = "";
const ALLSCORES_TTL_MS = 25 * 1000; // 25 seconds for real-time accuracy

// Cache for individual game details
const gameCache = new Map<number, { data: MatchCenter365Data; ts: number }>();
const GAME_CACHE_TTL_MS = 25 * 1000; // 25 seconds for live responsiveness

export function getRiyadhDateStrings(date: Date = new Date()): {
  ddmmyyyy: string;
  yyyymmdd: string;
} {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const day = parts.find((p) => p.type === "day")?.value || "01";
  const month = parts.find((p) => p.type === "month")?.value || "01";
  const year = parts.find((p) => p.type === "year")?.value || "2026";
  return {
    ddmmyyyy: `${day}/${month}/${year}`,
    yyyymmdd: `${year}-${month}-${day}`,
  };
}

export function formatRiyadhTime12h(isoStr?: string): string {
  if (!isoStr) return "";
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Riyadh",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(d);
  const hour = parts.find((p) => p.type === "hour")?.value || "";
  const minute = parts.find((p) => p.type === "minute")?.value || "00";
  const dayPeriod = (parts.find((p) => p.type === "dayPeriod")?.value || "").toUpperCase();
  const suffix = dayPeriod.includes("PM") ? "م" : "ص";
  return hour ? `${hour}:${minute} ${suffix}` : "";
}

function isYouthOrWomenText(text: string): boolean {
  if (!text) return false;
  return /سيدات|للنساء|نسائي|تحت\s*\d+|شباب|رديف|\bu\s*-?\s*(15|16|17|18|19|20|21|22|23)\b|\bwomen\b|\byouth\b/i.test(
    text
  );
}

const COMMON_TEAM_ALIASES: Record<string, string> = {
  "مان سيتي": "مانشستر سيتي",
  "مانشستر س": "مانشستر سيتي",
  "مان يونايتد": "مانشستر يونايتد",
  "مانشستر ي": "مانشستر يونايتد",
  "البايرن": "بايرن ميونخ",
  "بايرن ميونيخ": "بايرن ميونخ",
  "بايرن": "بايرن ميونخ",
  "الريال": "ريال مدريد",
  "البارسا": "برشلونة",
  "برشلونه": "برشلونة",
  "ليفركوزن": "باير ليفركوزن",
  "باير 04 ليفركوزن": "باير ليفركوزن",
  "نورنبرغ": "نورنبيرج",
  "نورنبرج": "نورنبيرج",
  "اتلتيكو": "اتلتيكو مدريد",
  "اتلتيكو م": "اتلتيكو مدريد",
  "الانتر": "انتر ميلان",
  "إنتر ميلان": "انتر ميلان",
  "انتر": "انتر ميلان",
  "ميلان": "اي سي ميلان",
  "اي سي ميلان": "اي سي ميلان",
  "يوفي": "يوفنتوس",
  "باريس": "باريس سان جيرمان",
  "بي اس جي": "باريس سان جيرمان",
  "تشيلسي": "تشيلسي",
  "ارسنال": "ارسنال",
  "آرسنال": "ارسنال",
  "ليفربول": "ليفربول",
  "توتنهام": "توتنهام هوتسبير",
  "سبيرز": "توتنهام هوتسبير",
  "دورتموند": "بوروسيا دورتموند",
  "بروسيا دورتموند": "بوروسيا دورتموند",
  "مونشنغلادباخ": "بوروسيا مونشنغلادباخ",
  "غلادباخ": "بوروسيا مونشنغلادباخ",
  "سوسيداد": "ريال سوسيداد",
  "بيتيس": "ريال بيتيس",
  "بلد الوليد": "ريال بلد الوليد",
  "مايوركا": "ريال مايوركا",
  "نيوكاسل": "نيوكاسل يونايتد",
  "وست هام": "وست هام يونايتد",
  "أستون فيلا": "استون فيلا",
  "ولفرهامبتون": "وولفرهامبتون",
  "وولفز": "وولفرهامبتون",
  "النصر السعودي": "النصر",
  "الهلال السعودي": "الهلال",
  "الاتحاد السعودي": "الاتحاد",
  "الاهلي السعودي": "الاهلي",
  "الأهلي السعودي": "الاهلي",
  "الشباب السعودي": "الشباب",
  "الاتفاق السعودي": "الاتفاق",
  "التعاون السعودي": "التعاون",
};

// Generic words that appear in many unrelated club names and MUST NOT trigger a single-word match on their own
const GENERIC_TEAM_WORDS = new Set([
  "ريال",
  "يونايتد",
  "سيتي",
  "اهلي",
  "اتحاد",
  "شباب",
  "سبورت",
  "سبورتينج",
  "سبورتينغ",
  "كلوب",
  "الرياضي",
  "رياضي",
  "اتلتيكو",
  "اتلتيك",
  "ديبورتيفو",
  "ناسيونال",
  "انتر",
  "انترناسيونالي",
  "ميلان",
  "اولمبيك",
  "دينامو",
  "نجم",
  "وحدة",
  "وحده",
  "هلال",
  "نصر",
  "تعاون",
  "فتح",
  "نهضه",
  "نهضة",
  "بوروسيا",
  "باير",
  "ريد",
  "بول",
  "نادي",
  "فريق",
  "منتخب",
  "سعودي",
  "مصري",
  "مغربي",
  "تونسي",
  "جزائري",
  "اماراتي",
  "قطري",
]);

function normalizeTeamName(name: string): string {
  if (!name) return "";
  let clean = name
    .toLowerCase()
    .replace(/أ|إ|آ/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/غ/g, "ج") // Normalize German/European phonetic transliteration غ <-> ج
    .replace(/\b(نادي|فريق|اف سي|إف سي|fc|cf|sc|ac|as|cd|ud|rcd|al)\b/gi, " ")
    .replace(/[^\u0600-\u06FFa-z0-9\s]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Check exact phrase alias before stripping "ال"
  for (const [alias, canonical] of Object.entries(COMMON_TEAM_ALIASES)) {
    const normAlias = normalizeTeamNameRaw(alias);
    if (clean === normAlias) {
      clean = normalizeTeamNameRaw(canonical);
      break;
    }
  }

  // Strip leading "ال" from Arabic words if word length >= 4 (e.g. الهلال -> هلال)
  const words = clean.split(" ").map((w) => {
    if (w.startsWith("ال") && w.length >= 4) {
      return w.slice(2);
    }
    return w;
  });
  clean = words.join(" ").trim();

  for (const [alias, canonical] of Object.entries(COMMON_TEAM_ALIASES)) {
    const normAlias = normalizeTeamNameRaw(alias)
      .split(" ")
      .map((w) => (w.startsWith("ال") && w.length >= 4 ? w.slice(2) : w))
      .join(" ")
      .trim();
    if (clean === normAlias) {
      return normalizeTeamNameRaw(canonical)
        .split(" ")
        .map((w) => (w.startsWith("ال") && w.length >= 4 ? w.slice(2) : w))
        .join(" ")
        .trim();
    }
  }

  return clean;
}

function normalizeTeamNameRaw(name: string): string {
  if (!name) return "";
  return name
    .toLowerCase()
    .replace(/أ|إ|آ/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/غ/g, "ج")
    .replace(/[^\u0600-\u06FFa-z0-9\s]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function teamSimilarity(a: string, b: string): boolean {
  if (!a || !b) return false;
  // Never match a senior team with a youth/women team
  if (isYouthOrWomenText(a) !== isYouthOrWomenText(b)) {
    return false;
  }

  const na = normalizeTeamName(a);
  const nb = normalizeTeamName(b);
  if (!na || !nb) return false;
  if (na === nb) return true;

  const wordsA = na.split(" ").filter((w) => w.length >= 2);
  const wordsB = nb.split(" ").filter((w) => w.length >= 2);
  if (!wordsA.length || !wordsB.length) return false;

  // Check if one full name is a multi-word or distinctive subset of the other
  if (na.includes(nb) || nb.includes(na)) {
    const shorterWords = wordsA.length <= wordsB.length ? wordsA : wordsB;
    const longerWords = wordsA.length <= wordsB.length ? wordsB : wordsA;
    // Every word in shorterWords must exist as a full token in longerWords
    const allTokensMatch = shorterWords.every((sw) =>
      longerWords.some((lw) => lw === sw || (sw.length >= 5 && lw.length >= 5 && (lw.includes(sw) || sw.includes(lw))))
    );
    if (allTokensMatch) {
      // If shorter has only 1 word, it MUST NOT be a generic word like "ريال" or "يونايتد" or "اهلي" when the longer has more words
      if (shorterWords.length === 1 && longerWords.length > 1 && GENERIC_TEAM_WORDS.has(shorterWords[0])) {
        return false;
      }
      return true;
    }
  }

  // Filter out generic prefixes/suffixes (like ريال, يونايتد, سيتي) to compare distinctive words
  const distinctA = wordsA.filter((w) => !GENERIC_TEAM_WORDS.has(w) && w.length >= 3);
  const distinctB = wordsB.filter((w) => !GENERIC_TEAM_WORDS.has(w) && w.length >= 3);

  // If both teams have distinctive words (e.g. "ريال مدريد" -> "مدريد", "ريال سوسيداد" -> "سوسيداد"),
  // they MUST share their distinctive word!
  if (distinctA.length > 0 && distinctB.length > 0) {
    let matchedDistinct = 0;
    for (const da of distinctA) {
      for (const db of distinctB) {
        if (da === db || (da.length >= 5 && db.length >= 5 && (da.includes(db) || db.includes(da)))) {
          matchedDistinct++;
          break;
        }
      }
    }
    return matchedDistinct > 0 && matchedDistinct >= Math.min(distinctA.length, distinctB.length);
  }

  return false;
}

export interface LiveGoalAlert365 {
  id: string;
  type: "goal" | "kickoff" | "fulltime" | "red_card";
  gameId: number;
  title: string;
  body: string;
  tournament: string;
  homeTeam: string;
  awayTeam: string;
  homeScore: number;
  awayScore: number;
  homeLogo: string;
  awayLogo: string;
  minute: string;
  createdAt: string;
}

const liveScoreSnapshotMap = new Map<
  number,
  { statusGroup: number; homeScore: number; awayScore: number; homeRed: number; awayRed: number }
>();
const recentGoalAlerts: LiveGoalAlert365[] = [];
const goalAlertListeners = new Set<(alert: LiveGoalAlert365) => void>();

export function subscribeGoalAlerts(listener: (alert: LiveGoalAlert365) => void): () => void {
  goalAlertListeners.add(listener);
  return () => {
    goalAlertListeners.delete(listener);
  };
}

export function getRecentGoalAlerts(sinceIso?: string): LiveGoalAlert365[] {
  if (!sinceIso) return [...recentGoalAlerts];
  const sinceMs = new Date(sinceIso).getTime();
  if (Number.isNaN(sinceMs)) return [...recentGoalAlerts];
  return recentGoalAlerts.filter((a) => new Date(a.createdAt).getTime() > sinceMs);
}

function pushGoalAlert(alert: LiveGoalAlert365) {
  recentGoalAlerts.unshift(alert);
  if (recentGoalAlerts.length > 60) {
    recentGoalAlerts.length = 60;
  }
  for (const listener of goalAlertListeners) {
    try {
      listener(alert);
    } catch {}
  }
}

function processLiveAlertsDiff(games: any[]) {
  const isFirstSeed = liveScoreSnapshotMap.size === 0;
  for (const g of games) {
    const gameId = Number(g?.id || 0);
    if (!gameId) continue;
    const statusGroup = Number(g.statusGroup || 0);
    const homeName = String(g.homeCompetitor?.name || "الفريق الأول");
    const awayName = String(g.awayCompetitor?.name || "الفريق الثاني");
    const homeScore =
      typeof g.homeCompetitor?.score === "number" && g.homeCompetitor.score >= 0
        ? g.homeCompetitor.score
        : 0;
    const awayScore =
      typeof g.awayCompetitor?.score === "number" && g.awayCompetitor.score >= 0
        ? g.awayCompetitor.score
        : 0;
    const homeRed = Number(g.homeCompetitor?.redCards || 0);
    const awayRed = Number(g.awayCompetitor?.redCards || 0);
    const homeLogo = getCompetitorLogo(Number(g.homeCompetitor?.id || 0));
    const awayLogo = getCompetitorLogo(Number(g.awayCompetitor?.id || 0));
    const tournament = String(g.competitionDisplayName || "مباريات اليوم");
    const minute = String(g.gameTimeDisplay || g.statusText || "");

    const prev = liveScoreSnapshotMap.get(gameId);
    if (!isFirstSeed && prev) {
      const nowIso = new Date().toISOString();
      if (statusGroup === 3 && prev.statusGroup !== 3) {
        pushGoalAlert({
          id: `kick_${gameId}_${Date.now()}`,
          type: "kickoff",
          gameId,
          title: `انطلاق المباراة: ${homeName} × ${awayName}`,
          body: `${tournament} — بدأت المباراة الآن`,
          tournament,
          homeTeam: homeName,
          awayTeam: awayName,
          homeScore,
          awayScore,
          homeLogo,
          awayLogo,
          minute: minute || "1'",
          createdAt: nowIso,
        });
      } else if ((statusGroup === 3 || statusGroup === 4) && (homeScore > prev.homeScore || awayScore > prev.awayScore)) {
        const scorerTeam = homeScore > prev.homeScore ? homeName : awayName;
        pushGoalAlert({
          id: `goal_${gameId}_${homeScore}_${awayScore}_${Date.now()}`,
          type: "goal",
          gameId,
          title: `⚽ هدف لصالح ${scorerTeam}!`,
          body: `${homeName} ${homeScore} - ${awayScore} ${awayName} (${minute || "مباشر"})`,
          tournament,
          homeTeam: homeName,
          awayTeam: awayName,
          homeScore,
          awayScore,
          homeLogo,
          awayLogo,
          minute: minute || "مباشر",
          createdAt: nowIso,
        });
      } else if (homeRed > prev.homeRed || awayRed > prev.awayRed) {
        const cardTeam = homeRed > prev.homeRed ? homeName : awayName;
        pushGoalAlert({
          id: `red_${gameId}_${homeRed}_${awayRed}_${Date.now()}`,
          type: "red_card",
          gameId,
          title: `🟥 بطاقة حمراء على ${cardTeam}`,
          body: `${homeName} ${homeScore} - ${awayScore} ${awayName}`,
          tournament,
          homeTeam: homeName,
          awayTeam: awayName,
          homeScore,
          awayScore,
          homeLogo,
          awayLogo,
          minute: minute || "مباشر",
          createdAt: nowIso,
        });
      } else if (statusGroup === 4 && prev.statusGroup === 3) {
        pushGoalAlert({
          id: `ft_${gameId}_${Date.now()}`,
          type: "fulltime",
          gameId,
          title: `🏁 نهاية المباراة: ${homeName} ${homeScore} - ${awayScore} ${awayName}`,
          body: tournament,
          tournament,
          homeTeam: homeName,
          awayTeam: awayName,
          homeScore,
          awayScore,
          homeLogo,
          awayLogo,
          minute: "انتهت",
          createdAt: nowIso,
        });
      }
    }

    liveScoreSnapshotMap.set(gameId, {
      statusGroup,
      homeScore,
      awayScore,
      homeRed,
      awayRed,
    });
  }
}

const dateScoresCache = new Map<string, { ts: number; games: any[] }>();

export function parseDateTo365Params(rawDate?: string): {
  yyyymmdd: string;
  ddmmyyyy: string;
  isToday: boolean;
} {
  const today = getRiyadhDateStrings(new Date());
  const clean = String(rawDate || "").trim();
  if (!clean) {
    return { ...today, isToday: true };
  }
  const isoMatch = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const yyyymmdd = `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
    const ddmmyyyy = `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
    return { yyyymmdd, ddmmyyyy, isToday: yyyymmdd === today.yyyymmdd };
  }
  const slashMatch = clean.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (slashMatch) {
    const yyyymmdd = `${slashMatch[3]}-${slashMatch[2]}-${slashMatch[1]}`;
    const ddmmyyyy = `${slashMatch[1]}/${slashMatch[2]}/${slashMatch[3]}`;
    return { yyyymmdd, ddmmyyyy, isToday: yyyymmdd === today.yyyymmdd };
  }
  return { ...today, isToday: true };
}

export async function fetchAllScoresToday(): Promise<any[]> {
  const now = Date.now();
  const today = getRiyadhDateStrings(new Date(now));

  if (
    cachedAllScores.length > 0 &&
    cachedAllScoresDateKey === today.yyyymmdd &&
    now - cachedAllScoresTimestamp < ALLSCORES_TTL_MS
  ) {
    return cachedAllScores;
  }

  try {
    const res = await fetch365Get(`${BASE_365_URL}/games/allscores/`, {
      params: {
        ...DEFAULT_PARAMS,
        sports: 1,
        startDate: today.ddmmyyyy,
        endDate: today.ddmmyyyy,
      },
      headers: HEADERS_365,
      timeout: 8000,
    });
    const rawGames = Array.isArray(res.data?.games) ? res.data.games : [];

    // Filter strictly to today's games in Asia/Riyadh (or currently live statusGroup === 3) and exclude youth/women games
    const filteredGames = rawGames.filter((g: any) => {
      const compName = String(g.competitionDisplayName || "");
      const hName = String(g.homeCompetitor?.name || "");
      const aName = String(g.awayCompetitor?.name || "");
      if (isYouthOrWomenText(compName) || isYouthOrWomenText(hName) || isYouthOrWomenText(aName)) {
        return false;
      }

      const statusGroup = Number(g.statusGroup || 0);
      if (statusGroup === 3) return true; // Currently live right now

      if (g.startTime) {
        const gameDay = getRiyadhDateStrings(new Date(g.startTime)).yyyymmdd;
        return gameDay === today.yyyymmdd;
      }
      return true;
    });

    processLiveAlertsDiff(filteredGames);
    cachedAllScores = filteredGames;
    cachedAllScoresTimestamp = now;
    cachedAllScoresDateKey = today.yyyymmdd;
    dateScoresCache.set(today.yyyymmdd, { ts: now, games: filteredGames });
    return filteredGames;
  } catch (err) {
    return cachedAllScores;
  }
}

export async function fetchScoresByDate365(rawDate?: string): Promise<any[]> {
  const parsed = parseDateTo365Params(rawDate);
  if (parsed.isToday) {
    return fetchAllScoresToday();
  }

  const now = Date.now();
  const cached = dateScoresCache.get(parsed.yyyymmdd);
  if (cached && now - cached.ts < 60_000) {
    return cached.games;
  }

  try {
    const res = await fetch365Get(`${BASE_365_URL}/games/allscores/`, {
      params: {
        ...DEFAULT_PARAMS,
        sports: 1,
        startDate: parsed.ddmmyyyy,
        endDate: parsed.ddmmyyyy,
      },
      headers: HEADERS_365,
      timeout: 9000,
    });
    const rawGames = Array.isArray(res.data?.games) ? res.data.games : [];
    const filteredGames = rawGames.filter((g: any) => {
      const compName = String(g.competitionDisplayName || "");
      const hName = String(g.homeCompetitor?.name || "");
      const aName = String(g.awayCompetitor?.name || "");
      if (isYouthOrWomenText(compName) || isYouthOrWomenText(hName) || isYouthOrWomenText(aName)) {
        return false;
      }
      if (g.startTime) {
        const gameDay = getRiyadhDateStrings(new Date(g.startTime)).yyyymmdd;
        return gameDay === parsed.yyyymmdd;
      }
      return true;
    });

    if (dateScoresCache.size > 30) {
      dateScoresCache.clear();
    }
    dateScoresCache.set(parsed.yyyymmdd, { ts: now, games: filteredGames });
    return filteredGames;
  } catch {
    return cached?.games || [];
  }
}

export async function findGame365ByTeams(team1: string, team2: string): Promise<number | null> {
  if (!team1 || !team2) return null;

  // 1. Check today's verified allscores first (requiring BOTH teams to match)
  const todayGames = await fetchAllScoresToday();
  for (const g of todayGames) {
    const hName = g.homeCompetitor?.name || "";
    const aName = g.awayCompetitor?.name || "";
    const matchDirect = teamSimilarity(team1, hName) && teamSimilarity(team2, aName);
    const matchSwapped = teamSimilarity(team1, aName) && teamSimilarity(team2, hName);
    if (matchDirect || matchSwapped) {
      return Number(g.id);
    }
  }

  // 2. Fallback: Search 365Scores API for the first team and find a game where BOTH teams match within 36 hours of now
  const nowMs = Date.now();
  for (const queryTeam of [team1, team2].filter(Boolean)) {
    try {
      const searchRes = await fetch365Get(`${BASE_365_URL}/search/`, {
        params: {
          ...DEFAULT_PARAMS,
          query: queryTeam.trim(),
        },
        headers: HEADERS_365,
        timeout: 6000,
      });

      const competitors = Array.isArray(searchRes.data?.competitors)
        ? searchRes.data.competitors.filter((c: any) => c.sportId === 1)
        : [];
      if (competitors.length > 0) {
        const compId = competitors[0].id;
        const gamesRes = await fetch365Get(`${BASE_365_URL}/games/`, {
          params: {
            ...DEFAULT_PARAMS,
            competitors: compId,
          },
          headers: HEADERS_365,
          timeout: 6000,
        });
        const compGames = Array.isArray(gamesRes.data?.games) ? gamesRes.data.games : [];
        for (const cg of compGames) {
          const hName = cg.homeCompetitor?.name || "";
          const aName = cg.awayCompetitor?.name || "";
          const bothMatch =
            (teamSimilarity(team1, hName) && teamSimilarity(team2, aName)) ||
            (teamSimilarity(team1, aName) && teamSimilarity(team2, hName));
          if (bothMatch) {
            const startMs = cg.startTime ? new Date(cg.startTime).getTime() : nowMs;
            if (Math.abs(nowMs - startMs) <= 36 * 3600 * 1000) {
              return Number(cg.id);
            }
          }
        }
      }
    } catch {
      // ignore search error and continue
    }
  }

  return null;
}

interface MemberLookupEntry {
  memberId: number;
  athleteId: number;
  name: string;
  shortName: string;
  jerseyNumber: number;
  competitorId: number;
  age?: number;
  height?: number;
  nationalityId?: number;
  nationalityName?: string;
  positionName?: string;
  formationPositionName?: string;
}

function parseLineup(
  competitor: any,
  events: any[],
  memberByIdMap: Map<number, MemberLookupEntry>,
  memberByAthleteIdMap: Map<number, MemberLookupEntry>,
  countryById: Map<number, string>,
  squadAthletesForTeam: any[]
): TeamLineup365 | undefined {
  const rawLineups = competitor?.lineups;
  if (!rawLineups || !Array.isArray(rawLineups.members) || rawLineups.members.length === 0) {
    return undefined;
  }

  // Do not display unconfirmed/speculative pre-match lineups ("ليس مؤكد") as fake official lineups
  const rawLineupStatus = String(rawLineups.status || "").trim();
  if (
    rawLineupStatus === "ليس مؤكد" ||
    rawLineupStatus.includes("غير مؤكد") ||
    rawLineupStatus.toLowerCase().includes("unconfirmed")
  ) {
    return undefined;
  }

  // Build a team-scoped squad map so players from the opposing team or placeholder ID 10649 never collide
  const teamSquadByAthleteId = new Map<number, any>();
  if (Array.isArray(squadAthletesForTeam)) {
    for (const a of squadAthletesForTeam) {
      const aid = Number(a.id || a.athleteId || 0);
      if (aid > 0 && aid !== 10649) {
        teamSquadByAthleteId.set(aid, a);
      }
    }
  }

  const starters: Player365[] = [];
  const substitutes: Player365[] = [];
  const missing: Player365[] = [];
  let coach: TeamLineup365["coach"] | undefined;

  for (const m of rawLineups.members) {
    const memberId = Number(m.id || 0);
    const rawAthleteId = Number(m.athleteId || 0);
    const memberInfo =
      (memberId > 0 ? memberByIdMap.get(memberId) : undefined) ||
      (rawAthleteId > 0 && rawAthleteId !== 10649 ? memberByAthleteIdMap.get(rawAthleteId) : undefined);
    const athleteId = Number(memberInfo?.athleteId || rawAthleteId || 0);
    const sqInfo =
      athleteId > 0 && athleteId !== 10649 ? teamSquadByAthleteId.get(athleteId) : undefined;

    const natId = Number(sqInfo?.nationalityId || m.nationalId || memberInfo?.nationalityId || 0);
    const natName = countryById.get(natId) || memberInfo?.nationalityName || "";
    const photo = getAthletePhoto(athleteId);
    const posId = Number(m.position?.id ?? sqInfo?.position?.id ?? -1);
    const status = Number(m.status || 0);

    const resolvedName =
      memberInfo?.name ||
      m.name ||
      sqInfo?.name ||
      memberInfo?.shortName ||
      m.shortName ||
      sqInfo?.shortName ||
      "";
    const resolvedShortName =
      memberInfo?.shortName ||
      m.shortName ||
      sqInfo?.shortName ||
      resolvedName;
    const resolvedJersey = Number(
      memberInfo?.jerseyNumber ??
        m.jerseyNumber ??
        m.jerseyNum ??
        sqInfo?.jerseyNum ??
        sqInfo?.jerseyNumber ??
        0
    );

    // Check if manager/coach (status === 4 or position.id === 0 or 10)
    if (
      status === 4 ||
      posId === 0 ||
      posId === 10 ||
      m.statusText === "Management" ||
      m.position?.name === "الإدارة" ||
      m.position?.name === "مدير فني" ||
      m.position?.name?.toLowerCase().includes("coach") ||
      m.position?.name?.toLowerCase().includes("manager")
    ) {
      coach = {
        id: memberId || athleteId,
        athleteId,
        name: resolvedName || "المدير الفني",
        photo,
        age: sqInfo?.age ? Number(sqInfo?.age) : undefined,
        nationality: natName || undefined,
        countryFlag: getCountryFlag(natId) || undefined,
      };
      continue;
    }

    // Extract player detailed stats from m.stats
    const detailedStats: PlayerStatEntry365[] = Array.isArray(m.stats)
      ? m.stats
          .filter((s: any) => s && s.name && s.value !== undefined)
          .map((s: any) => ({
            type: Number(s.type || 0),
            name: String(s.name || s.shortName || ""),
            shortName: s.shortName ? String(s.shortName) : undefined,
            value: String(s.value ?? ""),
            categoryId: s.categoryId ? Number(s.categoryId) : undefined,
            isTop: Boolean(s.isTop),
          }))
      : [];

    // Compute player match events accurately without double-counting
    let goalsFromStats = 0;
    let assistsFromStats = 0;
    let goalsFromMemberEvents = 0;
    let yellowFromMemberEvents = 0;
    let redFromMemberEvents = 0;
    let goalsFromGameEvents = 0;
    let assistsFromGameEvents = 0;
    let yellowFromGameEvents = 0;
    let redFromGameEvents = 0;
    let minutesPlayed: string | undefined;
    let substitutedOutMinute: string | undefined;
    let substitutedInMinute: string | undefined;
    let replacedBy: string | undefined;

    for (const st of detailedStats) {
      if (st.type === 27 || st.name === "الأهداف") {
        const gNum = parseInt(st.value, 10);
        if (!isNaN(gNum) && gNum > goalsFromStats) goalsFromStats = gNum;
      } else if (st.type === 26 || st.name === "صناعة") {
        const aNum = parseInt(st.value, 10);
        if (!isNaN(aNum) && aNum > assistsFromStats) assistsFromStats = aNum;
      } else if (st.type === 30 || st.name === "الدقائق") {
        minutesPlayed = st.value;
      }
    }

    if (Array.isArray(m.events)) {
      for (const ev of m.events) {
        const tId = Number(ev.typeId || ev.eventType?.id || 0);
        const subId = Number(ev.subTypeId || ev.eventType?.subTypeId || 0);
        if (tId === 1 && subId !== 2) goalsFromMemberEvents++;
        else if (tId === 2) yellowFromMemberEvents++;
        else if (tId === 3 || tId === 4) redFromMemberEvents++;
      }
    }

    // Cross-reference game events strictly using memberId first
    if (Array.isArray(events)) {
      for (const gev of events) {
        const mainPlayerId = Number(gev.playerId || 0);
        const extraPlayers = Array.isArray(gev.extraPlayers)
          ? gev.extraPlayers.map((x: any) => Number(x))
          : [];
        const mainType = Number(gev.eventType?.id || 0);
        const subType = Number(gev.eventType?.subTypeId || 0);
        const subTypeName = String(gev.eventType?.subTypeName || "");
        const isOwnGoal = subType === 2 || subTypeName.includes("ذاتي") || subTypeName.includes("عكسي");
        const minStr = gev.gameTimeDisplay || (gev.gameTime ? `${gev.gameTime}'` : "");

        const isMainPlayer =
          memberId > 0
            ? mainPlayerId === memberId
            : athleteId > 0 && athleteId !== 10649 && mainPlayerId === athleteId;
        const isExtraPlayer =
          memberId > 0
            ? extraPlayers.includes(memberId)
            : athleteId > 0 && athleteId !== 10649 && extraPlayers.includes(athleteId);

        if (isMainPlayer) {
          if (mainType === 1 && !isOwnGoal) goalsFromGameEvents++;
          if (mainType === 2) yellowFromGameEvents++;
          if (mainType === 3 || mainType === 4) redFromGameEvents++;
          if (mainType === 1000) {
            substitutedInMinute = minStr;
            if (extraPlayers[0]) {
              const outMem = memberByIdMap.get(extraPlayers[0]);
              if (outMem?.name) replacedBy = outMem.name;
            }
          }
        }
        if (isExtraPlayer) {
          if (mainType === 1) assistsFromGameEvents++;
          if (mainType === 1000) {
            substitutedOutMinute = minStr;
            const inMem = memberByIdMap.get(mainPlayerId);
            if (inMem?.name) replacedBy = inMem.name;
          }
        }
      }
    }

    const goals = Math.max(goalsFromStats, goalsFromMemberEvents, goalsFromGameEvents);
    const assists = Math.max(assistsFromStats, assistsFromGameEvents);
    const yellowCards = Math.max(yellowFromMemberEvents, yellowFromGameEvents);
    const redCards = Math.max(redFromMemberEvents, redFromGameEvents);

    const posName = m.position?.name || sqInfo?.position?.name || "";
    const formPosName =
      m.formation?.name ||
      m.formationPosition?.name ||
      sqInfo?.formationPosition?.name ||
      posName ||
      "";
    const injuryReason =
      m.injury?.reason ||
      m.suspension?.reason ||
      m.injury?.type ||
      (status === 3 ? m.statusText : "") ||
      "";
    const expectedReturn = m.injury?.expectedReturn || "";

    // If detailedStats is empty (e.g., before match kickoff), populate profile bio stats
    if (detailedStats.length === 0) {
      if (formPosName) detailedStats.push({ type: 903, name: "المركز التكتيكي", value: formPosName });
      if (sqInfo?.age) detailedStats.push({ type: 901, name: "العمر", value: `${sqInfo.age} سنة` });
      if (sqInfo?.height) detailedStats.push({ type: 902, name: "الطول", value: `${sqInfo.height} سم` });
      if (natName) detailedStats.push({ type: 904, name: "الجنسية", value: natName });
    }

    const playerObj: Player365 = {
      id: memberId || athleteId,
      athleteId,
      name: resolvedName || `لاعب #${resolvedJersey || ""}`.trim(),
      shortName: resolvedShortName || resolvedName || `#${resolvedJersey || ""}`,
      jerseyNum: resolvedJersey,
      positionName: posName,
      formationPositionName: formPosName,
      status,
      statusText: m.statusText || "",
      injuryType: injuryReason,
      expectedReturn: expectedReturn || undefined,
      ranking: typeof m.ranking === "number" && m.ranking > 0 ? Number(m.ranking.toFixed(1)) : 0,
      photo,
      age: sqInfo?.age ? Number(sqInfo?.age) : undefined,
      height: sqInfo?.height ? Number(sqInfo?.height) : undefined,
      nationality: natName || undefined,
      countryFlag: getCountryFlag(natId) || undefined,
      heatMap: m.heatMap ? String(m.heatMap) : undefined,
      yardFormation: m.yardFormation
        ? {
            line: Number(m.yardFormation.line || 1),
            fieldPosition: Number(m.yardFormation.fieldPosition || 1),
            fieldLine: Number(m.yardFormation.fieldLine || 50),
            fieldSide: Number(m.yardFormation.fieldSide || 50),
          }
        : undefined,
      stats: {
        goals,
        assists,
        yellowCards,
        redCards,
        minutesPlayed,
        substitutedOutMinute,
        substitutedInMinute,
        replacedBy,
      },
      detailedStats,
    };

    if (status === 1) {
      starters.push(playerObj);
    } else if (status === 2) {
      substitutes.push(playerObj);
    } else if (status === 3 || m.injury || m.suspension) {
      missing.push(playerObj);
    }
  }

  // If there are no starting players on the pitch (e.g. only manager was listed), return undefined
  if (starters.length === 0) {
    return undefined;
  }

  // Fallback coach from squad if not present in lineups.members
  if (!coach && Array.isArray(squadAthletesForTeam)) {
    const sqCoach = squadAthletesForTeam.find(
      (a: any) => Number(a.position?.id ?? -1) === 0 || Number(a.position?.id ?? -1) === 10
    );
    if (sqCoach) {
      const cid = Number(sqCoach.id || 0);
      const natId = Number(sqCoach.nationalityId || 0);
      coach = {
        id: cid,
        athleteId: cid,
        name: sqCoach.name || sqCoach.shortName || "المدير الفني",
        photo: getAthletePhoto(cid),
        age: sqCoach.age ? Number(sqCoach.age) : undefined,
        nationality: countryById.get(natId) || undefined,
        countryFlag: getCountryFlag(natId) || undefined,
      };
    }
  }

  // Sort starters by yardFormation line & fieldPosition
  starters.sort((a, b) => {
    const lineA = a.yardFormation?.line ?? 99;
    const lineB = b.yardFormation?.line ?? 99;
    if (lineA !== lineB) return lineA - lineB;
    return (a.yardFormation?.fieldPosition ?? 0) - (b.yardFormation?.fieldPosition ?? 0);
  });

  return {
    status: "التشكيلة الرسمية المؤكدة ✓",
    formation: rawLineups.formation || "4-3-3",
    starters,
    substitutes,
    missing,
    coach,
  };
}

export async function fetchMatchCenter365(gameId: number): Promise<MatchCenter365Data | null> {
  if (!gameId || isNaN(gameId)) return null;

  const now = Date.now();
  const cached = gameCache.get(gameId);
  if (cached && now - cached.ts < GAME_CACHE_TTL_MS) {
    return cached.data;
  }

  try {
    const [gameRes, statsRes] = await Promise.all([
      fetch365Get(`${BASE_365_URL}/game/`, {
        params: {
          ...DEFAULT_PARAMS,
          gameId,
        },
        headers: HEADERS_365,
        timeout: 8000,
      }),
      fetch365Get(`${BASE_365_URL}/game/stats/`, {
        params: {
          ...DEFAULT_PARAMS,
          games: gameId,
        },
        headers: HEADERS_365,
        timeout: 8000,
      }).catch(() => ({ data: {} })),
    ]);

    const g = gameRes.data?.game;
    if (!g) return null;

    const home = g.homeCompetitor || {};
    const away = g.awayCompetitor || {};
    const homeId = Number(home.id || 0);
    const awayId = Number(away.id || 0);

    // Fetch both teams' full squads in parallel to enrich player age, height, and nationality
    const squadsRes =
      homeId || awayId
        ? await fetch365Get(`${BASE_365_URL}/squads/`, {
            params: {
              ...DEFAULT_PARAMS,
              competitors: [homeId, awayId].filter(Boolean).join(","),
            },
            headers: HEADERS_365,
            timeout: 6500,
          }).catch(() => ({ data: {} }))
        : { data: {} };

    const countryById = new Map<number, string>();
    const registerCountries = (countriesArr: any[]) => {
      if (!Array.isArray(countriesArr)) return;
      for (const c of countriesArr) {
        if (c && c.id && c.name) {
          countryById.set(Number(c.id), String(c.name));
        }
      }
    };
    registerCountries(gameRes.data?.countries);
    registerCountries(statsRes.data?.countries);
    registerCountries(squadsRes.data?.countries);

    const squadByAthleteId = new Map<number, any>();
    const homeSquadAthletes: any[] = [];
    const awaySquadAthletes: any[] = [];

    if (Array.isArray(squadsRes.data?.squads)) {
      for (const sq of squadsRes.data.squads) {
        const compId = Number(sq.competitorId || 0);
        const athletes = Array.isArray(sq.athletes) ? sq.athletes : [];
        for (const a of athletes) {
          const aid = Number(a.id || a.athleteId || 0);
          if (aid > 0 && aid !== 10649) {
            squadByAthleteId.set(aid, a);
          }
          if (compId === homeId) homeSquadAthletes.push(a);
          else if (compId === awayId) awaySquadAthletes.push(a);
        }
      }
    }

    // Separate memberByIdMap (keyed strictly by member.id) from memberByAthleteIdMap (keyed by non-placeholder athleteId)
    const memberByIdMap = new Map<number, MemberLookupEntry>();
    const memberByAthleteIdMap = new Map<number, MemberLookupEntry>();
    if (Array.isArray(g.members)) {
      for (const m of g.members) {
        const memberId = Number(m.id || 0);
        const rawAthleteId = Number(m.athleteId || 0);
        const athleteId = rawAthleteId > 0 ? rawAthleteId : memberId;
        const sqInfo =
          rawAthleteId > 0 && rawAthleteId !== 10649 ? squadByAthleteId.get(rawAthleteId) : undefined;
        const natId = Number(sqInfo?.nationalityId || m.nationalId || 0);
        const entry: MemberLookupEntry = {
          memberId,
          athleteId,
          name: m.name || m.shortName || sqInfo?.name || "",
          shortName: m.shortName || m.name || sqInfo?.shortName || "",
          jerseyNumber: Number(m.jerseyNumber ?? m.jerseyNum ?? sqInfo?.jerseyNum ?? 0),
          competitorId: Number(m.competitorId || 0),
          age: sqInfo?.age ? Number(sqInfo?.age) : undefined,
          height: sqInfo?.height ? Number(sqInfo?.height) : undefined,
          nationalityId: natId || undefined,
          nationalityName: countryById.get(natId) || undefined,
          positionName: sqInfo?.position?.name || undefined,
          formationPositionName: sqInfo?.formationPosition?.name || undefined,
        };
        if (memberId > 0) memberByIdMap.set(memberId, entry);
        if (rawAthleteId > 0 && rawAthleteId !== 10649) {
          memberByAthleteIdMap.set(rawAthleteId, entry);
        }
      }
    }

    const rawEvents = Array.isArray(g.events) ? g.events : [];
    const parsedEvents: MatchEvent365[] = [];

    for (let i = 0; i < rawEvents.length; i++) {
      const ev = rawEvents[i];
      const compId = Number(ev.competitorId || 0);
      const teamSide: "home" | "away" = compId === awayId ? "away" : "home";
      const typeId = Number(ev.eventType?.id || 0);
      const subTypeId = Number(ev.eventType?.subTypeId || 0);
      const typeName = String(ev.eventType?.name || "");
      const subTypeName = String(ev.eventType?.subTypeName || "");

      let icon: MatchEvent365["icon"] = "other";
      if (typeId === 1) {
        if (
          subTypeId === 2 ||
          subTypeName.includes("ذاتي") ||
          subTypeName.includes("عكسي") ||
          typeName.includes("ذاتي") ||
          typeName.includes("عكسي")
        ) {
          icon = "own_goal";
        } else if (
          subTypeId === 3 ||
          subTypeName.includes("جزاء") ||
          typeName.includes("جزاء")
        ) {
          icon = "penalty";
        } else {
          icon = "goal";
        }
      } else if (typeId === 2) {
        icon = "yellow_card";
      } else if (typeId === 3 || typeId === 4) {
        icon = "red_card";
      } else if (typeId === 1000) {
        icon = "substitution";
      } else if (typeName.includes("فيديو") || typeName.includes("VAR") || subTypeName.includes("VAR")) {
        icon = "var";
      }

      const mainPlayerId = Number(ev.playerId || 0);
      const mainPlayer =
        memberByIdMap.get(mainPlayerId) ||
        (mainPlayerId !== 10649 ? memberByAthleteIdMap.get(mainPlayerId) : undefined);
      const mainAthleteId = Number(mainPlayer?.athleteId || 0);

      const extraIds = Array.isArray(ev.extraPlayers) ? ev.extraPlayers : [];
      const firstExtraId = extraIds.length > 0 ? Number(extraIds[0]) : 0;
      const secondaryPlayer =
        firstExtraId > 0
          ? memberByIdMap.get(firstExtraId) ||
            (firstExtraId !== 10649 ? memberByAthleteIdMap.get(firstExtraId) : undefined)
          : undefined;
      const secondaryAthleteId = secondaryPlayer ? Number(secondaryPlayer.athleteId || 0) : 0;

      const minute = ev.gameTimeDisplay || (ev.gameTime ? `${ev.gameTime}'` : "");
      const addedTime = ev.addedTime ? `+${ev.addedTime}` : undefined;

      parsedEvents.push({
        id: `${ev.order || i}_${mainPlayerId}_${typeId}`,
        minute,
        addedTime,
        teamSide,
        typeId,
        typeName,
        icon,
        playerName: mainPlayer?.name || ev.playerName || "لاعب",
        playerPhoto: getAthletePhoto(mainAthleteId),
        secondaryPlayerName: secondaryPlayer?.name || "",
        secondaryPlayerPhoto: secondaryAthleteId ? getAthletePhoto(secondaryAthleteId) : undefined,
        description: subTypeName || typeName,
      });
    }

    // Parse Statistics from statsRes or g.statistics
    const rawStats = Array.isArray(statsRes.data?.statistics)
      ? statsRes.data.statistics
      : Array.isArray(g.statistics)
      ? g.statistics
      : [];

    const statsMap = new Map<string, { home?: any; away?: any; meta: any }>();
    for (const st of rawStats) {
      const key = `${st.id}_${st.name}`;
      const entry = statsMap.get(key) || { meta: st };
      if (Number(st.competitorId) === homeId) {
        entry.home = st;
      } else if (Number(st.competitorId) === awayId) {
        entry.away = st;
      }
      statsMap.set(key, entry);
    }

    const parsedStats: StatItem365[] = [];
    for (const [, entry] of statsMap.entries()) {
      if (!entry.home && !entry.away) continue;
      const hVal = String(entry.home?.value ?? "0");
      const aVal = String(entry.away?.value ?? "0");
      const hPct = Math.round((Number(entry.home?.valuePercentage ?? 0.5) || 0) * 100);
      const aPct = Math.round((Number(entry.away?.valuePercentage ?? 0.5) || 0) * 100);

      parsedStats.push({
        id: Number(entry.meta.id || 0),
        name: entry.meta.name || "",
        categoryName: entry.meta.categoryName || "عام",
        homeValue: hVal,
        awayValue: aVal,
        homePct: hPct + aPct === 0 ? 50 : hPct,
        awayPct: hPct + aPct === 0 ? 50 : aPct,
        isPrimary: Boolean(entry.meta.isPrimary),
      });
    }

    // Sort stats so primary stats come first
    parsedStats.sort((a, b) => (a.isPrimary === b.isPrimary ? 0 : a.isPrimary ? -1 : 1));

    // Parse Top Performers (include both name and categoryName + statName/statValue for full frontend compatibility)
    const topPerformers: any[] = [];
    if (Array.isArray(g.topPerformers?.categories)) {
      const mapPerformer = (p: any) => {
        if (!p) return undefined;
        const pId = Number(p.id || 0);
        const pAid = Number(p.athleteId || 0);
        const mem =
          (pId > 0 ? memberByIdMap.get(pId) : undefined) ||
          (pAid > 0 && pAid !== 10649 ? memberByAthleteIdMap.get(pAid) : undefined);
        const aid = Number(pAid || mem?.athleteId || 0);
        const mappedStats = Array.isArray(p.stats)
          ? p.stats.map((s: any) => ({
              name: String(s.name || s.shortName || ""),
              value: String(s.value ?? ""),
            }))
          : [];
        const primaryStat = mappedStats[0] || { name: "التقييم", value: p.ranking ? String(p.ranking) : "" };
        const pos = p.positionName || p.formationPosition?.name || mem?.formationPositionName || "";
        return {
          id: Number(p.id || aid),
          athleteId: aid,
          name: p.name || mem?.name || p.shortName || "",
          shortName: p.shortName || mem?.shortName || p.name || "",
          positionName: pos,
          position: pos,
          ranking: typeof p.ranking === "number" && p.ranking > 0 ? Number(p.ranking.toFixed(1)) : 0,
          photo: getAthletePhoto(aid),
          statName: primaryStat.name,
          statValue: primaryStat.value,
          stats: mappedStats,
        };
      };
      for (const cat of g.topPerformers.categories) {
        if (!cat?.name) continue;
        topPerformers.push({
          name: String(cat.name),
          categoryName: String(cat.name),
          homePlayer: mapPerformer(cat.homePlayer),
          awayPlayer: mapPerformer(cat.awayPlayer),
        });
      }
    }

    // Half-time score from g.stages
    let halfTimeScore: string | undefined;
    if (Array.isArray(g.stages)) {
      const htStage = g.stages.find((s: any) => Number(s.id) === 7 || String(s.name || "").includes("شوط"));
      if (
        htStage &&
        typeof htStage.homeCompetitorScore === "number" &&
        typeof htStage.awayCompetitorScore === "number"
      ) {
        halfTimeScore = `${htStage.homeCompetitorScore} - ${htStage.awayCompetitorScore}`;
      }
    }

    // Actual play time
    let actualPlayTime: MatchCenter365Data["actualPlayTime"];
    if (g.actualPlayTime?.actualTime?.name) {
      actualPlayTime = {
        title: g.actualPlayTime.title || "صافي وقت اللعب الفعلي",
        actualTimeName: g.actualPlayTime.actualTime.name || "",
        totalTimeName: g.actualPlayTime.totalTime?.name || "",
      };
    }

    // Parse predictions (Who will win?)
    let predictions: MatchCenter365Data["predictions"];
    const predObj = g.promotedPredictions?.predictions?.[0];
    const voting = predObj?.voting || predObj;
    if (voting && Array.isArray(voting.options) && voting.options.length > 0) {
      const totalVotes = Number(voting.totalVotes || 0);
      let homeVotes = 0;
      let drawVotes = 0;
      let awayVotes = 0;
      let homePct = 0;
      let drawPct = 0;
      let awayPct = 0;

      for (const opt of voting.options) {
        const num = Number(opt.num || 0);
        const count = Number(opt.vote?.count || 0);
        const pct = Math.round(Number(opt.vote?.percentage || 0));
        if (num === 1) {
          homeVotes = count;
          homePct = pct;
        } else if (num === 2) {
          drawVotes = count;
          drawPct = pct;
        } else if (num === 3) {
          awayVotes = count;
          awayPct = pct;
        }
      }

      predictions = {
        totalVotes,
        homePct,
        drawPct,
        awayPct,
        homeVotes,
        drawVotes,
        awayVotes,
      };
    }

    const tvChannels = Array.isArray(g.tvNetworks)
      ? g.tvNetworks.map((t: any) => t.name).filter(Boolean)
      : [];

    const official = Array.isArray(g.officials) && g.officials.length > 0 ? g.officials[0] : null;

    const statusGroup = Number(g.statusGroup || 0);
    // 365Scores statusGroup: 2 = Upcoming, 3 = Live, 4 = Finished
    const isLive = statusGroup === 3;
    const isFinished = statusGroup === 4;
    const compId = Number(g.competitionId || 0);
    const compName = g.competitionDisplayName || "";

    const result: MatchCenter365Data = {
      gameId: Number(g.id),
      competitionId: compId,
      competitionName: compName,
      competitionLogo: resolveCompetitionLogo(compId, compName),
      stageName: g.stageName || "",
      roundName: g.roundName || "",
      startTime: g.startTime || "",
      statusText: g.statusText || "",
      gameTimeDisplay: g.gameTimeDisplay || "",
      halfTimeScore,
      actualPlayTime,
      isLive,
      isFinished,
      homeTeam: {
        id: homeId,
        name: home.name || "",
        logo: getCompetitorLogo(homeId),
        score: typeof home.score === "number" && home.score >= 0 ? home.score : 0,
        color: home.color || "#ef4444",
        redCards: Number(home.redCards || 0),
        lineup: parseLineup(
          home,
          rawEvents,
          memberByIdMap,
          memberByAthleteIdMap,
          countryById,
          homeSquadAthletes
        ),
      },
      awayTeam: {
        id: awayId,
        name: away.name || "",
        logo: getCompetitorLogo(awayId),
        score: typeof away.score === "number" && away.score >= 0 ? away.score : 0,
        color: away.color || "#3b82f6",
        redCards: Number(away.redCards || 0),
        lineup: parseLineup(
          away,
          rawEvents,
          memberByIdMap,
          memberByAthleteIdMap,
          countryById,
          awaySquadAthletes
        ),
      },
      venue: g.venue
        ? {
            name: g.venue.name || "",
            city: g.venue.cityName || "",
            capacity: g.venue.capacity ? Number(g.venue.capacity) : undefined,
          }
        : undefined,
      referee: official
        ? {
            name: official.name || "",
            country: official.countryName || countryById.get(Number(official.countryId || 0)) || "",
          }
        : undefined,
      tvChannels,
      winDescription: g.winDescription || "",
      events: parsedEvents,
      stats: parsedStats,
      topPerformers: topPerformers.length > 0 ? topPerformers : undefined,
      predictions,
    };

    gameCache.set(gameId, { data: result, ts: now });
    return result;
  } catch (err) {
    console.error("fetchMatchCenter365 error:", err);
    return null;
  }
}

function cleanRawMatchTime(rawTime: any): string {
  const str = String(rawTime || "")
    .replace(/[()]/g, "")
    .replace(/اليوم\s*-?\s*/g, "")
    .replace(/مباشر\s*الآن|مباشر/g, "")
    .trim();
  return str || "اليوم";
}

export function resolveSmartChannelForGame365(g: any, index: number = 0): {
  channelId: string;
  channelName: string;
} {
  const compName = String(g.competitionDisplayName || "").toLowerCase();
  const tvList: string[] = Array.isArray(g.tvNetworks)
    ? g.tvNetworks.map((t: any) => String(t?.name || "")).filter(Boolean)
    : [];
  const tvJoined = tvList.join(" ").toLowerCase();

  if (
    compName.includes("سعودي") ||
    compName.includes("روشن") ||
    compName.includes("خادم الحرمين") ||
    tvJoined.includes("ssc") ||
    tvJoined.includes("ثمانية") ||
    tvJoined.includes("thmanyah")
  ) {
    return { channelId: "live_tv_ssc1", channelName: "SSC 1 HD / ثمانية" };
  }

  if (compName.includes("مصري") || tvJoined.includes("on time") || tvJoined.includes("اون تايم")) {
    return { channelId: "live_tv_ontime1", channelName: "ON Time Sports 1 HD" };
  }

  if (compName.includes("قطر") || compName.includes("كأس آسيا") || tvJoined.includes("kass") || tvJoined.includes("الكاس")) {
    return { channelId: "live_tv_alkass1", channelName: "الكأس 1 HD" };
  }

  if (compName.includes("إمارات") || compName.includes("امارات") || tvJoined.includes("abu dhabi") || tvJoined.includes("أبوظبي")) {
    return { channelId: "live_tv_adsport1", channelName: "أبوظبي الرياضية 1 HD" };
  }

  // Check if tvList mentions a specific beIN Sports channel number (e.g. beIN Sports HD 1..6)
  const beinMatch = tvJoined.match(/bein.*?(?:hd|sports|سبورت)?\s*([1-6])/i);
  if (beinMatch && beinMatch[1]) {
    const num = beinMatch[1];
    return {
      channelId: `live_tv_beinsport${num}`,
      channelName: `beIN SPORTS ${num} HD`,
    };
  }

  const slot = (index % 4) + 1;
  return {
    channelId: `live_tv_beinsport${slot}`,
    channelName: tvList[0] || `beIN SPORTS ${slot} HD`,
  };
}

function getCompetitionPriorityScore(compName: string): number {
  const c = String(compName || "").toLowerCase();
  if (c.includes("أبطال أوروبا") || c.includes("دوري الأبطال")) return 1;
  if (c.includes("كأس العالم") || c.includes("أمم أوروبا") || c.includes("أمم أفريقيا") || c.includes("كأس آسيا")) return 2;
  if (c.includes("الإنجليزي") || c.includes("الاسباني") || c.includes("الإسباني")) return 3;
  if (c.includes("السعودي") || c.includes("روشن") || c.includes("أبطال آسيا")) return 4;
  if (c.includes("الإيطالي") || c.includes("الألماني") || c.includes("الفرنسي")) return 5;
  if (c.includes("الأوروبي") || c.includes("المؤتمر") || c.includes("أبطال أفريقيا")) return 6;
  if (c.includes("المصري") || c.includes("المغربي") || c.includes("الجزائري") || c.includes("التونسي") || c.includes("القطري") || c.includes("الإماراتي")) return 7;
  return 20;
}

function formatChannelIdToReadableName(channelId: string): string {
  const id = String(channelId || "").trim().toLowerCase();
  if (!id) return "";
  const beinM = id.match(/beinsport\s*(\d+)/i);
  if (beinM) return `beIN SPORTS ${beinM[1]} HD`;
  const sscM = id.match(/ssc\s*(\d+)/i);
  if (sscM) return `SSC ${sscM[1]} HD`;
  const alkassM = id.match(/alkass\s*(\d+)/i);
  if (alkassM) return `الكأس ${alkassM[1]} HD`;
  const adM = id.match(/adsport\s*(\d+)/i);
  if (adM) return `أبوظبي الرياضية ${adM[1]} HD`;
  if (id.includes("ontime")) return "ON Time Sports 1 HD";
  return id.replace(/^live_tv_/i, "").replace(/_/g, " ").toUpperCase();
}

export interface NormalizedMatchChannel {
  channelId: string;
  channelName: string;
  commentator: string;
  url: string;
}

function normalizeMatchChannelsList(
  rawMatch: any,
  matchedGame: any | null,
  idx: number
): {
  channelId: string;
  channelName: string;
  commentator: string;
  channels: NormalizedMatchChannel[];
} {
  const smartFallback = matchedGame
    ? resolveSmartChannelForGame365(matchedGame, idx)
    : { channelId: "", channelName: "" };

  const rawComm = String(
    rawMatch.commentator || rawMatch.commenter || rawMatch.voice || ""
  ).trim();
  const rawUrl = String(rawMatch.url || "").trim();

  if (Array.isArray(rawMatch.channels) && rawMatch.channels.length > 0) {
    const cleaned = rawMatch.channels
      .map((c: any, cIdx: number) => {
        const cId = String(c?.channelId || c?.id || rawMatch.channelId || smartFallback.channelId || "").trim();
        const cName = String(
          c?.channelName ||
            c?.name ||
            formatChannelIdToReadableName(cId) ||
            smartFallback.channelName ||
            `القناة ${cIdx + 1}`
        ).trim();
        const cComm = String(c?.commentator || c?.commenter || rawComm || "").trim();
        const cUrl = String(c?.url || rawUrl || "").trim();
        return { channelId: cId, channelName: cName, commentator: cComm, url: cUrl };
      })
      .filter((c: NormalizedMatchChannel) => Boolean(c.channelId || c.url || c.channelName));

    if (cleaned.length > 0) {
      return {
        channelId: cleaned[0].channelId,
        channelName: cleaned[0].channelName,
        commentator: cleaned[0].commentator || rawComm,
        channels: cleaned,
      };
    }
  }

  const chId = String(rawMatch.channelId || smartFallback.channelId || "").trim();
  const chName = String(
    rawMatch.channelName ||
      rawMatch.channel_name ||
      formatChannelIdToReadableName(chId) ||
      smartFallback.channelName ||
      "beIN SPORTS HD"
  ).trim();

  const singleList: NormalizedMatchChannel[] =
    chId || rawUrl
      ? [{ channelId: chId, channelName: chName, commentator: rawComm, url: rawUrl }]
      : [];

  return {
    channelId: chId,
    channelName: chName,
    commentator: rawComm,
    channels: singleList,
  };
}

export function format365GameToMatchItem(g: any, idx: number = 0, nowMs: number = Date.now()) {
  const statusGroup = Number(g.statusGroup || 0);
  const isLive = statusGroup === 3;
  const isFinished = statusGroup === 4;
  const homeComp = g.homeCompetitor || {};
  const awayComp = g.awayCompetitor || {};
  const hScore =
    (isLive || isFinished) && typeof homeComp.score === "number" && homeComp.score >= 0
      ? String(homeComp.score)
      : "-";
  const aScore =
    (isLive || isFinished) && typeof awayComp.score === "number" && awayComp.score >= 0
      ? String(awayComp.score)
      : "-";

  const chInfo = resolveSmartChannelForGame365(g, idx);
  const tvChannels365: string[] = Array.isArray(g.tvNetworks)
    ? g.tvNetworks.map((t: any) => String(t?.name || "").trim()).filter(Boolean)
    : [];
  const formattedTime = formatRiyadhTime12h(g.startTime) || "اليوم";
  const statusText = isLive
    ? g.statusText || "مباشر"
    : isFinished
    ? g.statusText || "انتهت"
    : "لم تبدأ";

  const homeLogo = homeComp.id ? getCompetitorLogo(Number(homeComp.id)) : "";
  const awayLogo = awayComp.id ? getCompetitorLogo(Number(awayComp.id)) : "";
  const compId = Number(g.competitionId || 0);
  const tournamentName = g.competitionDisplayName || "مباريات اليوم";
  const competitionLogo = resolveCompetitionLogo(compId, tournamentName);
  const startMs = g.startTime ? new Date(g.startTime).getTime() : 0;
  const isNearKickoff = startMs > 0 && startMs - nowMs <= 75 * 60 * 1000;
  const hasConfirmedLineups = Boolean(g.hasLineups) && (isLive || isFinished || isNearKickoff);
  const numericGameId = Number(g.id);

  return {
    id: `g365_${numericGameId}`,
    gameId: numericGameId,
    game365Id: numericGameId,
    competitionId: compId,
    competitionLogo,
    title: `${homeComp.name || "الفريق الأول"} × ${awayComp.name || "الفريق الثاني"}`,
    tournament: tournamentName,
    time: formattedTime,
    startTimeIso: g.startTime || "",
    channelId: chInfo.channelId,
    channelName: chInfo.channelName,
    commentator: "",
    tvChannels365,
    channels: [
      {
        channelId: chInfo.channelId,
        channelName: chInfo.channelName,
        commentator: "",
        url: "",
      },
    ],
    url: "",
    firstTeam: homeComp.name || "الفريق 1",
    firstTeamImage: homeLogo,
    firstTeamScore: hScore,
    secondTeam: awayComp.name || "الفريق 2",
    secondTeamImage: awayLogo,
    secondTeamScore: aScore,
    hasLineups365: hasConfirmedLineups,
    hasStats365: Boolean(g.hasStats),
    status365Text: statusText,
    gameTimeDisplay365: isLive ? g.gameTimeDisplay || g.statusText || "مباشر" : "",
    isLive365: isLive,
    isFinished365: isFinished,
    score365Home: hScore !== "-" ? hScore : null,
    score365Away: aScore !== "-" ? aScore : null,
    logo365Home: homeLogo,
    logo365Away: awayLogo,
  };
}

export async function buildMatchesForDateFrom365(rawDate?: string, limit: number = 80): Promise<any[]> {
  const games = await fetchScoresByDate365(rawDate);
  if (!games.length) return [];

  const sorted = [...games].sort((a: any, b: any) => {
    const aLive = Number(a.statusGroup) === 3 ? 0 : Number(a.statusGroup) === 2 ? 1 : 2;
    const bLive = Number(b.statusGroup) === 3 ? 0 : Number(b.statusGroup) === 2 ? 1 : 2;
    if (aLive !== bLive) return aLive - bLive;

    const aPrio = getCompetitionPriorityScore(a.competitionDisplayName || "");
    const bPrio = getCompetitionPriorityScore(b.competitionDisplayName || "");
    if (aPrio !== bPrio) return aPrio - bPrio;

    const aTime = a.startTime ? new Date(a.startTime).getTime() : 0;
    const bTime = b.startTime ? new Date(b.startTime).getTime() : 0;
    return aTime - bTime;
  });

  const nowMs = Date.now();
  return sorted.slice(0, limit).map((g, idx) => format365GameToMatchItem(g, idx, nowMs));
}

export async function buildTodayMatchesFrom365(): Promise<any[]> {
  return buildMatchesForDateFrom365(undefined, 45);
}

export async function enrichDramaLiveMatchesWith365(matches: any[]): Promise<any[]> {
  if (!Array.isArray(matches) || matches.length === 0) {
    return buildTodayMatchesFrom365();
  }
  try {
    const todayGames = await fetchAllScoresToday();
    const usedGameIds = new Set<number>();
    const nowMs = Date.now();

    const enriched = matches.map((m, idx) => {
      const t1 =
        (typeof m.firstTeam === "string" ? m.firstTeam : m.firstTeam?.name) ||
        m.homeTeam ||
        "";
      const t2 =
        (typeof m.secondTeam === "string" ? m.secondTeam : m.secondTeam?.name) ||
        m.awayTeam ||
        "";

      const fallbackTournament = m.tournament || m.competition || "مباريات اليوم";
      const baseChannelInfo = normalizeMatchChannelsList(m, null, idx);
      const sanitizedBase = {
        ...m,
        tournament: fallbackTournament,
        competitionLogo: resolveCompetitionLogo(Number(m.competitionId || 0), fallbackTournament),
        time: cleanRawMatchTime(m.time),
        channelId: baseChannelInfo.channelId,
        channelName: baseChannelInfo.channelName,
        commentator: baseChannelInfo.commentator,
        channels: baseChannelInfo.channels,
        firstTeamScore: "-",
        secondTeamScore: "-",
        isLive365: false,
        isFinished365: false,
        status365Text: "لم تبدأ",
        gameTimeDisplay365: "",
      };

      if (!t1 || !t2 || !todayGames.length) return sanitizedBase;

      let matchedGame: any = null;
      let isSwapped = false;

      for (const g of todayGames) {
        const hName = g.homeCompetitor?.name || "";
        const aName = g.awayCompetitor?.name || "";
        if (teamSimilarity(t1, hName) && teamSimilarity(t2, aName)) {
          matchedGame = g;
          isSwapped = false;
          break;
        }
        if (teamSimilarity(t1, aName) && teamSimilarity(t2, hName)) {
          matchedGame = g;
          isSwapped = true;
          break;
        }
      }

      if (!matchedGame) {
        return sanitizedBase;
      }

      usedGameIds.add(Number(matchedGame.id));

      const statusGroup = Number(matchedGame.statusGroup || 0);
      // 365Scores statusGroup: 2 = Not Started, 3 = Live, 4 = Finished
      const isLive = statusGroup === 3;
      const isFinished = statusGroup === 4;

      const homeComp = isSwapped ? matchedGame.awayCompetitor : matchedGame.homeCompetitor;
      const awayComp = isSwapped ? matchedGame.homeCompetitor : matchedGame.awayCompetitor;
      const hScore =
        (isLive || isFinished) && typeof homeComp?.score === "number" && homeComp.score >= 0
          ? String(homeComp.score)
          : "-";
      const aScore =
        (isLive || isFinished) && typeof awayComp?.score === "number" && awayComp.score >= 0
          ? String(awayComp.score)
          : "-";

      const exactRiyadhTime = formatRiyadhTime12h(matchedGame.startTime) || sanitizedBase.time;
      const logoHome = homeComp?.id ? getCompetitorLogo(Number(homeComp.id)) : "";
      const logoAway = awayComp?.id ? getCompetitorLogo(Number(awayComp.id)) : "";

      const statusText = isLive
        ? matchedGame.statusText || "مباشر"
        : isFinished
        ? matchedGame.statusText || "انتهت"
        : "لم تبدأ";

      const compId = Number(matchedGame.competitionId || 0);
      const tournamentName = matchedGame.competitionDisplayName || fallbackTournament;
      const competitionLogo = resolveCompetitionLogo(compId, tournamentName);
      const startMs = matchedGame.startTime ? new Date(matchedGame.startTime).getTime() : 0;
      const isNearKickoff = startMs > 0 && startMs - nowMs <= 75 * 60 * 1000;
      const hasConfirmedLineups =
        Boolean(matchedGame.hasLineups) && (isLive || isFinished || isNearKickoff);

      const matchedChannelInfo = normalizeMatchChannelsList(m, matchedGame, idx);
      const tvChannels365: string[] = Array.isArray(matchedGame.tvNetworks)
        ? matchedGame.tvNetworks.map((t: any) => String(t?.name || "").trim()).filter(Boolean)
        : [];

      return {
        ...sanitizedBase,
        gameId: Number(matchedGame.id),
        game365Id: Number(matchedGame.id),
        competitionId: compId,
        competitionLogo,
        tournament: tournamentName,
        time: exactRiyadhTime,
        startTimeIso: matchedGame.startTime || "",
        channelId: matchedChannelInfo.channelId,
        channelName: matchedChannelInfo.channelName,
        commentator: matchedChannelInfo.commentator,
        channels: matchedChannelInfo.channels,
        tvChannels365,
        hasLineups365: hasConfirmedLineups,
        hasStats365: Boolean(matchedGame.hasStats),
        status365Text: statusText,
        gameTimeDisplay365: isLive ? matchedGame.gameTimeDisplay || matchedGame.statusText || "مباشر" : "",
        isLive365: isLive,
        isFinished365: isFinished,
        firstTeamImage: logoHome || m.firstTeamImage,
        secondTeamImage: logoAway || m.secondTeamImage,
        firstTeamScore: hScore,
        secondTeamScore: aScore,
        score365Home: hScore !== "-" ? hScore : null,
        score365Away: aScore !== "-" ? aScore : null,
        logo365Home: logoHome,
        logo365Away: logoAway,
      };
    });

    // Sort matches so Live matches appear first, then Upcoming by kickoff time, then Finished
    enriched.sort((a: any, b: any) => {
      const aOrder = a.isLive365 ? 0 : !a.isFinished365 ? 1 : 2;
      const bOrder = b.isLive365 ? 0 : !b.isFinished365 ? 1 : 2;
      if (aOrder !== bOrder) return aOrder - bOrder;
      const aT = a.startTimeIso ? new Date(a.startTimeIso).getTime() : Number.MAX_SAFE_INTEGER;
      const bT = b.startTimeIso ? new Date(b.startTimeIso).getTime() : Number.MAX_SAFE_INTEGER;
      return aT - bT;
    });

    return enriched;
  } catch {
    return matches;
  }
}

export async function getFormattedTodayScores365() {
  const games = await fetchAllScoresToday();
  return games.slice(0, 80).map((g: any) => {
    const statusGroup = Number(g.statusGroup || 0);
    const isLive = statusGroup === 3;
    const isFinished = statusGroup === 4;
    const compId = Number(g.competitionId || 0);
    const compName = g.competitionDisplayName || "";
    return {
      gameId: Number(g.id),
      competitionId: compId,
      competitionName: compName,
      competitionLogo: resolveCompetitionLogo(compId, compName),
      statusText: isLive ? g.statusText || "مباشر" : isFinished ? g.statusText || "انتهت" : "لم تبدأ",
      gameTimeDisplay: isLive ? g.gameTimeDisplay || "" : "",
      isLive,
      isFinished,
      startTime: g.startTime || "",
      formattedTime: formatRiyadhTime12h(g.startTime),
      hasLineups: Boolean(g.hasLineups),
      hasStats: Boolean(g.hasStats),
      homeTeam: {
        id: Number(g.homeCompetitor?.id || 0),
        name: g.homeCompetitor?.name || "",
        logo: getCompetitorLogo(Number(g.homeCompetitor?.id || 0)),
        score:
          (isLive || isFinished) && typeof g.homeCompetitor?.score === "number" && g.homeCompetitor.score >= 0
            ? g.homeCompetitor.score
            : "-",
      },
      awayTeam: {
        id: Number(g.awayCompetitor?.id || 0),
        name: g.awayCompetitor?.name || "",
        logo: getCompetitorLogo(Number(g.awayCompetitor?.id || 0)),
        score:
          (isLive || isFinished) && typeof g.awayCompetitor?.score === "number" && g.awayCompetitor.score >= 0
            ? g.awayCompetitor.score
            : "-",
      },
    };
  });
}

export const POPULAR_COMPETITIONS_365 = [
  { id: 7, name: "الدوري الإنجليزي الممتاز", logo: getCompetitionLogo(7) },
  { id: 11, name: "الدوري الإسباني", logo: getCompetitionLogo(11) },
  { id: 572, name: "دوري أبطال أوروبا", logo: getCompetitionLogo(572) },
  { id: 649, name: "دوري روشن السعودي", logo: getCompetitionLogo(649) },
  { id: 17, name: "الدوري الإيطالي", logo: getCompetitionLogo(17) },
  { id: 25, name: "الدوري الألماني", logo: getCompetitionLogo(25) },
  { id: 35, name: "الدوري الفرنسي", logo: getCompetitionLogo(35) },
  { id: 623, name: "دوري أبطال آسيا للنخبة", logo: getCompetitionLogo(623) },
  { id: 552, name: "الدوري المصري الممتاز", logo: getCompetitionLogo(552) },
  { id: 570, name: "دوري أبطال أفريقيا", logo: getCompetitionLogo(570) },
];

export function resolveCompetitionIdByName(tournamentName: string): number {
  const t = String(tournamentName || "")
    .toLowerCase()
    .replace(/أ|إ|آ/g, "ا")
    .replace(/ة/g, "ه");
  if (!t) return 7;
  if (t.includes("ابطال اوروبا") || t.includes("champions league")) return 572;
  if (t.includes("الدوري الاوروبي") || t.includes("europa")) return 573;
  if (t.includes("انجليزي") || t.includes("premier")) return 7;
  if (t.includes("اسباني") || t.includes("laliga")) return 11;
  if (t.includes("ايطالي") || t.includes("serie")) return 17;
  if (t.includes("الماني") || t.includes("bundesliga")) return 25;
  if (t.includes("فرنسي") || t.includes("ligue")) return 35;
  if (t.includes("سعودي") || t.includes("روشن")) return 649;
  if (t.includes("مصري")) return 552;
  if (t.includes("ابطال اسيا")) return 623;
  if (t.includes("ابطال افريقيا")) return 570;
  if (t.includes("قطري")) return 634;
  if (t.includes("اماراتي")) return 639;
  if (t.includes("مغربي")) return 557;
  return 7;
}

const standingsCache = new Map<number, { ts: number; data: any }>();
export async function fetchStandings365(competitionId: number) {
  const compId = Number(competitionId) || 7;
  const now = Date.now();
  const cached = standingsCache.get(compId);
  if (cached && now - cached.ts < 5 * 60_000) {
    return cached.data;
  }

  const res = await fetch365Get(`${BASE_365_URL}/standings/`, {
    params: { ...DEFAULT_PARAMS, competitions: compId },
    headers: HEADERS_365,
    timeout: 8000,
  });

  const standingsList = Array.isArray(res.data?.standings) ? res.data.standings : [];
  const compMeta = Array.isArray(res.data?.competitions)
    ? res.data.competitions.find((c: any) => Number(c.id) === compId) || res.data.competitions[0]
    : null;

  const groups = standingsList.map((st: any) => {
    const rawRows = Array.isArray(st.rows) ? st.rows : [];
    const rows = rawRows.map((r: any) => {
      const teamId = Number(r.competitor?.id || 0);
      const gf = Number(r.for ?? r.goalsFor ?? 0);
      const ga = Number(r.against ?? r.goalsAgainst ?? 0);
      return {
        rank: Number(r.position || r.num || 0),
        teamId,
        teamName: String(r.competitor?.name || ""),
        teamLogo: getCompetitorLogo(teamId),
        played: Number(r.gamePlayed ?? r.played ?? 0),
        won: Number(r.gamesWon ?? r.won ?? 0),
        drawn: Number(r.gamesEven ?? r.drawn ?? 0),
        lost: Number(r.gamesLost ?? r.lost ?? 0),
        goalsFor: gf,
        goalsAgainst: ga,
        goalDiff: Number(r.ratio ?? gf - ga),
        points: Number(r.points ?? 0),
        form: Array.isArray(r.recentForm) ? r.recentForm : [],
        destinationColor: String(r.destination?.color || ""),
        destinationName: String(r.destination?.name || ""),
      };
    });
    return {
      groupName: String(st.displayName || st.name || compMeta?.name || "الترتيب العام"),
      rows,
    };
  });

  const payload = {
    competitionId: compId,
    competitionName: String(compMeta?.name || POPULAR_COMPETITIONS_365.find((c) => c.id === compId)?.name || ""),
    competitionLogo: getCompetitionLogo(compId),
    competitions: POPULAR_COMPETITIONS_365,
    groups,
    rows: groups[0]?.rows || [],
  };

  standingsCache.set(compId, { ts: now, data: payload });
  return payload;
}

const newsCache = new Map<string, { ts: number; articles: any[] }>();
export async function fetchSportsNews365(params: {
  competitors?: string;
  competitions?: string;
  limit?: number;
} = {}) {
  const key = `${params.competitors || ""}:${params.competitions || ""}:${params.limit || 25}`;
  const now = Date.now();
  const cached = newsCache.get(key);
  if (cached && now - cached.ts < 5 * 60_000) {
    return cached.articles;
  }

  const queryParams: Record<string, any> = {
    ...DEFAULT_PARAMS,
    sports: 1,
  };
  if (params.competitors) queryParams.competitors = params.competitors;
  if (params.competitions) queryParams.competitions = params.competitions;

  const res = await fetch365Get(`${BASE_365_URL}/news/`, {
    params: queryParams,
    headers: HEADERS_365,
    timeout: 8000,
  });

  const rawNews = Array.isArray(res.data?.news) ? res.data.news : Array.isArray(res.data?.articles) ? res.data.articles : [];
  const sourcesMap = new Map<number, string>();
  const rawSources = [
    ...(Array.isArray(res.data?.newsSources) ? res.data.newsSources : []),
    ...(Array.isArray(res.data?.sources) ? res.data.sources : []),
  ];
  for (const s of rawSources) {
    if (s?.id && s?.name) sourcesMap.set(Number(s.id), String(s.name));
  }

  const limit = Math.min(50, Math.max(5, Number(params.limit || 25)));
  const articles = rawNews.slice(0, limit).map((n: any) => ({
    id: String(n.id || ""),
    title: String(n.title || ""),
    summary: String(n.description || n.summary || ""),
    image: String(n.imageUrl || n.image || n.images?.[0]?.url || ""),
    publishDate: String(n.publishDate || n.date || ""),
    sourceName: String(n.sourceName || sourcesMap.get(Number(n.sourceId || 0)) || "365Scores"),
    url: String(n.url || n.link || ""),
    relatedCompetitorIds: Array.isArray(n.competitorIds) ? n.competitorIds : [],
  }));

  if (newsCache.size > 20) newsCache.clear();
  newsCache.set(key, { ts: now, articles });
  return articles;
}

const teamProfileCache = new Map<number, { ts: number; data: any }>();
export async function fetchTeamProfile365(competitorId: number) {
  const id = Number(competitorId);
  if (!id) return null;
  const now = Date.now();
  const cached = teamProfileCache.get(id);
  if (cached && now - cached.ts < 3 * 60_000) {
    return cached.data;
  }

  const [compRes, squadsRes, gamesRes, transfersRes] = await Promise.all([
    fetch365Get(`${BASE_365_URL}/competitors/`, {
      params: { ...DEFAULT_PARAMS, competitors: id },
      headers: HEADERS_365,
      timeout: 8000,
    }).catch(() => ({ data: {} })),
    fetch365Get(`${BASE_365_URL}/squads/`, {
      params: { ...DEFAULT_PARAMS, competitors: id },
      headers: HEADERS_365,
      timeout: 8000,
    }).catch(() => ({ data: {} })),
    fetch365Get(`${BASE_365_URL}/games/`, {
      params: { ...DEFAULT_PARAMS, competitors: id },
      headers: HEADERS_365,
      timeout: 8000,
    }).catch(() => ({ data: {} })),
    fetchTransfers365({ competitorId: id, limit: 25 }).catch(() => ({ transfers: [] })),
  ]);

  const comp =
    (Array.isArray(compRes.data?.competitors) ? compRes.data.competitors[0] : null) ||
    compRes.data?.competitor ||
    null;

  const countriesMap = new Map<number, string>();
  for (const c of [...(compRes.data?.countries || []), ...(squadsRes.data?.countries || [])]) {
    if (c?.id && c?.name) countriesMap.set(Number(c.id), String(c.name));
  }

  const rawSquad = Array.isArray(squadsRes.data?.squads) ? squadsRes.data.squads[0] : null;
  const rawAthletes = Array.isArray(rawSquad?.athletes) ? rawSquad.athletes : [];
  const squad = rawAthletes.map((a: any) => {
    const aid = Number(a.id || a.athleteId || 0);
    const natId = Number(a.nationalityId || 0);
    return {
      id: aid,
      name: String(a.name || a.shortName || ""),
      shortName: String(a.shortName || a.name || ""),
      photo: getAthletePhoto(aid),
      jerseyNum: Number(a.jerseyNum || 0),
      age: a.age ? Number(a.age) : undefined,
      height: a.height ? Number(a.height) : undefined,
      positionName: String(a.position?.name || a.formationPosition?.name || ""),
      nationality: countriesMap.get(natId) || "",
      countryFlag: getCountryFlag(natId),
    };
  });

  const rawGames = Array.isArray(gamesRes.data?.games) ? gamesRes.data.games : [];
  const mappedGames = rawGames.slice(0, 20).map((g: any, idx: number) => format365GameToMatchItem(g, idx, now));

  const mainCompId = Number(comp?.mainCompetitionId || rawGames[0]?.competitionId || 0);
  const compCountryId = Number(comp?.countryId || 0);

  let standing: any = null;
  let mainCompetitionName = "";
  if (mainCompId > 0) {
    try {
      const stData = await fetchStandings365(mainCompId);
      mainCompetitionName = stData?.competitionName || "";
      for (const grp of stData?.groups || []) {
        const foundRow = (grp.rows || []).find((r: any) => Number(r.teamId) === id);
        if (foundRow) {
          standing = { ...foundRow, groupName: grp.groupName };
          break;
        }
      }
    } catch {}
  }

  const payload = {
    id,
    name: String(comp?.name || rawGames[0]?.homeCompetitor?.name || ""),
    shortName: String(comp?.shortName || comp?.name || ""),
    symbolicName: String(comp?.symbolicName || ""),
    logo: getCompetitorLogo(id),
    color: String(comp?.color || "#10B981"),
    awayColor: String(comp?.awayColor || "#1E293B"),
    countryName: countriesMap.get(compCountryId) || "",
    countryFlag: getCountryFlag(compCountryId),
    mainCompetitionId: mainCompId,
    mainCompetitionName:
      mainCompetitionName || POPULAR_COMPETITIONS_365.find((c) => c.id === mainCompId)?.name || "",
    mainCompetitionLogo: getCompetitionLogo(mainCompId),
    venue: comp?.venue?.name ? String(comp.venue.name) : "",
    standing,
    squad,
    transfers: Array.isArray((transfersRes as any)?.transfers) ? (transfersRes as any).transfers : [],
    recentMatches: mappedGames.filter((g: any) => g.isFinished365).slice(0, 8),
    upcomingMatches: mappedGames.filter((g: any) => !g.isFinished365).slice(0, 8),
  };

  if (teamProfileCache.size > 60) teamProfileCache.clear();
  teamProfileCache.set(id, { ts: now, data: payload });
  return payload;
}

const playerProfileCache = new Map<number, { ts: number; data: any }>();
export async function fetchPlayerProfile365(athleteId: number) {
  const id = Number(athleteId);
  if (!id) return null;
  const now = Date.now();
  const cached = playerProfileCache.get(id);
  if (cached && now - cached.ts < 5 * 60_000) {
    return cached.data;
  }

  const res = await fetch365Get(`${BASE_365_URL}/athletes/`, {
    params: { ...DEFAULT_PARAMS, athletes: id },
    headers: HEADERS_365,
    timeout: 8000,
  });

  const ath =
    (Array.isArray(res.data?.athletes) ? res.data.athletes[0] : null) ||
    res.data?.athlete ||
    null;
  if (!ath) return null;

  const countriesMap = new Map<number, string>();
  for (const c of res.data?.countries || []) {
    if (c?.id && c?.name) countriesMap.set(Number(c.id), String(c.name));
  }
  const compMap = new Map<number, any>();
  for (const c of res.data?.competitors || []) {
    if (c?.id) compMap.set(Number(c.id), c);
  }

  const natId = Number(ath.nationalityId || 0);
  const clubId = Number(ath.clubId || ath.competitorId || 0);
  const clubObj = compMap.get(clubId);

  const payload = {
    id,
    name: String(ath.name || ath.shortName || ""),
    shortName: String(ath.shortName || ath.name || ""),
    photo: getAthletePhoto(id),
    age: ath.age ? Number(ath.age) : undefined,
    height: ath.height ? Number(ath.height) : undefined,
    jerseyNum: ath.jerseyNum ? Number(ath.jerseyNum) : undefined,
    positionName: String(ath.position?.name || ath.formationPosition?.name || ""),
    nationality: countriesMap.get(natId) || "",
    countryFlag: getCountryFlag(natId),
    club: clubId
      ? {
          id: clubId,
          name: String(clubObj?.name || ""),
          logo: getCompetitorLogo(clubId),
        }
      : undefined,
    careerStats: Array.isArray(ath.careerStats) ? ath.careerStats : [],
    lastMatches: Array.isArray(ath.lastMatches) ? ath.lastMatches : [],
  };

  if (playerProfileCache.size > 100) playerProfileCache.clear();
  playerProfileCache.set(id, { ts: now, data: payload });
  return payload;
}

const h2hCache = new Map<number, { ts: number; data: any }>();
export async function fetchMatchH2H365(gameId: number) {
  const id = Number(gameId);
  if (!id) return null;
  const now = Date.now();
  const cached = h2hCache.get(id);
  if (cached && now - cached.ts < 3 * 60_000) {
    return cached.data;
  }

  const res = await fetch365Get(`${BASE_365_URL}/games/h2h/`, {
    params: { ...DEFAULT_PARAMS, gameId: id },
    headers: HEADERS_365,
    timeout: 8000,
  }).catch(() => ({ data: {} }));

  const game = res.data?.game || {};
  const rawGames = Array.isArray(res.data?.h2hGames)
    ? res.data.h2hGames
    : Array.isArray(res.data?.games)
    ? res.data.games
    : [];

  const homeId = Number(game.homeCompetitor?.id || 0);
  const awayId = Number(game.awayCompetitor?.id || 0);

  let homeWins = 0;
  let awayWins = 0;
  let draws = 0;
  const matches = rawGames.slice(0, 12).map((g: any, idx: number) => {
    const hs = Number(g.homeCompetitor?.score ?? -1);
    const as = Number(g.awayCompetitor?.score ?? -1);
    const hid = Number(g.homeCompetitor?.id || 0);
    if (hs >= 0 && as >= 0) {
      if (hs === as) draws++;
      else if ((hid === homeId && hs > as) || (hid === awayId && as > hs)) homeWins++;
      else awayWins++;
    }
    return format365GameToMatchItem(g, idx, now);
  });

  const payload = {
    gameId: id,
    summary: { homeWins, draws, awayWins, total: matches.length },
    matches,
  };

  if (h2hCache.size > 60) h2hCache.clear();
  h2hCache.set(id, { ts: now, data: payload });
  return payload;
}

const competitionStatsCache = new Map<number, { ts: number; data: any }>();
export async function fetchCompetitionStats365(competitionId: number) {
  const compId = Number(competitionId) || 7;
  const now = Date.now();
  const cached = competitionStatsCache.get(compId);
  if (cached && now - cached.ts < 5 * 60_000) {
    return cached.data;
  }

  const res = await fetch365Get(`${BASE_365_URL}/stats/`, {
    params: { ...DEFAULT_PARAMS, competitions: compId },
    headers: HEADERS_365,
    timeout: 9000,
  });

  const competitorsMap = new Map<number, any>();
  for (const c of res.data?.competitors || []) {
    if (c?.id) competitorsMap.set(Number(c.id), c);
  }
  const countriesMap = new Map<number, string>();
  for (const c of res.data?.countries || []) {
    if (c?.id && c?.name) countriesMap.set(Number(c.id), String(c.name));
  }
  const compMeta = Array.isArray(res.data?.competitions)
    ? res.data.competitions.find((c: any) => Number(c.id) === compId) || res.data.competitions[0]
    : null;

  const mapAthleteTables = (tables: any[]) =>
    (Array.isArray(tables) ? tables : []).map((t: any) => ({
      id: Number(t.id || 0),
      name: String(t.name || ""),
      rows: (Array.isArray(t.rows) ? t.rows : []).map((r: any, idx: number) => {
        const ent = r.entity || {};
        const athleteId = Number(ent.id || 0);
        const teamId = Number(ent.competitorId || 0);
        const countryId = Number(ent.countryId || 0);
        const teamObj = competitorsMap.get(teamId);
        const primaryVal = String(r.stats?.[0]?.value ?? "0");
        const extraStats = Array.isArray(r.stats)
          ? r.stats.map((s: any) => ({
              typeId: Number(s.typeId || 0),
              value: String(s.value ?? ""),
            }))
          : [];
        return {
          rank: Number(r.position || idx) + 1,
          athleteId,
          name: String(ent.name || ent.shortName || ""),
          shortName: String(ent.shortName || ent.name || ""),
          photo: getAthletePhoto(athleteId),
          positionName: String(ent.positionName || ent.positionShortName || ""),
          teamId,
          teamName: String(teamObj?.name || ""),
          teamLogo: getCompetitorLogo(teamId),
          countryId,
          countryName: countriesMap.get(countryId) || "",
          countryFlag: getCountryFlag(countryId),
          value: primaryVal,
          secondaryStat: String(r.secondaryStatName || ""),
          stats: extraStats,
        };
      }),
    }));

  const mapTeamTables = (tables: any[]) =>
    (Array.isArray(tables) ? tables : []).map((t: any) => ({
      id: Number(t.id || 0),
      name: String(t.name || ""),
      rows: (Array.isArray(t.rows) ? t.rows : []).map((r: any, idx: number) => {
        const ent = r.entity || {};
        const teamId = Number(ent.id || 0);
        const primaryVal = String(r.stats?.[0]?.value ?? "0");
        return {
          rank: Number(r.position || idx + 1),
          teamId,
          teamName: String(ent.name || ent.shortName || ""),
          teamLogo: getCompetitorLogo(teamId),
          value: primaryVal,
          secondaryStat: String(r.secondaryStatName || ""),
        };
      }),
    }));

  const athleteTables = mapAthleteTables(res.data?.stats?.athletesStats?.tables);
  const teamTables = mapTeamTables(res.data?.stats?.competitorsStats?.tables);

  const topScorers = athleteTables.find((t) => t.id === 1)?.rows || athleteTables[0]?.rows || [];
  const topAssists = athleteTables.find((t) => t.id === 3)?.rows || [];
  const topRated = athleteTables.find((t) => t.id === 7)?.rows || [];

  const payload = {
    competitionId: compId,
    competitionName: String(
      compMeta?.name || POPULAR_COMPETITIONS_365.find((c) => c.id === compId)?.name || ""
    ),
    competitionLogo: getCompetitionLogo(compId),
    competitions: POPULAR_COMPETITIONS_365,
    topScorers,
    topAssists,
    topRated,
    athleteTables,
    teamTables,
  };

  if (competitionStatsCache.size > 40) competitionStatsCache.clear();
  competitionStatsCache.set(compId, { ts: now, data: payload });
  return payload;
}

const TRANSFER_POS_MAP: Record<number, string> = {
  1: "حارس مرمى",
  2: "مدافع",
  3: "لاعب وسط",
  4: "مهاجم",
};

const transfersCache = new Map<string, { ts: number; data: any }>();
export async function fetchTransfers365(params: {
  competitionId?: number;
  competitorId?: number;
  status?: string;
  limit?: number;
} = {}) {
  const compId = Number(params.competitionId || 0);
  const teamId = Number(params.competitorId || 0);
  const statusFilter = String(params.status || "all").toLowerCase();
  const limit = Math.min(80, Math.max(5, Number(params.limit || 40)));
  const cacheKey = `${compId}:${teamId}`;
  const now = Date.now();

  let rawData: any;
  const cached = transfersCache.get(cacheKey);
  if (cached && now - cached.ts < 5 * 60_000) {
    rawData = cached.data;
  } else {
    const queryParams: Record<string, any> = { ...DEFAULT_PARAMS };
    if (teamId > 0) {
      queryParams.competitors = teamId;
    } else if (compId > 0) {
      queryParams.competitions = compId;
    } else {
      queryParams.competitions = "7,11,17,25,35,649,572,552";
    }
    const res = await fetch365Get(`${BASE_365_URL}/transfers/`, {
      params: queryParams,
      headers: HEADERS_365,
      timeout: 9000,
    });
    rawData = res.data || {};
    if (transfersCache.size > 40) transfersCache.clear();
    transfersCache.set(cacheKey, { ts: now, data: rawData });
  }

  const athletesMap = new Map<number, any>();
  for (const a of rawData?.athletes || []) {
    if (a?.id) athletesMap.set(Number(a.id), a);
  }
  const competitorsMap = new Map<number, any>();
  for (const c of rawData?.competitors || []) {
    if (c?.id) competitorsMap.set(Number(c.id), c);
  }
  const countriesMap = new Map<number, string>();
  for (const c of rawData?.countries || []) {
    if (c?.id && c?.name) countriesMap.set(Number(c.id), String(c.name));
  }

  const rawList = Array.isArray(rawData?.transfers) ? rawData.transfers : [];
  let mapped = rawList.map((t: any) => {
    const athleteId = Number(t.athleteId || 0);
    const ath = athletesMap.get(athleteId);
    const originId = Number(t.origin || 0);
    const targetId = Number(t.target || 0);
    const originComp = competitorsMap.get(originId);
    const targetComp = competitorsMap.get(targetId);
    const natId = Number(ath?.nationalityId || 0);
    const statusId = Number(t.statusId || 0);
    const isOfficial = statusId === 2;

    return {
      id: Number(t.id || 0),
      type: Number(t.type || 0),
      statusId,
      statusName: String(t.statusName || (isOfficial ? "انتقالات تمت" : "تقارير")),
      isOfficial,
      isContractExtension: originId > 0 && originId === targetId,
      price: String(t.price || "-"),
      time: String(t.time || ""),
      contractUntil: t.contractUntil ? String(t.contractUntil) : undefined,
      athlete: {
        id: athleteId,
        name: String(ath?.name || ath?.shortName || `لاعب #${athleteId}`),
        shortName: String(ath?.shortName || ath?.name || ""),
        photo: getAthletePhoto(athleteId),
        positionName: TRANSFER_POS_MAP[Number(t.positionId || 0)] || "",
        nationality: countriesMap.get(natId) || "",
        countryFlag: getCountryFlag(natId),
      },
      fromTeam: originId
        ? {
            id: originId,
            name: String(originComp?.name || ""),
            logo: getCompetitorLogo(originId),
          }
        : null,
      toTeam: targetId
        ? {
            id: targetId,
            name: String(targetComp?.name || ""),
            logo: getCompetitorLogo(targetId),
          }
        : null,
    };
  });

  if (statusFilter === "confirmed" || statusFilter === "official") {
    mapped = mapped.filter((t: any) => t.isOfficial);
  } else if (statusFilter === "rumors") {
    mapped = mapped.filter((t: any) => !t.isOfficial);
  }

  return {
    competitionId: compId || null,
    competitorId: teamId || null,
    competitions: POPULAR_COMPETITIONS_365,
    total: mapped.length,
    transfers: mapped.slice(0, limit),
  };
}

const search365Cache = new Map<string, { ts: number; data: any }>();
export async function searchFootball365(rawQuery: string) {
  const q = String(rawQuery || "").trim().slice(0, 80);
  if (q.length < 2) {
    return { query: q, clubs: [], players: [], competitions: [] };
  }

  const key = q.toLowerCase();
  const now = Date.now();
  const cached = search365Cache.get(key);
  if (cached && now - cached.ts < 3 * 60_000) {
    return cached.data;
  }

  const res = await fetch365Get(`${BASE_365_URL}/search/`, {
    params: { ...DEFAULT_PARAMS, query: q },
    headers: HEADERS_365,
    timeout: 7000,
  });

  const countriesMap = new Map<number, string>();
  for (const c of res.data?.countries || []) {
    if (c?.id && c?.name) countriesMap.set(Number(c.id), String(c.name));
  }

  const clubs = (Array.isArray(res.data?.competitors) ? res.data.competitors : [])
    .filter((c: any) => Number(c.sportId) === 1 && !c.hideOnSearch)
    .slice(0, 15)
    .map((c: any) => ({
      id: Number(c.id),
      name: String(c.name || ""),
      symbolicName: String(c.symbolicName || ""),
      logo: getCompetitorLogo(Number(c.id)),
      color: String(c.color || "#10B981"),
      countryName: countriesMap.get(Number(c.countryId || 0)) || "",
      countryFlag: getCountryFlag(Number(c.countryId || 0)),
      mainCompetitionId: Number(c.mainCompetitionId || 0),
    }));

  const players = (Array.isArray(res.data?.athletes) ? res.data.athletes : [])
    .filter((a: any) => Number(a.sportId) === 1)
    .slice(0, 15)
    .map((a: any) => ({
      id: Number(a.id),
      name: String(a.name || a.shortName || ""),
      shortName: String(a.shortName || a.name || ""),
      photo: getAthletePhoto(Number(a.id)),
      clubId: Number(a.clubId || 0),
      clubName: String(a.clubName || ""),
      clubLogo: a.clubId ? getCompetitorLogo(Number(a.clubId)) : "",
      countryName: countriesMap.get(Number(a.nationalityId || 0)) || "",
      countryFlag: getCountryFlag(Number(a.nationalityId || 0)),
    }));

  const competitions = (Array.isArray(res.data?.competitions) ? res.data.competitions : [])
    .filter((c: any) => Number(c.sportId) === 1)
    .slice(0, 12)
    .map((c: any) => ({
      id: Number(c.id),
      name: String(c.name || ""),
      logo: getCompetitionLogo(Number(c.id)),
      countryName: countriesMap.get(Number(c.countryId || 0)) || "",
      countryFlag: getCountryFlag(Number(c.countryId || 0)),
    }));

  const payload = { query: q, clubs, players, competitions };
  if (search365Cache.size > 60) search365Cache.clear();
  search365Cache.set(key, { ts: now, data: payload });
  return payload;
}



