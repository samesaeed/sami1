import React, { useEffect, useState } from 'react';
import { X, Trophy, BarChart3, Clock, Users, Search, Sparkles, Play, Flame } from 'lucide-react';

interface PlayerDetailedStat365 {
  type: number;
  name: string;
  value: string;
  isTop?: boolean;
}

interface Player365 {
  id: number;
  athleteId?: number;
  name: string;
  shortName: string;
  jerseyNum: number;
  positionName: string;
  formationPositionName: string;
  status: number;
  statusText?: string;
  injuryType?: string;
  expectedReturn?: string;
  ranking: number;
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
    substitutedOutMinute?: string;
    substitutedInMinute?: string;
  };
  detailedStats?: PlayerDetailedStat365[];
}

interface TeamLineup365 {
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
    nationality?: string;
  };
}

interface StatItem365 {
  id: number;
  name: string;
  categoryName: string;
  homeValue: string;
  awayValue: string;
  homePct: number;
  awayPct: number;
  isPrimary: boolean;
}

interface MatchEvent365 {
  id: string;
  minute: string;
  addedTime?: string;
  teamSide: 'home' | 'away';
  typeId: number;
  typeName: string;
  icon: string;
  playerName: string;
  playerPhoto: string;
  secondaryPlayerName?: string;
  description?: string;
}

interface TopPerformer365 {
  categoryName: string;
  homePlayer?: {
    name: string;
    shortName: string;
    photo: string;
    position: string;
    statName: string;
    statValue: string;
    ranking?: number;
  };
  awayPlayer?: {
    name: string;
    shortName: string;
    photo: string;
    position: string;
    statName: string;
    statValue: string;
    ranking?: number;
  };
}

interface MatchCenter365Data {
  gameId: number;
  competitionId: number;
  competitionName: string;
  competitionLogo: string;
  roundName?: string;
  statusText: string;
  gameTimeDisplay: string;
  isLive: boolean;
  isFinished: boolean;
  halfTimeScore?: string;
  actualPlayTime?: string;
  homeTeam: {
    id: number;
    name: string;
    logo: string;
    score: number;
    color: string;
    lineup?: TeamLineup365;
  };
  awayTeam: {
    id: number;
    name: string;
    logo: string;
    score: number;
    color: string;
    lineup?: TeamLineup365;
  };
  venue?: {
    name: string;
    city?: string;
    capacity?: number;
    attendance?: number;
  };
  referee?: {
    name: string;
    country?: string;
  };
  tvChannels: string[];
  winDescription?: string;
  events: MatchEvent365[];
  stats: StatItem365[];
  topPerformers?: TopPerformer365[];
  predictions?: {
    totalVotes: number;
    homePct: number;
    drawPct: number;
    awayPct: number;
  };
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  query: {
    gameId?: number;
    team1?: string;
    team2?: string;
    url?: string;
  } | null;
  onSelectMatchQuery: (q: { gameId?: number; team1?: string; team2?: string; url?: string }) => void;
  onWatchLive?: () => void;
}

const DEFAULT_ATHLETE_PHOTO =
  'https://imagecache.365scores.com/image/upload/f_png,w_96,h_96,c_limit,q_auto:eco,dpr_2,d_Athletes:default.png/v1/Athletes/default';

