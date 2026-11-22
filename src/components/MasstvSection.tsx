import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import {
  Tv,
  Film,
  Clapperboard,
  Search,
  Play,
  Star,
  ArrowRight,
  RefreshCw,
  Sparkles,
  Download,
  Heart,
  Layers,
  CheckCircle2,
} from 'lucide-react';
import { ServerOption } from './VideoPlayer';

export type MasstvTab = 'live' | 'movies' | 'series';

export interface MasstvCategory {
  id: string;
  rawCategoryId: string;
  name: string;
  type: 'live' | 'vod' | 'series';
}

export interface MasstvLiveChannel {
  id: string;
  streamId: number;
  name: string;
  image: string;
  categoryId: string;
  rawCategoryId: string;
  url: string;
  proxiedStreamUrl: string;
  backupRemuxUrl: string;
  agent: string;
  type: 'tv';
  badge: string;
}

export interface MasstvMovieItem {
  id: string;
  streamId: number;
  name: string;
  image: string;
  categoryId: string;
  rawCategoryId: string;
  rating: string;
  containerExtension: string;
  added: string;
  badge: string;
  directStreamUrl: string;
  remuxStreamUrl: string;
  rawUrl: string;
  backupRemuxUrl?: string;
  proxiedStreamUrl?: string;
}

export interface MasstvSeriesItem {
  id: string;
  seriesId: number;
  name: string;
  image: string;
  categoryId: string;
  rawCategoryId: string;
  rating: string;
  plot: string;
  cast: string;
  genre: string;
  releaseDate: string;
  badge: string;
}

export interface MasstvEpisodeItem {
  id: string;
  episodeId: string;
  name: string;
  season: number;
  episodeNum: number;
  containerExtension: string;
  image: string;
  duration: string;
  directStreamUrl: string;
  remuxStreamUrl: string;
  rawUrl: string;
  backupRemuxUrl?: string;
  proxiedStreamUrl?: string;
}

interface MasstvPlayPayload {
  id: string;
  name: string;
  image: string;
  topicName: string;
  proxiedStreamUrl: string;
  rawStreamUrl: string;
  mediaType: 'hls' | 'mp4';
  downloadUrl?: string | null;
  options: ServerOption[];
  activeOptionIndex: number;
}

interface MasstvSectionProps {
  activeTab: MasstvTab;
  onChangeTab: (tab: MasstvTab) => void;
  liveCategories: MasstvCategory[];
  vodCategories: MasstvCategory[];
  seriesCategories: MasstvCategory[];
  selectedCategoryId: string;
  onSelectCategory: (catId: string) => void;
  activeStreamId: string | null;
  onPlayStream: (payload: MasstvPlayPayload) => void;
  onToggleFavorite?: (e: React.MouseEvent, item: { id: string; name: string; image: string; url: string }) => void;
  isFavorite?: (id: string) => boolean;
}

