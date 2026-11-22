import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Search,
  X,
  Play,
  Trophy,
  Tv,
  Film,
  Sparkles,
  Clock,
  History,
  Trash2,
  ChevronLeft,
  Loader2,
  Radio,
} from 'lucide-react';
import { Channel, SportMatch, VodShow } from '../App';

interface QuickSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectChannel: (channel: Channel) => void;
  onSelectMatch: (match: SportMatch) => void;
  onSelectMovie: (movie: VodShow) => void;
  onSelectSeries: (series: VodShow) => void;
  onFullSearchSubmit: (query: string) => void;
  fgCode: string;
}

interface SearchResults {
  matches: SportMatch[];
  channels: Channel[];
  movies: VodShow[];
  series: VodShow[];
}

const POPULAR_SEARCH_TAGS = [
  { label: 'مباريات اليوم', icon: Trophy, query: 'مباراة' },
  { label: 'بي إن سبورت beIN', icon: Tv, query: 'bein' },
  { label: 'قنوات SSC الرياضية', icon: Tv, query: 'ssc' },
  { label: 'أفلام أكشن', icon: Film, query: 'action' },
  { label: 'مسلسلات رمضان', icon: Sparkles, query: 'رمضان' },
  { label: 'ألوان الرياضية', icon: Radio, query: 'ألوان' },
  { label: 'ريال مدريد', icon: Trophy, query: 'مدريد' },
  { label: 'برشلونة', icon: Trophy, query: 'برشلونة' },
];