export const MatchCenter365Modal: React.FC<Props> = ({
  isOpen,
  onClose,
  query,
  onSelectMatchQuery,
  onWatchLive,
}) => {
  const [data, setData] = useState<MatchCenter365Data | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'lineups' | 'stats' | 'events'>('lineups');
  const [lineupSide, setLineupSide] = useState<'home' | 'away'>('home');
  const [customUrlInput, setCustomUrlInput] = useState('');
  const [selectedPlayer, setSelectedPlayer] = useState<Player365 | null>(null);

  useEffect(() => {
    if (!isOpen || !query) return;
    let cancelled = false;

    const loadMatchCenter = async () => {
      setLoading(true);
      setError(null);
      setSelectedPlayer(null);
      try {
        const params = new URLSearchParams();
        if (query.gameId) params.set('gameId', String(query.gameId));
        if (query.url) params.set('url', query.url);
        if (query.team1) params.set('team1', query.team1);
        if (query.team2) params.set('team2', query.team2);

        const res = await fetch(`/api/match-center?${params.toString()}`);
        const json = await res.json();
        if (cancelled) return;

        if (!res.ok || !json?.data) {
          setError(json?.error || 'تعذر جلب التشكيلة والإحصائيات لهذه المباراة حالياً');
          setData(null);
        } else {
          setData(json.data);
          setActiveTab(
            json.data.homeTeam?.lineup || json.data.awayTeam?.lineup ? 'lineups' : 'stats'
          );
          setLineupSide('home');
        }
      } catch {
        if (!cancelled) {
          setError('حدث خطأ أثناء الاتصال بمركز نتائج 365Scores');
          setData(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadMatchCenter();
    return () => {
      cancelled = true;
    };
  }, [isOpen, query]);

  if (!isOpen) return null;

  const renderPlayerDetailCard = (p: Player365) => (
    <div className="p-3.5 rounded-2xl bg-slate-900/95 border border-sky-500/40 shadow-xl space-y-3 animate-fadeIn">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="relative w-16 h-16 rounded-full bg-slate-950 border-2 border-sky-400 overflow-hidden shrink-0">
            <img
              src={p.photo || DEFAULT_ATHLETE_PHOTO}
              alt={p.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = DEFAULT_ATHLETE_PHOTO;
              }}
            />
            {p.jerseyNum > 0 && (
              <span className="absolute bottom-0 right-0 bg-sky-600 text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-tl-md">
                #{p.jerseyNum}
              </span>
            )}
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-sm font-extrabold text-white">{p.name || p.shortName}</h4>
              {p.ranking > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-500 text-white text-xs font-extrabold">
                  ★ {p.ranking.toFixed(1)}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-300 font-semibold">
              <span className="px-2 py-0.5 rounded bg-slate-800 text-sky-300">
                {p.formationPositionName || p.positionName || 'لاعب'}
              </span>
              {p.nationality && (
                <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800">
                  {p.countryFlag && (
                    <img
                      src={p.countryFlag}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-3.5 h-3.5 object-contain"
                    />
                  )}
                  <span>{p.nationality}</span>
                </span>
              )}
              {p.age && p.age > 0 && (
                <span className="px-2 py-0.5 rounded bg-slate-800">{p.age} سنة</span>
              )}
              {p.height && p.height > 0 && (
                <span className="px-2 py-0.5 rounded bg-slate-800">{p.height} سم</span>
              )}
            </div>
            {p.injuryType && (
              <div className="text-[11px] text-rose-400 font-bold">
                🚑 الإصابة/الغياب: {p.injuryType}{' '}
                {p.expectedReturn ? `• العودة المتوقعة: ${p.expectedReturn}` : ''}
              </div>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSelectedPlayer(null)}
          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
        >
          إغلاق ✕
        </button>
      </div>

      {/* Detailed Match Stats for Player */}
      {p.detailedStats && p.detailedStats.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 pt-2 border-t border-slate-800">
          {p.detailedStats.map((st, idx) => (
            <div
              key={`${st.type}_${idx}`}
              className={`p-2 rounded-xl border text-center ${
                st.isTop
                  ? 'bg-emerald-500/15 border-emerald-500/40'
                  : 'bg-slate-950/80 border-slate-800'
              }`}
            >
              <div className="text-xs font-mono font-extrabold text-sky-300">{st.value}</div>
              <div className="text-[10px] text-slate-400 font-semibold truncate">{st.name}</div>
            </div>
          ))}
        </div>
      )}

      {/* Heatmap if available */}
      {p.heatMap && (
        <div className="pt-2 border-t border-slate-800 space-y-1.5">
          <div className="text-[11px] font-bold text-amber-400 flex items-center gap-1">
            <Flame className="w-3.5 h-3.5" />
            <span>الخريطة الحرارية لتحركات اللاعب (Heatmap)</span>
          </div>
          <div className="w-full max-w-xs mx-auto rounded-xl overflow-hidden bg-emerald-950/60 border border-emerald-500/30 p-1">
            <img
              src={p.heatMap}
              alt="Heatmap"
              referrerPolicy="no-referrer"
              className="w-full h-auto object-contain rounded-lg"
            />
          </div>
        </div>
      )}
    </div>
  );

  const renderPitch = (lineup: TeamLineup365 | undefined, teamColor: string, teamName: string) => {
    if (!lineup || !lineup.starters || lineup.starters.length === 0) {
      return (
        <div className="p-8 text-center bg-slate-900/80 border border-slate-800 rounded-xl text-slate-400 text-xs font-bold">
          التشكيلة الرسمية لفريق {teamName} لم تصدر بعد أو غير متوفرة لهذه المباراة.
        </div>
      );
    }

    const linesMap = new Map<number, Player365[]>();
    for (const p of lineup.starters) {
      const lNum = p.yardFormation?.line || 1;
      const arr = linesMap.get(lNum) || [];
      arr.push(p);
      linesMap.set(lNum, arr);
    }
    const sortedLineKeys = Array.from(linesMap.keys()).sort((a, b) => a - b);

    return (
      <div className="space-y-4">
        {/* Tactical Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-900/90 border border-slate-800 rounded-xl text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-white">{teamName}</span>
            <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[11px] font-bold">
              {lineup.status || 'التشكيلة الرسمية'}
            </span>
            <span className="text-[10px] text-slate-400 hidden sm:inline">
              (اضغط على أي لاعب لعرض إحصائياته الكاملة والخريطة الحرارية)
            </span>
          </div>
          <div className="flex items-center gap-3">
            {lineup.coach && (
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full overflow-hidden bg-slate-900 border border-slate-700 shrink-0">
                  <img
                    src={lineup.coach.photo || DEFAULT_ATHLETE_PHOTO}
                    alt={lineup.coach.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = DEFAULT_ATHLETE_PHOTO;
                    }}
                  />
                </div>
                <span className="text-slate-300">
                  👔 المدرب: <strong className="text-white">{lineup.coach.name}</strong>
                  {lineup.coach.nationality ? (
                    <span className="text-[10px] text-slate-400 mr-1">
                      ({lineup.coach.nationality})
                    </span>
                  ) : null}
                </span>
              </div>
            )}
            <span
              className="px-2.5 py-0.5 rounded-lg bg-blue-600 text-white font-mono font-bold"
              dir="ltr"
            >
              {lineup.formation}
            </span>
          </div>
        </div>

        {/* Selected Player Detail Drawer */}
        {selectedPlayer && renderPlayerDetailCard(selectedPlayer)}

        {/* 2D Green Football Pitch */}
        <div
          className="relative w-full min-h-[450px] rounded-2xl overflow-hidden border-2 border-white/30 flex flex-col justify-between py-4 px-2 shadow-inner"
          style={{
            background:
              'repeating-linear-gradient(0deg, #065f46 0px, #065f46 38px, #047857 38px, #047857 76px)',
          }}
        >
          {/* Pitch Markings */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-2/5 h-16 border-2 border-t-0 border-white/25 pointer-events-none" />
          <div className="absolute top-1/2 inset-x-0 h-0.5 bg-white/25 pointer-events-none" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-full border-2 border-white/25 pointer-events-none" />
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-2/5 h-16 border-2 border-b-0 border-white/25 pointer-events-none" />

          {sortedLineKeys.map((lineKey) => {
            const rowPlayers = (linesMap.get(lineKey) || []).sort(
              (a, b) => (a.yardFormation?.fieldPosition || 0) - (b.yardFormation?.fieldPosition || 0)
            );
            return (
              <div
                key={lineKey}
                className="relative z-10 flex items-center justify-around w-full gap-1 py-1.5"
              >
                {rowPlayers.map((p) => {
                  const ratingBg =
                    p.ranking >= 7.5
                      ? 'bg-emerald-500'
                      : p.ranking >= 6.8
                      ? 'bg-sky-600'
                      : 'bg-amber-600';
                  const displayName = p.shortName || p.name || `#${p.jerseyNum || ''}`;
                  const posLabel = p.formationPositionName || p.positionName || '';

                  return (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => setSelectedPlayer(p)}
                      className="group flex flex-col items-center gap-0.5 min-w-[64px] max-w-[92px] text-center cursor-pointer focus:outline-none"
                    >
                      <div
                        className="relative w-12 h-12 rounded-full bg-slate-950 border-2 shadow-lg group-hover:scale-110 transition-transform"
                        style={{ borderColor: teamColor || '#38bdf8' }}
                      >
                        <img
                          src={p.photo || DEFAULT_ATHLETE_PHOTO}
                          alt={displayName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full rounded-full object-cover"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = DEFAULT_ATHLETE_PHOTO;
                          }}
                        />
                        {p.jerseyNum > 0 && (
                          <span className="absolute -top-1 -left-1.5 bg-slate-950 text-white border border-white/40 rounded-full min-w-[19px] h-[19px] text-[9.5px] font-extrabold flex items-center justify-center px-1 shadow">
                            {p.jerseyNum}
                          </span>
                        )}
                        {p.ranking > 0 && (
                          <span
                            className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 ${ratingBg} text-white rounded px-1.5 py-0.2 text-[9px] font-extrabold shadow`}
                          >
                            {p.ranking.toFixed(1)}
                          </span>
                        )}
                        {p.stats.goals > 0 && (
                          <span className="absolute -top-1 -right-1.5 bg-emerald-500 text-white rounded-full px-1 text-[9px] font-bold shadow">
                            ⚽{p.stats.goals > 1 ? p.stats.goals : ''}
                          </span>
                        )}
                        {p.stats.assists > 0 && (
                          <span className="absolute top-3 -right-2 bg-sky-500 text-white rounded-full px-1 text-[8px] font-bold shadow">
                            👟{p.stats.assists > 1 ? p.stats.assists : ''}
                          </span>
                        )}
                        {(p.stats.redCards > 0 || p.stats.yellowCards > 0) && (
                          <span className="absolute bottom-0 -right-1.5 text-[10px]">
                            {p.stats.redCards > 0 ? '🟥' : '🟨'}
                          </span>
                        )}
                        {p.stats.substitutedOutMinute && (
                          <span className="absolute -bottom-1 -left-2 bg-slate-950 text-rose-400 border border-rose-500/40 rounded-full px-1 text-[8px] font-bold">
                            🔄{p.stats.substitutedOutMinute}
                          </span>
                        )}
                      </div>
                      <span className="mt-1 text-[10.5px] font-extrabold text-white bg-slate-950/85 px-1.5 py-0.5 rounded truncate max-w-[90px] shadow">
                        {displayName}
                      </span>
                      {posLabel && (
                        <span className="text-[9px] font-bold text-emerald-200/90 bg-black/45 px-1.5 rounded truncate max-w-[86px]">
                          {posLabel}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Substitutes */}
        {lineup.substitutes && lineup.substitutes.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-sky-400">
              🔄 دكة البدلاء ({lineup.substitutes.length})
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {lineup.substitutes.map((sub) => (
                <button
                  type="button"
                  key={sub.id}
                  onClick={() => setSelectedPlayer(sub)}
                  className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800/90 border border-slate-800/80 text-right cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative w-9 h-9 rounded-full bg-slate-950 border border-slate-700 overflow-hidden shrink-0">
                      <img
                        src={sub.photo || DEFAULT_ATHLETE_PHOTO}
                        alt={sub.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = DEFAULT_ATHLETE_PHOTO;
                        }}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-100 truncate">
                        {sub.jerseyNum > 0 && (
                          <span className="text-sky-400 ml-1 font-mono">#{sub.jerseyNum}</span>
                        )}
                        {sub.name || sub.shortName}
                      </div>
                      <div className="text-[10px] text-slate-400 flex items-center gap-1.5 flex-wrap">
                        <span>{sub.formationPositionName || sub.positionName || 'بديل'}</span>
                        {sub.nationality && <span>• {sub.nationality}</span>}
                        {sub.age && sub.age > 0 ? <span>• {sub.age} سنة</span> : null}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {sub.stats.goals > 0 && (
                      <span className="text-[10px] font-bold text-emerald-400">
                        ⚽{sub.stats.goals}
                      </span>
                    )}
                    {sub.stats.substitutedInMinute && (
                      <span className="text-[10px] font-bold text-emerald-400">
                        ⬆️ {sub.stats.substitutedInMinute}
                      </span>
                    )}
                    {sub.ranking > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-sky-600 text-white text-[10px] font-bold">
                        {sub.ranking.toFixed(1)}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Missing / Injured */}
        {lineup.missing && lineup.missing.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-rose-400">
              🚑 الغيابات والإصابات ({lineup.missing.length})
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {lineup.missing.map((ms) => (
                <button
                  type="button"
                  key={ms.id}
                  onClick={() => setSelectedPlayer(ms)}
                  className="flex items-center justify-between gap-2 p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/15 border border-rose-500/25 text-right cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-slate-950 border border-rose-500/30 overflow-hidden shrink-0">
                      <img
                        src={ms.photo || DEFAULT_ATHLETE_PHOTO}
                        alt={ms.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = DEFAULT_ATHLETE_PHOTO;
                        }}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-rose-200 truncate">
                        {ms.jerseyNum > 0 ? `#${ms.jerseyNum} ` : ''}
                        {ms.name || ms.shortName}
                      </div>
                      <div className="text-[10px] text-rose-300/80 truncate">
                        {ms.positionName}
                        {ms.expectedReturn ? ` • عودة: ${ms.expectedReturn}` : ''}
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-rose-400 bg-rose-500/20 px-2 py-0.5 rounded shrink-0">
                    🚑 {ms.injuryType || 'غائب'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3"
      dir="rtl"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92dvh] bg-[#0b111e] border border-sky-500/35 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar with Quick URL/Team Search */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-slate-900/95 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-extrabold text-white">
              {data
                ? `${data.competitionName} ${data.roundName ? `• ${data.roundName}` : ''}`
                : 'مركز نتائج وتشكيلات 365Scores'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1">
              <input
                type="text"
                value={customUrlInput}
                onChange={(e) => setCustomUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && customUrlInput.trim()) {
                    const val = customUrlInput.trim();
                    if (val.includes('365scores.com') || /^\d{5,9}$/.test(val)) {
                      onSelectMatchQuery({ url: val });
                    } else {
                      const parts = val.split(/×|x|vs|-|ضد/i).map((s) => s.trim());
                      onSelectMatchQuery({ team1: parts[0] || val, team2: parts[1] || '' });
                    }
                  }
                }}
                placeholder="رابط 365Scores أو اسم فريق..."
                className="bg-transparent text-[11px] text-white focus:outline-none w-36 sm:w-48"
              />
              <button
                type="button"
                onClick={() => {
                  const val = customUrlInput.trim();
                  if (!val) return;
                  if (val.includes('365scores.com') || /^\d{5,9}$/.test(val)) {
                    onSelectMatchQuery({ url: val });
                  } else {
                    const parts = val.split(/×|x|vs|-|ضد/i).map((s) => s.trim());
                    onSelectMatchQuery({ team1: parts[0] || val, team2: parts[1] || '' });
                  }
                }}
                className="text-emerald-400 hover:text-emerald-300 cursor-pointer"
                title="بحث"
              >
                <Search className="w-3.5 h-3.5" />
              </button>
            </div>

            {onWatchLive && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onWatchLive();
                }}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-blue-500/25 border border-blue-400/40 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>مشاهدة البث المباشر</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 border border-rose-500/40 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-8 h-8 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs font-bold text-slate-200">
              🏟️ جاري جلب التشكيلة الكاملة وصور اللاعبين والإحصائيات من 365Scores...
            </p>
          </div>
        ) : error || !data ? (
          <div className="p-8 text-center space-y-4">
            <p className="text-sm font-bold text-rose-400">{error || 'تعذر جلب البيانات'}</p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => onSelectMatchQuery({ gameId: 4847394 })}
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>عرض مباراة باير ليفركوزن × نورنبيرغ (كأس ألمانيا)</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Scoreboard Header */}
            <div className="p-4 bg-gradient-to-br from-slate-900 via-slate-900 to-sky-950/40 border-b border-slate-800">
              <div className="grid grid-cols-3 items-center gap-3 text-center">
                <div className="flex flex-col items-center gap-1.5">
                  <div className="w-14 h-14 rounded-2xl bg-slate-950/80 border border-white/15 p-2 flex items-center justify-center">
                    <img
                      src={data.homeTeam.logo}
                      alt={data.homeTeam.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <span className="text-xs sm:text-sm font-extrabold text-white">
                    {data.homeTeam.name}
                  </span>
                </div>

                <div className="flex flex-col items-center gap-1">
                  <div className="flex items-center gap-2.5 px-4 py-1.5 rounded-xl bg-slate-950/90 border border-sky-500/30 text-xl sm:text-2xl font-mono font-extrabold text-white">
                    <span>{data.homeTeam.score}</span>
                    <span className="text-slate-500">:</span>
                    <span>{data.awayTeam.score}</span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-sky-500/20 text-sky-300 text-[11px] font-bold">
                    {data.gameTimeDisplay
                      ? `${data.statusText} (${data.gameTimeDisplay})`
                      : data.statusText}
                  </span>
                  {data.halfTimeScore && (
                    <span className="text-[10px] text-slate-400 font-semibold">
                      الشوط الأول: ({data.halfTimeScore})
                    </span>
                  )}
                  {data.winDescription && (
                    <span className="text-[10px] text-emerald-400 font-bold">
                      {data.winDescription}
                    </span>
                  )}
                </div>

                <div className="flex flex-col items-center gap-1.5">
                  <div className="w-14 h-14 rounded-2xl bg-slate-950/80 border border-white/15 p-2 flex items-center justify-center">
                    <img
                      src={data.awayTeam.logo}
                      alt={data.awayTeam.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <span className="text-xs sm:text-sm font-extrabold text-white">
                    {data.awayTeam.name}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 mt-3 text-[11px] text-slate-300 font-semibold">
                {data.venue?.name && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-slate-950/70">
                    🏟️ الملعب: {data.venue.name}
                    {data.venue.city ? ` (${data.venue.city})` : ''}
                  </span>
                )}
                {data.referee?.name && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-slate-950/70">
                    ⚖️ الحكم: {data.referee.name}
                    {data.referee.country ? ` (${data.referee.country})` : ''}
                  </span>
                )}
                {data.actualPlayTime && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-slate-950/70 text-emerald-300">
                    ⏱️ {data.actualPlayTime}
                  </span>
                )}
                {data.tvChannels.length > 0 && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-slate-950/70 text-sky-400">
                    📺 القنوات: {data.tvChannels.join(' ، ')}
                  </span>
                )}
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex items-center gap-2 p-2 bg-slate-950 border-b border-slate-800">
              <button
                type="button"
                onClick={() => setActiveTab('lineups')}
                className={`flex-1 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  activeTab === 'lineups'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>التشكيلة والخطة</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('stats')}
                className={`flex-1 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  activeTab === 'stats'
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>الإحصائيات ({data.stats.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('events')}
                className={`flex-1 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  activeTab === 'events'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>الأحداث والتوقعات ({data.events.length})</span>
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="p-4 overflow-y-auto flex-1 space-y-4">
              {activeTab === 'lineups' && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setLineupSide('home');
                        setSelectedPlayer(null);
                      }}
                      className={`flex-1 py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer border ${
                        lineupSide === 'home'
                          ? 'bg-sky-600 text-white border-sky-400'
                          : 'bg-slate-900 text-slate-300 border-slate-800'
                      }`}
                    >
                      <img src={data.homeTeam.logo} alt="" className="w-4 h-4 object-contain" />
                      <span>
                        {data.homeTeam.name}{' '}
                        {data.homeTeam.lineup ? `(${data.homeTeam.lineup.formation})` : ''}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLineupSide('away');
                        setSelectedPlayer(null);
                      }}
                      className={`flex-1 py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer border ${
                        lineupSide === 'away'
                          ? 'bg-emerald-600 text-white border-emerald-400'
                          : 'bg-slate-900 text-slate-300 border-slate-800'
                      }`}
                    >
                      <img src={data.awayTeam.logo} alt="" className="w-4 h-4 object-contain" />
                      <span>
                        {data.awayTeam.name}{' '}
                        {data.awayTeam.lineup ? `(${data.awayTeam.lineup.formation})` : ''}
                      </span>
                    </button>
                  </div>
                  {lineupSide === 'home'
                    ? renderPitch(
                        data.homeTeam.lineup,
                        data.homeTeam.color,
                        data.homeTeam.name
                      )
                    : renderPitch(
                        data.awayTeam.lineup,
                        data.awayTeam.color,
                        data.awayTeam.name
                      )}
                </div>
              )}

              {activeTab === 'stats' && (
                <div className="space-y-4">
                  {/* Top Performers */}
                  {data.topPerformers && data.topPerformers.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-extrabold text-amber-400">
                        ⭐ أبرز لاعبي المباراة
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {data.topPerformers.map((tp, idx) => (
                          <div
                            key={idx}
                            className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2"
                          >
                            <div className="text-[11px] font-bold text-sky-400 text-center">
                              {tp.categoryName}
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              {tp.homePlayer && (
                                <div className="flex items-center gap-2 min-w-0">
                                  <img
                                    src={tp.homePlayer.photo || DEFAULT_ATHLETE_PHOTO}
                                    alt={tp.homePlayer.name}
                                    referrerPolicy="no-referrer"
                                    className="w-8 h-8 rounded-full object-cover bg-slate-950 border border-sky-500/40 shrink-0"
                                    onError={(e) => {
                                      (e.currentTarget as HTMLImageElement).src =
                                        DEFAULT_ATHLETE_PHOTO;
                                    }}
                                  />
                                  <div className="min-w-0">
                                    <div className="text-[11px] font-bold text-white truncate">
                                      {tp.homePlayer.shortName || tp.homePlayer.name}
                                    </div>
                                    <div className="text-[10px] text-sky-400 font-mono font-bold">
                                      {tp.homePlayer.statName}: {tp.homePlayer.statValue}
                                    </div>
                                  </div>
                                </div>
                              )}
                              {tp.awayPlayer && (
                                <div className="flex items-center gap-2 min-w-0 text-left" dir="ltr">
                                  <img
                                    src={tp.awayPlayer.photo || DEFAULT_ATHLETE_PHOTO}
                                    alt={tp.awayPlayer.name}
                                    referrerPolicy="no-referrer"
                                    className="w-8 h-8 rounded-full object-cover bg-slate-950 border border-emerald-500/40 shrink-0"
                                    onError={(e) => {
                                      (e.currentTarget as HTMLImageElement).src =
                                        DEFAULT_ATHLETE_PHOTO;
                                    }}
                                  />
                                  <div className="min-w-0">
                                    <div className="text-[11px] font-bold text-white truncate">
                                      {tp.awayPlayer.shortName || tp.awayPlayer.name}
                                    </div>
                                    <div className="text-[10px] text-emerald-400 font-mono font-bold">
                                      {tp.awayPlayer.statName}: {tp.awayPlayer.statValue}
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {data.stats.length === 0 ? (
                    <div className="p-8 text-center text-slate-400 text-xs font-bold">
                      لا توجد إحصائيات مسجلة لهذه المباراة حالياً.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {data.stats.map((st, idx) => (
                        <div
                          key={`${st.id}_${idx}`}
                          className="p-3 rounded-xl bg-slate-900/80 border border-slate-800/80 space-y-1.5"
                        >
                          <div className="flex items-center justify-between text-xs font-extrabold">
                            <span className="text-sky-400 font-mono">{st.homeValue}</span>
                            <span className="text-slate-200">{st.name}</span>
                            <span className="text-emerald-400 font-mono">{st.awayValue}</span>
                          </div>
                          <div className="flex items-center gap-1 h-2 rounded-full overflow-hidden bg-slate-800">
                            <div
                              className="h-full bg-sky-500 rounded-full"
                              style={{ width: `${st.homePct}%` }}
                            />
                            <div
                              className="h-full bg-emerald-500 rounded-full"
                              style={{ width: `${st.awayPct}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'events' && (
                <div className="space-y-4">
                  {data.predictions && data.predictions.totalVotes > 0 && (
                    <div className="p-3.5 rounded-xl bg-slate-900/90 border border-sky-500/25 space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-extrabold text-white">🗳️ تصويت الجماهير (من سيفوز؟)</span>
                        <span className="text-slate-400">
                          إجمالي الأصوات: {data.predictions.totalVotes.toLocaleString()}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="p-2 rounded-lg bg-sky-500/15 border border-sky-500/30">
                          <div className="text-sm font-extrabold text-sky-400">
                            {data.predictions.homePct}%
                          </div>
                          <div className="text-[11px] text-slate-300 truncate">
                            {data.homeTeam.name}
                          </div>
                        </div>
                        <div className="p-2 rounded-lg bg-slate-800/70 border border-slate-700">
                          <div className="text-sm font-extrabold text-slate-200">
                            {data.predictions.drawPct}%
                          </div>
                          <div className="text-[11px] text-slate-400">تعادل</div>
                        </div>
                        <div className="p-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30">
                          <div className="text-sm font-extrabold text-emerald-400">
                            {data.predictions.awayPct}%
                          </div>
                          <div className="text-[11px] text-slate-300 truncate">
                            {data.awayTeam.name}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <h4 className="text-xs font-extrabold text-sky-400">
                      ⏱️ الخط الزمني لأحداث المباراة ({data.events.length})
                    </h4>
                    {data.events.length === 0 ? (
                      <div className="p-6 text-center text-slate-400 text-xs">
                        لا توجد أحداث مسجلة حتى الآن.
                      </div>
                    ) : (
                      data.events.map((ev) => {
                        const isHome = ev.teamSide === 'home';
                        const badgeLabel =
                          ev.icon === 'goal'
                            ? '⚽ هدف'
                            : ev.icon === 'penalty'
                            ? '⚽ ركلة جزاء'
                            : ev.icon === 'own_goal'
                            ? '⚽ هدف عكسي'
                            : ev.icon === 'yellow_card'
                            ? '🟨 بطاقة صفراء'
                            : ev.icon === 'red_card'
                            ? '🟥 بطاقة حمراء'
                            : ev.icon === 'substitution'
                            ? '🔄 تبديل'
                            : '⏱️ حدث';
                        return (
                          <div
                            key={ev.id}
                            className={`flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 border-r-4 ${
                              isHome ? 'border-r-sky-400' : 'border-r-emerald-400'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="px-2 py-1 rounded bg-slate-950 text-sky-400 font-mono text-xs font-bold shrink-0"
                                dir="ltr"
                              >
                                {ev.minute}
                                {ev.addedTime || ''}
                              </span>
                              <div className="w-8 h-8 rounded-full bg-slate-950 border border-slate-700 overflow-hidden shrink-0">
                                <img
                                  src={ev.playerPhoto || DEFAULT_ATHLETE_PHOTO}
                                  alt={ev.playerName}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    (e.currentTarget as HTMLImageElement).src =
                                      DEFAULT_ATHLETE_PHOTO;
                                  }}
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate">
                                  {ev.playerName}
                                </div>
                                {ev.secondaryPlayerName && (
                                  <div className="text-[10px] text-slate-400 truncate">
                                    {ev.icon === 'substitution' ? 'خروج: ' : 'صناعة: '}
                                    {ev.secondaryPlayerName}
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-col items-end shrink-0">
                              <span className="text-[11px] font-extrabold text-emerald-400">
                                {badgeLabel}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {isHome ? data.homeTeam.name : data.awayTeam.name}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