const AutoScrollingCinemaMarquee: React.FC<{
  items: Array<{ id: string; name: string; image: string; badge?: string }>;
  accentColor: 'indigo' | 'purple';
  onSelect: (id: string) => void;
}> = ({ items, accentColor, onSelect }) => {
  const rowRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(false);
  const dirRef = useRef(1);
  const subPxRef = useRef(0);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const checkDesktop = () => {
      if (typeof window === 'undefined') return false;
      if (window.innerWidth <= 1024) return false;
      if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return false;
      if ('ontouchstart' in window || navigator.maxTouchPoints > 0) return false;
      return true;
    };
    setIsDesktop(checkDesktop());
  }, []);

  useEffect(() => {
    if (!isDesktop) return;
    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(50, Math.max(8, now - lastTime));
      lastTime = now;
      const el = rowRef.current;
      if (el && !pausedRef.current && !document.hidden) {
        const maxScroll = el.scrollWidth - el.clientWidth;
        if (maxScroll > 20) {
          subPxRef.current += dt * 0.036;
          if (subPxRef.current >= 1) {
            const delta = Math.floor(subPxRef.current);
            subPxRef.current -= delta;
            const prev = el.scrollLeft;
            el.scrollLeft -= delta * dirRef.current;
            if (Math.abs(el.scrollLeft - prev) < 0.5) {
              dirRef.current = -dirRef.current;
            }
          }
        }
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [items, isDesktop]);

  if (!isDesktop || items.length < 3) return null;
  const loopItems = items.length < 10 ? [...items, ...items] : items.slice(0, 18);

  return (
    <div className="hidden lg:block bg-gradient-to-br from-[#0e1525] to-[#090e1a] border border-sky-500/25 rounded-2xl p-3.5 sm:p-4 shadow-xl overflow-hidden">
      <div className="flex items-center justify-between gap-2 flex-wrap mb-3 px-1">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-amber-500/15 text-amber-300 border border-amber-500/35">
            🎞️ شريط سينمائي متحرك
          </span>
          <span className="text-xs sm:text-sm font-extrabold text-slate-100">
            عروض وبوسترات القسم المتحركة تلقائياً
          </span>
        </div>
        <span className="text-[11px] font-semibold text-slate-400">
          مرر الماوس أو إصبعك للتوقف وتكبير البوستر ✨
        </span>
      </div>

      <div
        ref={rowRef}
        onMouseEnter={() => { pausedRef.current = true; }}
        onMouseLeave={() => { pausedRef.current = false; }}
        onTouchStart={() => { pausedRef.current = true; }}
        onTouchEnd={() => {
          setTimeout(() => { pausedRef.current = false; }, 1500);
        }}
        className="flex items-center gap-3.5 overflow-x-auto py-2 px-1 no-scrollbar select-none"
      >
        {loopItems.map((item, idx) => (
          <div
            key={`${item.id}_${idx}`}
            onClick={() => onSelect(item.id)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelect(item.id);
              }
            }}
            title={item.name}
            className={`group/poster shrink-0 w-28 sm:w-32 aspect-[2/3] rounded-xl overflow-hidden bg-slate-900 border border-slate-800/90 relative cursor-pointer transition-all duration-300 hover:scale-110 hover:-translate-y-1.5 hover:z-20 ${
              accentColor === 'indigo'
                ? 'hover:border-sky-400 hover:shadow-xl hover:shadow-sky-500/25'
                : 'hover:border-purple-400 hover:shadow-xl hover:shadow-purple-500/25'
            }`}
          >
            {item.badge && (
              <span className="absolute top-1.5 right-1.5 z-10 px-1.5 py-0.5 rounded bg-black/80 text-amber-300 text-[9px] font-extrabold border border-amber-500/30">
                {item.badge}
              </span>
            )}
            {item.image ? (
              <img
                src={item.image}
                alt={item.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Film className="w-8 h-8 text-slate-600" />
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 p-2 pt-5 bg-gradient-to-t from-slate-950 via-slate-950/80 to-transparent opacity-90 group-hover/poster:opacity-100 transition-opacity">
              <div className="text-[11px] font-extrabold text-white truncate text-center">
                {item.name}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const MasstvSection: React.FC<MasstvSectionProps> = ({
  activeTab,
  onChangeTab,
  liveCategories,
  vodCategories,
  seriesCategories,
  selectedCategoryId,
  onSelectCategory,
  activeStreamId,
  onPlayStream,
  onToggleFavorite,
  isFavorite,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [page, setPage] = useState(1);

  // Data lists
  const [liveChannels, setLiveChannels] = useState<MasstvLiveChannel[]>([]);
  const [totalLive, setTotalLive] = useState(0);
  const [loadingLive, setLoadingLive] = useState(false);

  const [movies, setMovies] = useState<MasstvMovieItem[]>([]);
  const [totalMovies, setTotalMovies] = useState(0);
  const [hasMoreMovies, setHasMoreMovies] = useState(false);
  const [loadingMovies, setLoadingMovies] = useState(false);

  const [seriesList, setSeriesList] = useState<MasstvSeriesItem[]>([]);
  const [totalSeries, setTotalSeries] = useState(0);
  const [hasMoreSeries, setHasMoreSeries] = useState(false);
  const [loadingSeries, setLoadingSeries] = useState(false);

  // Selected Series Detail
  const [selectedSeries, setSelectedSeries] = useState<MasstvSeriesItem | null>(null);
  const [seriesDetailInfo, setSeriesDetailInfo] = useState<{
    title: string;
    cover: string;
    plot: string;
    cast: string;
    genre: string;
    rating: string;
  } | null>(null);
  const [episodes, setEpisodes] = useState<MasstvEpisodeItem[]>([]);
  const [selectedSeason, setSelectedSeason] = useState<number | 'all'>('all');
  const [loadingEpisodes, setLoadingEpisodes] = useState(false);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
      setPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Reset page & series detail when tab or category changes
  useEffect(() => {
    setPage(1);
    if (activeTab !== 'series') {
      setSelectedSeries(null);
    }
  }, [activeTab, selectedCategoryId]);

  // Fetch Live TV Channels
  const fetchLive = useCallback(async (catId: string, q: string) => {
    setLoadingLive(true);
    try {
      const params = new URLSearchParams({
        categoryId: q ? 'all' : catId || 'all',
        q,
        limit: q ? '400' : '500',
      });
      const res = await fetch(`/api/masstv/live?${params.toString()}`);
      const data = await res.json();
      if (Array.isArray(data.channels)) {
        setLiveChannels(data.channels);
        setTotalLive(data.total || data.channels.length);
      }
    } catch (err) {
      console.error('Failed to load MASSTV live channels:', err);
    } finally {
      setLoadingLive(false);
    }
  }, []);

  // Fetch VOD Movies
  const fetchMovies = useCallback(async (catId: string, q: string, pageNum: number) => {
    setLoadingMovies(true);
    try {
      const params = new URLSearchParams({
        categoryId: q ? 'all' : catId || 'all',
        q,
        page: String(pageNum),
        limit: '60',
      });
      const res = await fetch(`/api/masstv/movies?${params.toString()}`);
      const data = await res.json();
      if (Array.isArray(data.movies)) {
        setMovies(data.movies);
        setTotalMovies(data.total || data.movies.length);
        setHasMoreMovies(Boolean(data.hasMore));
      }
    } catch (err) {
      console.error('Failed to load MASSTV movies:', err);
    } finally {
      setLoadingMovies(false);
    }
  }, []);

  // Fetch Series List
  const fetchSeries = useCallback(async (catId: string, q: string, pageNum: number) => {
    setLoadingSeries(true);
    try {
      const params = new URLSearchParams({
        categoryId: q ? 'all' : catId || 'all',
        q,
        page: String(pageNum),
        limit: '60',
      });
      const res = await fetch(`/api/masstv/series?${params.toString()}`);
      const data = await res.json();
      if (Array.isArray(data.series)) {
        setSeriesList(data.series);
        setTotalSeries(data.total || data.series.length);
        setHasMoreSeries(Boolean(data.hasMore));
      }
    } catch (err) {
      console.error('Failed to load MASSTV series:', err);
    } finally {
      setLoadingSeries(false);
    }
  }, []);

  // Fetch Episodes for a Series
  const openSeriesEpisodes = useCallback(async (series: MasstvSeriesItem) => {
    setSelectedSeries(series);
    setLoadingEpisodes(true);
    setEpisodes([]);
    setSelectedSeason('all');
    try {
      const res = await fetch(`/api/masstv/series/${encodeURIComponent(series.id)}`);
      const data = await res.json();
      if (data.info) {
        setSeriesDetailInfo(data.info);
      } else {
        setSeriesDetailInfo({
          title: series.name,
          cover: series.image,
          plot: series.plot,
          cast: series.cast,
          genre: series.genre,
          rating: series.rating,
        });
      }
      if (Array.isArray(data.episodes)) {
        setEpisodes(data.episodes);
        const seasons = Array.from(new Set(data.episodes.map((e: MasstvEpisodeItem) => e.season))).sort(
          (a: any, b: any) => Number(a) - Number(b)
        );
        if (seasons.length > 1) {
          setSelectedSeason(Number(seasons[0]));
        }
      }
    } catch (err) {
      console.error('Failed to load MASSTV series episodes:', err);
    } finally {
      setLoadingEpisodes(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'live') {
      fetchLive(selectedCategoryId, debouncedQuery);
    } else if (activeTab === 'movies') {
      fetchMovies(selectedCategoryId, debouncedQuery, page);
    } else if (activeTab === 'series' && !selectedSeries) {
      fetchSeries(selectedCategoryId, debouncedQuery, page);
    }
  }, [activeTab, selectedCategoryId, debouncedQuery, page, selectedSeries, fetchLive, fetchMovies, fetchSeries]);

  const currentCategories = useMemo(() => {
    if (activeTab === 'live') return liveCategories;
    if (activeTab === 'movies') return vodCategories;
    return seriesCategories;
  }, [activeTab, liveCategories, vodCategories, seriesCategories]);

  const activeCategoryName = useMemo(() => {
    if (debouncedQuery) return `نتائج البحث عن "${debouncedQuery}"`;
    if (selectedCategoryId === 'all') {
      return activeTab === 'live'
        ? 'جميع باقات البث المباشر (85 باقة)'
        : activeTab === 'movies'
        ? 'جميع أقسام الأفلام VOD (113 قسم)'
        : 'جميع أقسام المسلسلات (54 قسم)';
    }
    return (
      currentCategories.find((c) => c.id === selectedCategoryId || c.rawCategoryId === selectedCategoryId)?.name ||
      'القسم المختار'
    );
  }, [debouncedQuery, selectedCategoryId, activeTab, currentCategories]);

  const availableSeasons = useMemo(() => {
    const s = Array.from(new Set(episodes.map((e) => e.season))).sort((a, b) => a - b);
    return s;
  }, [episodes]);

  const filteredEpisodes = useMemo(() => {
    if (selectedSeason === 'all') return episodes;
    return episodes.filter((e) => e.season === selectedSeason);
  }, [episodes, selectedSeason]);

  // Play handlers (0ms instant start)
  const handlePlayLiveChannel = async (ch: MasstvLiveChannel) => {
    try {
      const res = await fetch('/api/resolve-channel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channelId: ch.id, channelName: ch.name }),
      });
      const d = await res.json();
      if (d && d.result === 0 && Array.isArray(d.options) && d.options.length > 0) {
        onPlayStream({
          id: ch.id,
          name: ch.name,
          image: ch.image,
          topicName: `${ch.badge || 'MASSTV مباشر'} • ${activeCategoryName}`,
          proxiedStreamUrl: d.proxiedStreamUrl,
          rawStreamUrl: d.streamUrl,
          mediaType: d.mediaType || 'hls',
          downloadUrl: null,
          options: d.options,
          activeOptionIndex: d.activeOptionIndex || 0,
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
    } catch {}

    const options: ServerOption[] = [
      {
        index: 0,
        label: '🚀 سيرفر MASSTV 1 - بث مباشر فوري (HLS)',
        baseLabel: 'سيرفر MASSTV 1',
        quality: 'FHD',
        agent: 'VLC',
        healthy: true,
        latencyMs: 12,
        streamUrl: ch.proxiedStreamUrl,
      },
      {
        index: 1,
        label: '🛠️ سيرفر MASSTV 2 - متوافق شامل (MP4 Stream)',
        baseLabel: 'سيرفر MASSTV 2',
        quality: 'HD',
        agent: 'FFMPEG',
        healthy: true,
        latencyMs: 35,
        streamUrl: ch.backupRemuxUrl,
      },
    ];
    onPlayStream({
      id: ch.id,
      name: ch.name,
      image: ch.image,
      topicName: `MASSTV مباشر • ${activeCategoryName}`,
      proxiedStreamUrl: ch.proxiedStreamUrl,
      rawStreamUrl: ch.url,
      mediaType: 'hls',
      downloadUrl: null,
      options,
      activeOptionIndex: 0,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePlayMovie = (movie: MasstvMovieItem) => {
    const isMkv = (movie.containerExtension || '').toLowerCase() === 'mkv';
    const remuxUrl = movie.backupRemuxUrl || movie.remuxStreamUrl;
    const directUrl = movie.directStreamUrl || movie.proxiedStreamUrl;

    const remuxOption: ServerOption = {
      index: 0,
      label: '⚡ سيرفر 1 - تشغيل متوافق وفوري للمتصفح (MP4 Full HD)',
      baseLabel: 'سيرفر 1 متوافق',
      quality: 'FHD',
      agent: 'FFMPEG',
      healthy: true,
      latencyMs: 25,
      streamUrl: remuxUrl,
    };

    const directOption: ServerOption = {
      index: 1,
      label: isMkv
        ? '📱 سيرفر 2 - بث مباشر خام MKV (لتطبيقات VLC / MX Player الخارجية)'
        : '🚀 سيرفر 2 - تشغيل فوري مباشر أصلي',
      baseLabel: 'سيرفر 2 مباشر',
      quality: 'FHD',
      agent: 'VLC',
      healthy: true,
      latencyMs: 15,
      streamUrl: directUrl,
    };

    const options = isMkv ? [remuxOption, directOption] : [directOption, remuxOption];
    options.forEach((opt, idx) => {
      opt.index = idx;
    });

    const primaryUrl = options[0].streamUrl || remuxUrl;

    onPlayStream({
      id: movie.id,
      name: movie.name,
      image: movie.image,
      topicName: `أفلام MASSTV • ${activeCategoryName}`,
      proxiedStreamUrl: primaryUrl,
      rawStreamUrl: movie.rawUrl,
      mediaType: 'mp4',
      downloadUrl: `${directUrl}&download=1&filename=${encodeURIComponent(movie.name)}.mp4`,
      options,
      activeOptionIndex: 0,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePlayEpisode = (ep: MasstvEpisodeItem) => {
    const showTitle = selectedSeries?.name || seriesDetailInfo?.title || 'مسلسل';
    const isMkv = (ep.containerExtension || '').toLowerCase() === 'mkv';
    const remuxUrl = ep.backupRemuxUrl || ep.remuxStreamUrl;
    const directUrl = ep.directStreamUrl || ep.proxiedStreamUrl;

    const remuxOption: ServerOption = {
      index: 0,
      label: '⚡ سيرفر 1 - تشغيل متوافق وفوري للمتصفح (MP4 Full HD)',
      baseLabel: 'سيرفر 1 متوافق',
      quality: 'FHD',
      agent: 'FFMPEG',
      healthy: true,
      latencyMs: 25,
      streamUrl: remuxUrl,
    };

    const directOption: ServerOption = {
      index: 1,
      label: isMkv
        ? '📱 سيرفر 2 - بث مباشر خام MKV (لتطبيقات VLC / MX Player الخارجية)'
        : '🚀 سيرفر 2 - تشغيل فوري مباشر أصلي',
      baseLabel: 'سيرفر 2 مباشر',
      quality: 'FHD',
      agent: 'VLC',
      healthy: true,
      latencyMs: 15,
      streamUrl: directUrl,
    };

    const options = isMkv ? [remuxOption, directOption] : [directOption, remuxOption];
    options.forEach((opt, idx) => {
      opt.index = idx;
    });

    const primaryUrl = options[0].streamUrl || remuxUrl;

    onPlayStream({
      id: ep.id,
      name: `${showTitle} — ${ep.name}`,
      image: ep.image || selectedSeries?.image || '',
      topicName: `مسلسلات MASSTV • ${showTitle}`,
      proxiedStreamUrl: primaryUrl,
      rawStreamUrl: ep.rawUrl,
      mediaType: 'mp4',
      downloadUrl: `${directUrl}&download=1&filename=${encodeURIComponent(`${showTitle}-${ep.name}`)}.mp4`,
      options,
      activeOptionIndex: 0,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-5">
      {/* Top Banner & 3-Section Switcher */}
      <div className="bg-gradient-to-l from-indigo-950/70 via-[#121824] to-blue-950/60 border border-indigo-500/30 rounded-2xl p-4 sm:p-5 shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[11px] font-extrabold flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                <span>قسم MASSTV الشامل والمضمون</span>
              </span>
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                <span>تشغيل فوري 0ms + سيرفر تحويل صوت وصورة تلقائي</span>
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-white">
              مكتبة MASSTV الكاملة — {liveCategories.length || 85} باقة بث مباشر • {vodCategories.length || 113} قسم أفلام • {seriesCategories.length || 54} قسم مسلسلات
            </h2>
          </div>

          {/* Search Input inside MASSTV */}
          <div className="relative w-full lg:w-80 shrink-0">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'live'
                  ? 'ابحث في آلاف قنوات MASSTV المباشرة...'
                  : activeTab === 'movies'
                  ? 'ابحث عن أي فيلم عربي أو أجنبي...'
                  : 'ابحث عن أي مسلسل في جميع الأقسام...'
              }
              className="w-full pr-9 pl-8 py-2.5 bg-slate-950/90 border border-indigo-500/40 rounded-xl text-xs text-white placeholder:text-slate-400 focus:outline-hidden focus:border-blue-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* 3 Main Sub-Tabs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => {
              setSelectedSeries(null);
              onChangeTab('live');
            }}
            className={`p-3 rounded-xl border text-right transition-all flex items-center justify-between cursor-pointer ${
              activeTab === 'live'
                ? 'bg-blue-600 text-white border-blue-400 shadow-lg shadow-blue-600/25 ring-1 ring-blue-400'
                : 'bg-[#0d1320]/90 hover:bg-slate-800/80 text-slate-200 border-slate-800'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  activeTab === 'live' ? 'bg-white/20 text-white' : 'bg-blue-500/15 text-blue-400'
                }`}
              >
                <Tv className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-extrabold">قنوات البث المباشر</div>
                <div className={`text-[11px] ${activeTab === 'live' ? 'text-blue-100' : 'text-slate-400'}`}>
                  {liveCategories.length || 85} باقة قنوات رياضية وعربية وعالمية
                </div>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-md bg-black/30 text-[11px] font-mono font-bold">
              {liveCategories.length || 85} باقة
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedSeries(null);
              onChangeTab('movies');
            }}
            className={`p-3 rounded-xl border text-right transition-all flex items-center justify-between cursor-pointer ${
              activeTab === 'movies'
                ? 'bg-indigo-600 text-white border-indigo-400 shadow-lg shadow-indigo-600/25 ring-1 ring-indigo-400'
                : 'bg-[#0d1320]/90 hover:bg-slate-800/80 text-slate-200 border-slate-800'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  activeTab === 'movies' ? 'bg-white/20 text-white' : 'bg-indigo-500/15 text-indigo-400'
                }`}
              >
                <Film className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-extrabold">مكتبة الأفلام VOD</div>
                <div className={`text-[11px] ${activeTab === 'movies' ? 'text-indigo-100' : 'text-slate-400'}`}>
                  {vodCategories.length || 113} قسم أفلام سينمائية وبلوراي
                </div>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-md bg-black/30 text-[11px] font-mono font-bold">
              {vodCategories.length || 113} قسم
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedSeries(null);
              onChangeTab('series');
            }}
            className={`p-3 rounded-xl border text-right transition-all flex items-center justify-between cursor-pointer ${
              activeTab === 'series'
                ? 'bg-purple-600 text-white border-purple-400 shadow-lg shadow-purple-600/25 ring-1 ring-purple-400'
                : 'bg-[#0d1320]/90 hover:bg-slate-800/80 text-slate-200 border-slate-800'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  activeTab === 'series' ? 'bg-white/20 text-white' : 'bg-purple-500/15 text-purple-400'
                }`}
              >
                <Clapperboard className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-extrabold">مكتبة المسلسلات</div>
                <div className={`text-[11px] ${activeTab === 'series' ? 'text-purple-100' : 'text-slate-400'}`}>
                  {seriesCategories.length || 54} قسم مسلسلات كاملة بجميع المواسم
                </div>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-md bg-black/30 text-[11px] font-mono font-bold">
              {seriesCategories.length || 54} قسم
            </span>
          </button>
        </div>

        {/* Horizontal Quick Category Strip (All 85 / 113 / 54 categories accessible) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-1">
          <button
            type="button"
            onClick={() => {
              setSelectedSeries(null);
              onSelectCategory('all');
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              selectedCategoryId === 'all' && !debouncedQuery
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'bg-slate-900/90 hover:bg-slate-800 text-slate-300 border border-slate-800'
            }`}
          >
            🌟 عرض الكل ({currentCategories.length})
          </button>
          {currentCategories.map((cat) => {
            const active =
              !debouncedQuery &&
              (selectedCategoryId === cat.id || selectedCategoryId === cat.rawCategoryId);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedSeries(null);
                  setSearchQuery('');
                  onSelectCategory(cat.id);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white font-bold shadow-sm ring-1 ring-blue-400'
                    : 'bg-slate-900/90 hover:bg-slate-800 text-slate-300 border border-slate-800'
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Section Title & Count */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          {activeTab === 'series' && selectedSeries && (
            <button
              type="button"
              onClick={() => setSelectedSeries(null)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة للمسلسلات</span>
            </button>
          )}
          <h3 className="text-base font-bold text-white">
            {activeTab === 'series' && selectedSeries ? selectedSeries.name : activeCategoryName}
          </h3>
          <span className="text-xs text-slate-400 font-mono">
            •{' '}
            {activeTab === 'live'
              ? `${totalLive} قناة مباشرة`
              : activeTab === 'movies'
              ? `${totalMovies} فيلم`
              : selectedSeries
              ? `${episodes.length} حلقة`
              : `${totalSeries} مسلسل`}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            if (activeTab === 'live') fetchLive(selectedCategoryId, debouncedQuery);
            else if (activeTab === 'movies') fetchMovies(selectedCategoryId, debouncedQuery, page);
            else if (selectedSeries) openSeriesEpisodes(selectedSeries);
            else fetchSeries(selectedCategoryId, debouncedQuery, page);
          }}
          className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${
              loadingLive || loadingMovies || loadingSeries || loadingEpisodes ? 'animate-spin' : ''
            }`}
          />
          <span>تحديث القائمة</span>
        </button>
      </div>

      {/* TAB 1: LIVE TV CHANNELS (85 CATEGORIES) */}
      {activeTab === 'live' && (
        loadingLive ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
            {Array.from({ length: 15 }).map((_, idx) => (
              <div
                key={idx}
                className="h-24 bg-[#121824] border border-slate-800/60 rounded-xl animate-pulse p-3"
              />
            ))}
          </div>
        ) : liveChannels.length === 0 ? (
          <div className="bg-[#121824] border border-slate-800/80 rounded-xl p-10 text-center space-y-2">
            <Tv className="w-10 h-10 text-slate-600 mx-auto" />
            <p className="text-sm font-semibold text-slate-200">لا توجد قنوات مطابقة في هذا القسم</p>
            <p className="text-xs text-slate-400">جرب اختيار باقة أخرى أو البحث باسم القناة في الأعلى.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
            {liveChannels.map((ch) => {
              const isPlaying = activeStreamId === ch.id;
              const fav = isFavorite ? isFavorite(ch.id) : false;
              return (
                <div
                  key={ch.id}
                  onClick={() => handlePlayLiveChannel(ch)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handlePlayLiveChannel(ch);
                    }
                  }}
                  className={`group relative flex flex-col justify-between p-3.5 rounded-xl border transition-all text-right cursor-pointer ${
                    isPlaying
                      ? 'bg-blue-600/20 border-blue-500 shadow-lg shadow-blue-600/10 ring-1 ring-blue-400'
                      : 'bg-[#121824] hover:bg-[#192132] border-slate-800/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="w-12 h-12 rounded-lg bg-slate-900 border border-slate-800/90 flex items-center justify-center overflow-hidden shrink-0">
                      {ch.image ? (
                        <img
                          src={ch.image}
                          alt={ch.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain p-1"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <Tv className="w-5 h-5 text-blue-400" />
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold">
                        LIVE
                      </span>
                      {onToggleFavorite && (
                        <button
                          type="button"
                          onClick={(e) =>
                            onToggleFavorite(e, {
                              id: ch.id,
                              name: ch.name,
                              image: ch.image,
                              url: ch.url,
                            })
                          }
                          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                            fav
                              ? 'text-rose-500 bg-rose-500/10'
                              : 'text-slate-500 hover:text-slate-200 hover:bg-slate-800'
                          }`}
                        >
                          <Heart className={`w-4 h-4 ${fav ? 'fill-current' : ''}`} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-3">
                    <h4
                      className={`text-xs font-bold truncate ${
                        isPlaying ? 'text-blue-300' : 'text-slate-100 group-hover:text-white'
                      }`}
                      title={ch.name}
                    >
                      {ch.name}
                    </h4>
                    <div className="flex items-center justify-between mt-1">
                      <span className={`text-[10px] ${ch.badge?.includes('مدمج') ? 'text-amber-400 font-bold' : 'text-slate-400'}`}>
                        {isPlaying
                          ? '🔴 يعمل الآن بسرعة فورية'
                          : ch.badge?.includes('مدمج')
                          ? '🌟 مدمج من المصدرين (10 سيرفرات)'
                          : 'تشغيل فوري • سيرفرين'}
                      </span>
                      <Play className="w-3.5 h-3.5 text-blue-400 opacity-75 group-hover:opacity-100" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* TAB 2: VOD MOVIES LIBRARY (113 CATEGORIES) */}
      {activeTab === 'movies' && (
        loadingMovies ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
            {Array.from({ length: 10 }).map((_, i) => (
              <div
                key={i}
                className="aspect-[3/4] bg-[#121824] border border-slate-800/60 rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : movies.length === 0 ? (
          <div className="bg-[#121824] border border-slate-800/80 rounded-xl p-10 text-center space-y-2">
            <Film className="w-10 h-10 text-slate-600 mx-auto" />
            <p className="text-sm font-semibold text-slate-200">لا توجد أفلام مطابقة في هذا القسم</p>
          </div>
        ) : (
          <div className="space-y-6">
            <AutoScrollingCinemaMarquee
              items={movies}
              accentColor="indigo"
              onSelect={(movieId) => {
                const found = movies.find((m) => m.id === movieId);
                if (found) handlePlayMovie(found);
              }}
            />
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
              {movies.map((movie) => {
                const isPlaying = activeStreamId === movie.id;
                return (
                  <div
                    key={movie.id}
                    onClick={() => handlePlayMovie(movie)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handlePlayMovie(movie);
                      }
                    }}
                    className={`group relative bg-[#121824] hover:bg-[#192132] border rounded-xl overflow-hidden flex flex-col transition-all cursor-pointer ${
                      isPlaying
                        ? 'border-indigo-500 ring-2 ring-indigo-400/60 shadow-lg shadow-indigo-600/20'
                        : 'border-slate-800/80'
                    }`}
                  >
                    <div className="aspect-[3/4] w-full bg-slate-900 relative overflow-hidden flex items-center justify-center">
                      {movie.badge && (
                        <span className="absolute top-2 right-2 z-10 px-2 py-0.5 rounded-md bg-indigo-600/95 text-white text-[10px] font-bold shadow-md">
                          {movie.badge}
                        </span>
                      )}
                      <span className="absolute top-2 left-2 z-10 px-1.5 py-0.5 rounded bg-black/80 text-emerald-300 text-[10px] font-mono font-bold border border-emerald-500/30">
                        {movie.containerExtension.toUpperCase()}
                      </span>

                      {movie.image ? (
                        <img
                          src={movie.image}
                          alt={movie.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <Film className="w-10 h-10 text-slate-600" />
                      )}

                      {/* Play overlay */}
                      <div className="absolute inset-0 bg-black/25 group-hover:bg-black/45 transition-colors flex items-center justify-center">
                        <div className="w-11 h-11 rounded-full bg-indigo-600/90 group-hover:bg-indigo-500 text-white flex items-center justify-center shadow-xl transition-transform group-hover:scale-110">
                          <Play className="w-5 h-5 fill-current ml-0.5" />
                        </div>
                      </div>
                    </div>

                    <div className="p-3 flex-1 flex flex-col justify-between gap-1.5">
                      <h4
                        className="text-xs font-bold text-slate-100 group-hover:text-indigo-300 line-clamp-2 leading-snug"
                        title={movie.name}
                      >
                        {movie.name}
                      </h4>
                      <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-800/60">
                        <span>{isPlaying ? '🔴 يعمل الآن' : '🚀 تشغيل فوري'}</span>
                        <span className="text-indigo-400 font-semibold">سيرفرين متاحين</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Movies Pagination */}
            {(page > 1 || hasMoreMovies) && (
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-4 py-2 rounded-lg bg-[#121824] hover:bg-slate-800 disabled:opacity-40 text-xs font-bold text-slate-200 border border-slate-800 cursor-pointer"
                >
                  الصفحة السابقة
                </button>
                <span className="text-xs text-slate-400 font-mono">صفحة {page}</span>
                <button
                  type="button"
                  disabled={!hasMoreMovies}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-4 py-2 rounded-lg bg-[#121824] hover:bg-slate-800 disabled:opacity-40 text-xs font-bold text-slate-200 border border-slate-800 cursor-pointer"
                >
                  الصفحة التالية
                </button>
              </div>
            )}
          </div>
        )
      )}

      {/* TAB 3: SERIES LIBRARY (54 CATEGORIES) & SEASONS/EPISODES */}
      {activeTab === 'series' && (
        selectedSeries ? (
          <div className="space-y-5">
            {/* Series Info Card */}
            <div className="bg-[#121824] border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row gap-5">
              <div className="w-32 sm:w-40 aspect-[3/4] rounded-xl overflow-hidden bg-slate-900 border border-slate-800 shrink-0 mx-auto sm:mx-0">
                {(seriesDetailInfo?.cover || selectedSeries.image) ? (
                  <img
                    src={seriesDetailInfo?.cover || selectedSeries.image}
                    alt={selectedSeries.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Clapperboard className="w-10 h-10 text-slate-600" />
                  </div>
                )}
              </div>

              <div className="flex-1 space-y-3 text-right">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-md bg-purple-600/20 border border-purple-500/40 text-purple-300 text-xs font-bold">
                    مسلسل كامل • {episodes.length} حلقة
                  </span>
                  {(seriesDetailInfo?.rating || selectedSeries.rating) && (
                    <span className="px-2.5 py-0.5 rounded-md bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-bold">
                      ⭐ {seriesDetailInfo?.rating || selectedSeries.rating}
                    </span>
                  )}
                  {(seriesDetailInfo?.genre || selectedSeries.genre) && (
                    <span className="px-2.5 py-0.5 rounded-md bg-slate-800 text-slate-300 text-xs">
                      {seriesDetailInfo?.genre || selectedSeries.genre}
                    </span>
                  )}
                </div>

                <h3 className="text-lg font-extrabold text-white">{selectedSeries.name}</h3>

                {(seriesDetailInfo?.plot || selectedSeries.plot) && (
                  <p className="text-xs text-slate-300 leading-relaxed line-clamp-3">
                    {seriesDetailInfo?.plot || selectedSeries.plot}
                  </p>
                )}

                {/* Season Selector Tabs */}
                {availableSeasons.length > 1 && (
                  <div className="pt-2 space-y-1.5">
                    <div className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-purple-400" />
                      <span>اختر الموسم:</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedSeason('all')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                          selectedSeason === 'all'
                            ? 'bg-purple-600 text-white shadow-sm'
                            : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
                        }`}
                      >
                        كل المواسم ({episodes.length})
                      </button>
                      {availableSeasons.map((seasonNum) => (
                        <button
                          key={seasonNum}
                          type="button"
                          onClick={() => setSelectedSeason(seasonNum)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                            selectedSeason === seasonNum
                              ? 'bg-purple-600 text-white shadow-sm'
                              : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
                          }`}
                        >
                          الموسم {seasonNum}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Episodes Grid */}
            {loadingEpisodes ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {Array.from({ length: 12 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-16 bg-[#121824] border border-slate-800/60 rounded-xl animate-pulse"
                  />
                ))}
              </div>
            ) : filteredEpisodes.length === 0 ? (
              <div className="bg-[#121824] border border-slate-800/80 rounded-xl p-10 text-center space-y-2">
                <Clapperboard className="w-10 h-10 text-slate-600 mx-auto" />
                <p className="text-sm font-semibold text-slate-200">لا توجد حلقات متاحة حالياً</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {filteredEpisodes.map((ep) => {
                  const isPlayingEp = activeStreamId === ep.id;
                  return (
                    <button
                      key={ep.id}
                      type="button"
                      onClick={() => handlePlayEpisode(ep)}
                      className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-2.5 text-right w-full cursor-pointer group ${
                        isPlayingEp
                          ? 'bg-purple-600/25 text-white border-purple-500 font-bold shadow-md ring-1 ring-purple-400'
                          : 'bg-[#121824] hover:bg-[#192132] text-slate-200 border-slate-800/80 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`p-2 rounded-lg shrink-0 ${
                            isPlayingEp
                              ? 'bg-purple-600 text-white'
                              : 'bg-slate-800/80 text-purple-400 group-hover:bg-purple-600/20'
                          }`}
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{ep.name}</div>
                          <div className="text-[10px] text-slate-400">
                            الموسم {ep.season} • الحلقة {ep.episodeNum} ({ep.containerExtension.toUpperCase()})
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-md shrink-0 ${
                          isPlayingEp
                            ? 'bg-purple-500/30 text-purple-200 border border-purple-400/40'
                            : 'text-slate-400 group-hover:text-white'
                        }`}
                      >
                        {isPlayingEp ? 'يعمل الآن' : 'تشغيل'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : loadingSeries ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
            {Array.from({ length: 10 }).map((_, i) => (
              <div
                key={i}
                className="aspect-[3/4] bg-[#121824] border border-slate-800/60 rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : seriesList.length === 0 ? (
          <div className="bg-[#121824] border border-slate-800/80 rounded-xl p-10 text-center space-y-2">
            <Clapperboard className="w-10 h-10 text-slate-600 mx-auto" />
            <p className="text-sm font-semibold text-slate-200">لا توجد مسلسلات مطابقة في هذا القسم</p>
          </div>
        ) : (
          <div className="space-y-6">
            <AutoScrollingCinemaMarquee
              items={seriesList}
              accentColor="purple"
              onSelect={(seriesId) => {
                const found = seriesList.find((s) => s.id === seriesId);
                if (found) openSeriesEpisodes(found);
              }}
            />
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
              {seriesList.map((series) => (
                <div
                  key={series.id}
                  onClick={() => openSeriesEpisodes(series)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openSeriesEpisodes(series);
                    }
                  }}
                  className="group relative bg-[#121824] hover:bg-[#192132] border border-slate-800/80 rounded-xl overflow-hidden flex flex-col transition-all cursor-pointer"
                >
                  <div className="aspect-[3/4] w-full bg-slate-900 relative overflow-hidden flex items-center justify-center">
                    {series.badge && (
                      <span className="absolute top-2 right-2 z-10 px-2 py-0.5 rounded-md bg-purple-600/95 text-white text-[10px] font-bold shadow-md">
                        {series.badge}
                      </span>
                    )}
                    {series.image ? (
                      <img
                        src={series.image}
                        alt={series.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <Clapperboard className="w-10 h-10 text-slate-600" />
                    )}
                    <div className="absolute inset-0 bg-black/20 group-hover:bg-black/45 transition-colors flex items-center justify-center">
                      <div className="px-3 py-1.5 rounded-full bg-purple-600/90 group-hover:bg-purple-500 text-white text-[11px] font-bold flex items-center gap-1.5 shadow-xl">
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>تصفح الحلقات</span>
                      </div>
                    </div>
                  </div>
                  <div className="p-3 flex-1 flex flex-col justify-between gap-1">
                    <h4
                      className="text-xs font-bold text-slate-100 group-hover:text-purple-300 line-clamp-2 leading-snug"
                      title={series.name}
                    >
                      {series.name}
                    </h4>
                    <span className="text-[10px] text-slate-400">عرض المواسم والحلقات</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Series Pagination */}
            {(page > 1 || hasMoreSeries) && (
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-4 py-2 rounded-lg bg-[#121824] hover:bg-slate-800 disabled:opacity-40 text-xs font-bold text-slate-200 border border-slate-800 cursor-pointer"
                >
                  الصفحة السابقة
                </button>
                <span className="text-xs text-slate-400 font-mono">صفحة {page}</span>
                <button
                  type="button"
                  disabled={!hasMoreSeries}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-4 py-2 rounded-lg bg-[#121824] hover:bg-slate-800 disabled:opacity-40 text-xs font-bold text-slate-200 border border-slate-800 cursor-pointer"
                >
                  الصفحة التالية
                </button>
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
};