export const QuickSearchModal: React.FC<QuickSearchModalProps> = ({
  isOpen,
  onClose,
  onSelectChannel,
  onSelectMatch,
  onSelectMovie,
  onSelectSeries,
  onFullSearchSubmit,
  fgCode,
}) => {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResults>({
    matches: [],
    channels: [],
    movies: [],
    series: [],
  });

  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('streampulse_recent_searches');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const inputRef = useRef<HTMLInputElement>(null);
  const debounceTimerRef = useRef<any>(null);

  // Auto-focus input when modal opens & reset or restore
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 50);
    } else {
      setQuery('');
      setResults({ matches: [], channels: [], movies: [], series: [] });
    }
  }, [isOpen]);

  // Global ESC shortcut
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const saveRecentSearch = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const updated = [clean, ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 8);
      try {
        localStorage.setItem('streampulse_recent_searches', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const clearRecentSearches = () => {
    setRecentSearches([]);
    try {
      localStorage.removeItem('streampulse_recent_searches');
    } catch {}
  };

  const executeSearch = useCallback(
    async (q: string) => {
      const trimmed = q.trim();
      if (!trimmed) {
        setResults({ matches: [], channels: [], movies: [], series: [] });
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const res = await fetch(
          `/api/quick-search?q=${encodeURIComponent(trimmed)}&fgCode=${encodeURIComponent(
            fgCode
          )}`
        );
        const data = await res.json();
        if (data.result === 0) {
          setResults({
            matches: data.matches || [],
            channels: data.channels || [],
            movies: data.movies || [],
            series: data.series || [],
          });
        }
      } catch (err) {
        console.error('Quick search error:', err);
      } finally {
        setLoading(false);
      }
    },
    [fgCode]
  );

  // Handle typing with 180ms debounce for ultra smooth suggestions
  const handleQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newQuery = e.target.value;
    setQuery(newQuery);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    if (!newQuery.trim()) {
      setResults({ matches: [], channels: [], movies: [], series: [] });
      setLoading(false);
      return;
    }

    setLoading(true);
    debounceTimerRef.current = setTimeout(() => {
      executeSearch(newQuery);
    }, 180);
  };

  const handleSelectTag = (tagQuery: string) => {
    setQuery(tagQuery);
    saveRecentSearch(tagQuery);
    executeSearch(tagQuery);
  };

  const handleFullSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = query.trim();
    if (!clean) return;
    saveRecentSearch(clean);
    onFullSearchSubmit(clean);
    onClose();
  };

  if (!isOpen) return null;

  const totalResultsCount =
    results.matches.length +
    results.channels.length +
    results.movies.length +
    results.series.length;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-8 sm:pt-16 px-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      {/* Background click listener */}
      <div className="fixed inset-0" onClick={onClose} />

      {/* Spotlight Search Panel */}
      <div className="relative w-full max-w-2xl bg-[#0F172A] border border-slate-700/80 rounded-2xl shadow-2xl shadow-blue-950/50 overflow-hidden flex flex-col max-h-[85vh] z-10 ring-1 ring-blue-500/20">
        {/* Top Input Bar */}
        <form
          onSubmit={handleFullSearch}
          className="relative flex items-center gap-3 px-4 py-3.5 border-b border-slate-800 bg-[#121B2D]"
        >
          <Search className="w-5 h-5 text-blue-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={handleQueryChange}
            placeholder="ابحث عن مباراة، قناة، فيلم، أو مسلسل (مثال: ريال مدريد، بي إن، أكشن...)"
            className="flex-1 bg-transparent border-0 text-sm sm:text-base text-white placeholder:text-slate-400 focus:outline-hidden font-medium"
          />

          {loading && (
            <Loader2 className="w-4 h-4 text-blue-400 animate-spin shrink-0" />
          )}

          {query && !loading && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setResults({ matches: [], channels: [], movies: [], series: [] });
                inputRef.current?.focus();
              }}
              className="p-1 text-slate-400 hover:text-white rounded-md hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              title="مسح النص"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-2 py-1 text-xs font-mono text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-md border border-slate-700 transition-colors cursor-pointer shrink-0"
          >
            ESC
          </button>
        </form>

        {/* Scrollable Content Zone */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5 divide-y divide-slate-800/60">
          {/* Default State: When query is empty -> Popular Tags + Recent Searches */}
          {!query.trim() && (
            <div className="space-y-5">
              {/* Popular Search Tags */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>كلمات واقتراحات شائعة</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {POPULAR_SEARCH_TAGS.map((tag) => {
                    const Icon = tag.icon;
                    return (
                      <button
                        key={tag.label}
                        type="button"
                        onClick={() => handleSelectTag(tag.query)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900/90 hover:bg-blue-600/20 text-slate-300 hover:text-blue-300 border border-slate-800 hover:border-blue-500/40 transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
                      >
                        <Icon className="w-3.5 h-3.5 text-blue-400" />
                        <span>{tag.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Recent Searches */}
              {recentSearches.length > 0 && (
                <div className="pt-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
                    <div className="flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5 text-blue-400" />
                      <span>عمليات البحث الأخيرة</span>
                    </div>
                    <button
                      type="button"
                      onClick={clearRecentSearches}
                      className="text-[11px] text-slate-400 hover:text-rose-400 flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>مسح السجل</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {recentSearches.map((item, idx) => (
                      <button
                        key={`${item}_${idx}`}
                        type="button"
                        onClick={() => handleSelectTag(item)}
                        className="px-2.5 py-1 rounded-md text-xs bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Clock className="w-3 h-3 text-slate-400" />
                        <span>{item}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Active Search Results: Matches, Channels, Movies, Series */}
          {query.trim() && (
            <div className="space-y-5 pt-1">
              {loading && totalResultsCount === 0 && (
                <div className="py-12 text-center text-slate-400 text-xs flex flex-col items-center gap-2">
                  <Loader2 className="w-6 h-6 text-blue-500 animate-spin" />
                  <span>جاري البحث الفوري في القنوات، المباريات، والأفلام...</span>
                </div>
              )}

              {!loading && totalResultsCount === 0 && (
                <div className="py-12 text-center text-slate-400 text-xs space-y-2">
                  <p className="text-sm font-semibold text-slate-300">
                    لم نجد نتائج مطابقة لـ "{query}"
                  </p>
                  <p className="text-slate-400">
                    جرّب البحث بكلمة أخرى، مثل اسم الفريق أو القناة أو الفيلم.
                  </p>
                </div>
              )}

              {/* 1. Matches Suggestions */}
              {results.matches.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-amber-400">
                    <span className="flex items-center gap-1.5">
                      <Trophy className="w-3.5 h-3.5 text-amber-400" />
                      <span>مباريات اليوم المباشرة ({results.matches.length})</span>
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {results.matches.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          saveRecentSearch(query);
                          onSelectMatch(m);
                          onClose();
                        }}
                        className="p-2.5 rounded-xl bg-slate-900/90 hover:bg-blue-600/15 border border-slate-800 hover:border-blue-500/40 text-right transition-all flex items-center justify-between gap-3 group cursor-pointer"
                      >
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="text-xs font-semibold text-white truncate group-hover:text-blue-300">
                            {m.firstTeam} × {m.secondTeam}
                          </div>
                          <div className="text-[11px] text-slate-400 flex items-center gap-1.5 truncate">
                            <span className="text-amber-400">{m.time}</span>
                            <span>•</span>
                            <span className="truncate">{m.tournament}</span>
                          </div>
                        </div>
                        <span className="px-2 py-1 rounded-md bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 text-[11px] font-bold shrink-0 flex items-center gap-1 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                          <Play className="w-3 h-3 fill-current" />
                          <span>مشاهدة</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 2. TV & Sports Channels Suggestions */}
              {results.channels.length > 0 && (
                <div className="space-y-2 pt-3">
                  <div className="flex items-center justify-between text-xs font-bold text-blue-400">
                    <span className="flex items-center gap-1.5">
                      <Tv className="w-3.5 h-3.5 text-blue-400" />
                      <span>القنوات التلفزيونية والرياضية ({results.channels.length})</span>
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {results.channels.map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => {
                          saveRecentSearch(query);
                          onSelectChannel(ch);
                          onClose();
                        }}
                        className="p-2 rounded-xl bg-slate-900/90 hover:bg-blue-600/15 border border-slate-800 hover:border-blue-500/40 text-right transition-all flex items-center gap-3 group cursor-pointer"
                      >
                        <div className="w-9 h-9 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-center shrink-0 overflow-hidden">
                          {ch.image ? (
                            <img
                              src={ch.image}
                              alt={ch.name}
                              className="w-full h-full object-contain p-0.5"
                              onError={(e) => {
                                (e.target as HTMLElement).style.display = 'none';
                              }}
                            />
                          ) : (
                            <Tv className="w-4 h-4 text-slate-500" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold text-white truncate group-hover:text-blue-300">
                            {ch.name}
                          </div>
                          {ch.badge && (
                            <div className="text-[10px] text-emerald-400 font-mono truncate">
                              {ch.badge}
                            </div>
                          )}
                        </div>
                        <Play className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-400 shrink-0 ml-1" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 3. Movies Suggestions */}
              {results.movies.length > 0 && (
                <div className="space-y-2 pt-3">
                  <div className="flex items-center justify-between text-xs font-bold text-rose-400">
                    <span className="flex items-center gap-1.5">
                      <Film className="w-3.5 h-3.5 text-rose-400" />
                      <span>الأفلام السينمائية ({results.movies.length})</span>
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {results.movies.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          saveRecentSearch(query);
                          onSelectMovie(m);
                          onClose();
                        }}
                        className="p-2 rounded-xl bg-slate-900/90 hover:bg-rose-600/15 border border-slate-800 hover:border-rose-500/40 text-right transition-all flex items-center gap-3 group cursor-pointer"
                      >
                        <div className="w-9 h-12 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-center shrink-0 overflow-hidden">
                          {m.image ? (
                            <img
                              src={m.image}
                              alt={m.name}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.target as HTMLElement).style.display = 'none';
                              }}
                            />
                          ) : (
                            <Film className="w-4 h-4 text-slate-500" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold text-white truncate group-hover:text-rose-300">
                            {m.name}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {m.badge || 'فيلم HD'}
                          </div>
                        </div>
                        <span className="text-[11px] font-bold text-rose-400 px-2 py-1 rounded bg-rose-500/10 border border-rose-500/20 group-hover:bg-rose-600 group-hover:text-white transition-colors">
                          تشغيل
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 4. Series Suggestions */}
              {results.series.length > 0 && (
                <div className="space-y-2 pt-3">
                  <div className="flex items-center justify-between text-xs font-bold text-indigo-400">
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                      <span>المسلسلات ({results.series.length})</span>
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {results.series.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          saveRecentSearch(query);
                          onSelectSeries(s);
                          onClose();
                        }}
                        className="p-2 rounded-xl bg-slate-900/90 hover:bg-indigo-600/15 border border-slate-800 hover:border-indigo-500/40 text-right transition-all flex items-center gap-3 group cursor-pointer"
                      >
                        <div className="w-9 h-12 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-center shrink-0 overflow-hidden">
                          {s.image ? (
                            <img
                              src={s.image}
                              alt={s.name}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.target as HTMLElement).style.display = 'none';
                              }}
                            />
                          ) : (
                            <Sparkles className="w-4 h-4 text-slate-500" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold text-white truncate group-hover:text-indigo-300">
                            {s.name}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {s.badge || 'مسلسل كامل'}
                          </div>
                        </div>
                        <span className="text-[11px] font-bold text-indigo-400 px-2 py-1 rounded bg-indigo-500/10 border border-indigo-500/20 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                          الحلقات
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer: Bottom Full Search Action */}
        {query.trim() && (
          <div className="p-3 bg-[#121B2D] border-t border-slate-800 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={handleFullSearch}
              className="text-blue-400 hover:text-blue-300 font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>عرض جميع النتائج لـ "{query}" في الصفحة</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-[11px] text-slate-400 hidden sm:inline">
              اضغط Enter للبحث الشامل
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
