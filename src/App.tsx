import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  Search,
  Heart,
  Tv,
  Radio,
  Settings2,
  RefreshCw,
  FolderOpen,
  Flame,
  Trophy,
  Film,
  Newspaper,
  Globe,
  Star,
  Play,
  ArrowRight,
  Clock,
  Sparkles,
  ShieldCheck,
  Edit3,
  Megaphone,
  KeyRound,
  Lock,
  Wifi,
  ExternalLink,
  X,
} from 'lucide-react';
import { VideoPlayer, ServerOption } from './components/VideoPlayer';
import { SourceModal } from './components/SourceModal';
import { AdminDashboardModal } from './components/AdminDashboardModal';
import { AdminPanel } from './components/AdminPanel';
import { ServerLoginPage } from './components/ServerLoginPage';
import { NetworkOwnerPortal } from './components/NetworkOwnerPortal';

import { MatchCenter365Modal } from './components/MatchCenter365Modal';
import { MasstvSection, MasstvTab, MasstvCategory } from './components/MasstvSection';
import { QuickSearchModal } from './components/QuickSearchModal';

export interface Topic {
  id: string;
  name: string;
  image: string;
  badge?: string;
  isOverridden?: boolean;
  originalName?: string;
}

export interface Channel {
  id: string;
  name: string;
  url: string;
  agent: string;
  backup?: string;
  topicId: string;
  type?: 'tv' | 'radio';
  image: string;
  isCustomM3u?: boolean;
  badge?: string;
  isOverridden?: boolean;
  originalName?: string;
}

export interface SportMatch {
  id: string;
  title: string;
  tournament: string;
  time: string;
  channelId: string;
  url: string;
  firstTeam: string;
  firstTeamImage: string;
  firstTeamScore: string;
  secondTeam: string;
  secondTeamImage: string;
  secondTeamScore: string;
  game365Id?: number;
  competitionId?: number;
  competitionLogo?: string;
  status365Text?: string;
  gameTimeDisplay365?: string;
  hasLineups365?: boolean;
  hasStats365?: boolean;
  isLive365?: boolean;
}

export interface VodShow {
  id: string;
  name: string;
  image: string;
  badge?: string;
  isOverridden?: boolean;
  originalName?: string;
  tournament?: string;
  league?: string;
  shortCategory?: string;
  embedUrl?: string;
  videoUrl?: string;
  fastStreamUrl?: string;
  publishedAt?: string;
  publishedLabel?: string;
  isRecent?: boolean;
  isShort?: boolean;
  isHighlight?: boolean;
}

export interface VodEpisode {
  id: string;
  name: string;
  parentId: string;
  badge?: string;
  isOverridden?: boolean;
  originalName?: string;
}

type MainMode = 'tv' | 'matches' | 'movies' | 'radio' | 'vod' | 'masstv' | 'favorites' | 'admin' | 'portal';

export default function App() {
  const [fgCode, setFgCode] = useState<string>(() => {
    return localStorage.getItem('streampulse_fg_code') || '232425';
  });

  const [mainMode, setMainMode] = useState<MainMode>(() => {
    if (typeof window !== 'undefined') {
      const p = window.location.pathname;
      const s = new URLSearchParams(window.location.search);
      if (
        p === '/portal' ||
        p === '/network' ||
        p === '/owner' ||
        s.get('view') === 'portal' ||
        s.get('view') === 'network' ||
        s.get('view') === 'owner' ||
        window.location.hash === '#portal'
      ) {
        return 'portal';
      }
      if (
        p === '/admin' ||
        p === '/dashboard' ||
        s.get('view') === 'admin' ||
        s.get('tab') === 'admin' ||
        window.location.hash === '#admin'
      ) {
        return 'admin';
      }
    }
    return 'tv';
  });

  // TV & Radio State
  const [topics, setTopics] = useState<Topic[]>([]);
  const [selectedTopicId, setSelectedTopicId] = useState<string>('hot_now');
  const [channels, setChannels] = useState<Channel[]>([]);
  const [globalSearchResults, setGlobalSearchResults] = useState<Channel[] | null>(null);
  const [isSearchingGlobal, setIsSearchingGlobal] = useState(false);

  // Sport Matches & Highlights State
  const [matches, setMatches] = useState<SportMatch[]>([]);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [matchesTab, setMatchesTab] = useState<'schedule' | 'highlights'>('schedule');
  const [matchHighlights, setMatchHighlights] = useState<VodShow[]>([]);
  const [loadingHighlights, setLoadingHighlights] = useState(false);
  const [selectedHighlightLeague, setSelectedHighlightLeague] = useState<string>('all');

  // Dedicated Unified Movies Section State (Source 1 + Source 2 MASSTV)
  const [movieTopics, setMovieTopics] = useState<Topic[]>([]);
  const [selectedMovieTopicId, setSelectedMovieTopicId] = useState<string>('all_movies_combined');
  const [movieShows, setMovieShows] = useState<VodShow[]>([]);
  const [loadingMovieTopics, setLoadingMovieTopics] = useState(false);
  const [loadingMovieShows, setLoadingMovieShows] = useState(false);
  const [moviePage, setMoviePage] = useState<number>(1);

  // VOD (Unified Series from Source 1 + Source 2 MASSTV) State
  const [vodTopics, setVodTopics] = useState<Topic[]>([]);
  const [selectedVodTopicId, setSelectedVodTopicId] = useState<string>('all_series_combined');
  const [vodShows, setVodShows] = useState<VodShow[]>([]);
  const [selectedVodShow, setSelectedVodShow] = useState<VodShow | null>(null);
  const [vodEpisodes, setVodEpisodes] = useState<VodEpisode[]>([]);
  const [activeVodEpisode, setActiveVodEpisode] = useState<VodEpisode | null>(null);
  const [loadingVodTopics, setLoadingVodTopics] = useState(false);
  const [loadingVodShows, setLoadingVodShows] = useState(false);
  const [loadingVodEpisodes, setLoadingVodEpisodes] = useState(false);
  const [vodPage, setVodPage] = useState<number>(1);

  // Dedicated MASSTV Library State (85 Live Bouquets, 113 Movie Categories, 54 Series Categories)
  const [masstvTab, setMasstvTab] = useState<MasstvTab>('live');
  const [masstvLiveCats, setMasstvLiveCats] = useState<MasstvCategory[]>([]);
  const [masstvVodCats, setMasstvVodCats] = useState<MasstvCategory[]>([]);
  const [masstvSeriesCats, setMasstvSeriesCats] = useState<MasstvCategory[]>([]);
  const [selectedMasstvCatId, setSelectedMasstvCatId] = useState<string>('all');
  const [loadingMasstvCatalog, setLoadingMasstvCatalog] = useState<boolean>(false);

  // Custom M3U & Favorites State
  const [customChannels, setCustomChannels] = useState<Channel[]>(() => {
    try {
      const saved = localStorage.getItem('streampulse_custom_channels');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [favorites, setFavorites] = useState<Channel[]>(() => {
    try {
      const saved = localStorage.getItem('streampulse_favorites');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [showCustomList, setShowCustomList] = useState(false);
  const [topicSearch, setTopicSearch] = useState('');
  const [contentSearch, setContentSearch] = useState('');
  const [isQuickSearchOpen, setIsQuickSearchOpen] = useState(false);

  const [loadingTopics, setLoadingTopics] = useState(true);
  const [loadingChannels, setLoadingChannels] = useState(false);

  // Active Player & Stream Resolution State
  const [activeChannel, setActiveChannel] = useState<Channel | null>(null);
  const [resolvingStream, setResolvingStream] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [proxiedStreamUrl, setProxiedStreamUrl] = useState<string | null>(null);
  const [rawStreamUrl, setRawStreamUrl] = useState<string | null>(null);
  const [iframeUrl, setIframeUrl] = useState<string | null>(null);
  const [directIframeUrl, setDirectIframeUrl] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<string>('hls');
  const [serverOptions, setServerOptions] = useState<ServerOption[]>([]);
  const [activeOptionIndex, setActiveOptionIndex] = useState<number>(0);

  const [isSourceModalOpen, setIsSourceModalOpen] = useState(false);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [adminEditTarget, setAdminEditTarget] = useState<{
    id: string;
    type: 'vod' | 'channel' | 'topic';
    originalName: string;
    currentName: string;
    currentImage?: string;
    currentBadge?: string;
  } | null>(null);

  const [matchCenter365Query, setMatchCenter365Query] = useState<{
    gameId?: number;
    team1?: string;
    team2?: string;
    url?: string;
  } | null>(null);

  // Server & Subscription Status State
  const [brandName, setBrandName] = useState('نَبض البث المباشر');
  const [announcement, setAnnouncement] = useState('');
  const [requireSubscription, setRequireSubscription] = useState(false);
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [subCodeInput, setSubCodeInput] = useState(() => localStorage.getItem('streampulse_sub_code') || '');
  const [verifiedSub, setVerifiedSub] = useState<{
    code: string;
    clientName: string;
    planName: string;
    remainingDays: number;
  } | null>(null);
  const [subAuthError, setSubAuthError] = useState<string | null>(null);
  const [verifyingSub, setVerifyingSub] = useState(false);

  const [isServerAuthenticated, setIsServerAuthenticated] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(
      localStorage.getItem('streampulse_server_token') ||
      sessionStorage.getItem('streampulse_server_token')
    );
  });

  const checkServerAuth = useCallback(async () => {
    const token =
      localStorage.getItem('streampulse_server_token') ||
      sessionStorage.getItem('streampulse_server_token');
    if (!token) {
      setIsServerAuthenticated(false);
      return false;
    }
    try {
      const res = await fetch('/api/admin/auth/status?t=' + Date.now(), {
        headers: {
          Authorization: `Bearer ${token}`,
          'x-server-token': token,
        },
      });
      const data = await res.json();
      if (data.authenticated) {
        setIsServerAuthenticated(true);
        return true;
      } else {
        setIsServerAuthenticated(false);
        localStorage.removeItem('streampulse_server_token');
        sessionStorage.removeItem('streampulse_server_token');
        return false;
      }
    } catch {
      return false;
    }
  }, []);

  const fetchServerStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/server-status');
      const data = await res.json();
      if (data.settings) {
        setBrandName(data.settings.brandName || 'نَبض البث المباشر');
        setAnnouncement(data.settings.announcement || '');
        setRequireSubscription(Boolean(data.settings.requireSubscription));
        setWhatsappNumber(data.settings.whatsappNumber || '');
      }
    } catch {}
  }, []);

  // Keep server warm every 45s to avoid Cloud Run idle sleep
  useEffect(() => {
    fetchServerStatus();
    checkServerAuth();
    const savedSubCode = localStorage.getItem('streampulse_sub_code');
    if (savedSubCode) {
      fetch('/api/subscriptions/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: savedSubCode }),
      })
        .then((r) => r.json())
        .then((d) => {
          if (d.valid && d.subscription) {
            setVerifiedSub(d.subscription);
          }
        })
        .catch(() => {});
    }
    const timer = setInterval(() => {
      fetch('/api/health').catch(() => {});
    }, 45000);
    return () => clearInterval(timer);
  }, [fetchServerStatus, checkServerAuth]);

  const handleVerifySubscriptionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subCodeInput.trim()) return;
    setVerifyingSub(true);
    setSubAuthError(null);
    try {
      const res = await fetch('/api/subscriptions/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: subCodeInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        throw new Error(data.error || 'كود الاشتراك غير صالح');
      }
      setVerifiedSub(data.subscription);
      localStorage.setItem('streampulse_sub_code', data.subscription.code);
    } catch (err: any) {
      setSubAuthError(err.message);
    } finally {
      setVerifyingSub(false);
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem('streampulse_favorites', JSON.stringify(favorites));
    } catch {}
  }, [favorites]);

  useEffect(() => {
    try {
      localStorage.setItem('streampulse_custom_channels', JSON.stringify(customChannels));
    } catch {}
  }, [customChannels]);

  // Handle URL history navigation
  useEffect(() => {
    const handlePopState = () => {
      const s = new URLSearchParams(window.location.search);
      const p = window.location.pathname;
      if (
        p === '/admin' ||
        p === '/dashboard' ||
        s.get('view') === 'admin' ||
        s.get('tab') === 'admin' ||
        window.location.hash === '#admin'
      ) {
        setMainMode('admin');
      } else {
        setMainMode((prev) => (prev === 'admin' ? 'tv' : prev));
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsQuickSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const openAdminPanel = useCallback(() => {
    setMainMode('admin');
    window.history.pushState({}, '', '?view=admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    checkServerAuth();
  }, [checkServerAuth]);

  const closeAdminPanel = useCallback(() => {
    setMainMode('tv');
    window.history.pushState({}, '', window.location.pathname);
  }, []);

  const handleServerLockLogout = useCallback(async () => {
    try {
      await fetch('/api/admin/auth/logout', { method: 'POST' });
    } catch {}
    try {
      await fetch('/api/network-portal/logout', { method: 'POST' });
    } catch {}
    localStorage.removeItem('streampulse_server_token');
    sessionStorage.removeItem('streampulse_server_token');
    localStorage.removeItem('streampulse_sub_code');
    localStorage.removeItem('network_owner_token');
    setIsServerAuthenticated(false);
    setVerifiedSub(null);
    setMainMode('tv');
  }, []);

  // Fetch TV or Radio Topics
  const fetchTopics = useCallback(
    async (code: string, type: 'tv' | 'radio') => {
      setLoadingTopics(true);
      try {
        const res = await fetch(
          `/api/topics?fgCode=${encodeURIComponent(code)}&type=${type}&lang=ar`
        );
        const data = await res.json();
        if (data.topics && Array.isArray(data.topics)) {
          setTopics(data.topics);
          if (data.topics.length > 0) {
            setSelectedTopicId(data.topics[0].id);
          }
        }
      } catch (err) {
        console.error('Failed to load topics:', err);
      } finally {
        setLoadingTopics(false);
      }
    },
    []
  );

  // Fetch TV or Radio Channels
  const fetchChannels = useCallback(
    async (topicId: string, code: string, type: 'tv' | 'radio') => {
      setLoadingChannels(true);
      try {
        const res = await fetch(
          `/api/channels?topic=${encodeURIComponent(topicId)}&fgCode=${encodeURIComponent(
            code
          )}&type=${type}&lang=ar`
        );
        const data = await res.json();
        if (data.channels && Array.isArray(data.channels)) {
          setChannels(data.channels);
          setActiveChannel((prev) => {
            if (!prev && data.channels.length > 0) {
              return data.channels[0];
            }
            return prev;
          });
        }
      } catch (err) {
        console.error('Failed to load channels:', err);
      } finally {
        setLoadingChannels(false);
      }
    },
    []
  );

  // Fetch Sport Matches (gm)
  const fetchSportMatches = useCallback(async (code: string) => {
    setLoadingMatches(true);
    try {
      const res = await fetch(`/api/sport-matches?fgCode=${encodeURIComponent(code)}&lang=ar`);
      const data = await res.json();
      if (data.matches && Array.isArray(data.matches)) {
        setMatches(data.matches);
      }
    } catch (err) {
      console.error('Failed to load sport matches:', err);
    } finally {
      setLoadingMatches(false);
    }
  }, []);

  // Fetch Sport Match Highlights
  const fetchMatchHighlights = useCallback(
    async (
      code: string,
      leagueFilter: string = 'all',
      searchQ: string = '',
      forceRefresh: boolean = false
    ) => {
      setLoadingHighlights(true);
      try {
        const params = new URLSearchParams({
          fgCode: code,
          topicId: 'sports_highlights',
          lang: 'ar',
        });
        if (leagueFilter && leagueFilter !== 'all') {
          params.set('league', leagueFilter);
        }
        if (forceRefresh) {
          params.set('refresh', '1');
        }
        if (searchQ.trim()) {
          params.set('q', searchQ.trim());
        }
        const res = await fetch(`/api/vod/shows?${params.toString()}`);
        const data = await res.json();
        if (data.shows && Array.isArray(data.shows)) {
          const unique = Array.from(
            new Map((data.shows as VodShow[]).map((s) => [s.id, s])).values()
          );
          setMatchHighlights(unique);
        }
      } catch (err) {
        console.error('Failed to load match highlights:', err);
      } finally {
        setLoadingHighlights(false);
      }
    },
    []
  );

  // Fetch Dedicated Movie Topics (Both Sources: Source 1 DramaLive + Source 2 MASSTV)
  const fetchMovieTopics = useCallback(async (code: string) => {
    setLoadingMovieTopics(true);
    try {
      const res = await fetch(`/api/movies/topics?fgCode=${encodeURIComponent(code)}&type=movies&lang=ar`);
      const data = await res.json();
      if (data.topics && Array.isArray(data.topics)) {
        setMovieTopics(data.topics);
        if (data.topics.length > 0 && !selectedMovieTopicId) {
          setSelectedMovieTopicId(data.topics[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to load movie topics:', err);
    } finally {
      setLoadingMovieTopics(false);
    }
  }, [selectedMovieTopicId]);

  // Fetch Dedicated Movies from Both Sources
  const fetchMovieShows = useCallback(
    async (
      topicId: string,
      code: string,
      pageNum: number = 1,
      searchQ: string = ''
    ) => {
      setLoadingMovieShows(true);
      try {
        const params = new URLSearchParams({
          fgCode: code,
          topicId: topicId || 'all_movies_combined',
          type: 'movies',
          page: String(pageNum),
          lang: 'ar',
        });
        if (searchQ.trim()) {
          params.set('q', searchQ.trim());
        }
        const res = await fetch(`/api/movies/shows?${params.toString()}`);
        const data = await res.json();
        if (data.shows && Array.isArray(data.shows)) {
          const uniqueMovies = Array.from(
            new Map((data.shows as VodShow[]).map((s) => [s.id, s])).values()
          );
          setMovieShows(uniqueMovies);
        }
      } catch (err) {
        console.error('Failed to load movies:', err);
      } finally {
        setLoadingMovieShows(false);
      }
    },
    []
  );

  // Fetch Series Topics from Both Sources (/api/series/topics)
  const fetchVodTopics = useCallback(async (code: string) => {
    setLoadingVodTopics(true);
    try {
      const res = await fetch(`/api/series/topics?fgCode=${encodeURIComponent(code)}&type=series&lang=ar`);
      const data = await res.json();
      if (data.topics && Array.isArray(data.topics)) {
        setVodTopics(data.topics);
        if (data.topics.length > 0 && !selectedVodTopicId) {
          setSelectedVodTopicId(data.topics[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to load Series topics:', err);
    } finally {
      setLoadingVodTopics(false);
    }
  }, [selectedVodTopicId]);

  // Fetch Series Shows from Both Sources (/api/series/shows)
  const fetchVodShows = useCallback(
    async (
      topicId: string,
      code: string,
      pageNum: number = 1,
      searchQ: string = '',
      leagueFilter: string = 'all',
      forceRefresh: boolean = false
    ) => {
      setLoadingVodShows(true);
      try {
        const params = new URLSearchParams({
          fgCode: code,
          topicId: topicId || 'all_series_combined',
          type: 'series',
          page: String(pageNum),
          lang: 'ar',
        });
        if (topicId === 'sports_highlights' && leagueFilter && leagueFilter !== 'all') {
          params.set('league', leagueFilter);
        }
        if (forceRefresh) {
          params.set('refresh', '1');
        }
        if (searchQ.trim()) {
          params.set('q', searchQ.trim());
        }
        const res = await fetch(`/api/series/shows?${params.toString()}`);
        const data = await res.json();
        if (data.shows && Array.isArray(data.shows)) {
          const uniqueShows = Array.from(
            new Map((data.shows as VodShow[]).map((s) => [s.id, s])).values()
          );
          setVodShows(uniqueShows);
        }
      } catch (err) {
        console.error('Failed to load VOD shows:', err);
      } finally {
        setLoadingVodShows(false);
      }
    },
    []
  );

  // Fetch VOD Show Episodes (gse)
  const fetchVodEpisodes = useCallback(async (show: VodShow, code: string) => {
    setSelectedVodShow(show);
    setLoadingVodEpisodes(true);
    setVodEpisodes([]);
    try {
      const res = await fetch(
        `/api/vod/episodes?showId=${encodeURIComponent(show.id)}&fgCode=${encodeURIComponent(
          code
        )}&lang=ar`
      );
      const data = await res.json();
      if (data.episodes && Array.isArray(data.episodes)) {
        setVodEpisodes(data.episodes);
      }
    } catch (err) {
      console.error('Failed to load VOD episodes:', err);
    } finally {
      setLoadingVodEpisodes(false);
    }
  }, []);

  // Fetch MASSTV Complete Catalog (85 Live + 113 VOD + 54 Series Categories)
  const fetchMasstvCatalog = useCallback(async () => {
    setLoadingMasstvCatalog(true);
    try {
      const res = await fetch('/api/masstv/catalog');
      const data = await res.json();
      if (Array.isArray(data.liveCategories)) {
        setMasstvLiveCats(data.liveCategories);
      }
      if (Array.isArray(data.vodCategories)) {
        setMasstvVodCats(data.vodCategories);
      }
      if (Array.isArray(data.seriesCategories)) {
        setMasstvSeriesCats(data.seriesCategories);
      }
    } catch (err) {
      console.error('Failed to load MASSTV catalog:', err);
    } finally {
      setLoadingMasstvCatalog(false);
    }
  }, []);

  // Pre-fetch MASSTV catalog once on mount so switching to MASSTV is instant
  useEffect(() => {
    fetchMasstvCatalog();
  }, [fetchMasstvCatalog]);

  // Load initial data when mode or fgCode changes
  useEffect(() => {
    setGlobalSearchResults(null);
    setContentSearch('');
    if (mainMode === 'tv') {
      fetchTopics(fgCode, 'tv');
    } else if (mainMode === 'radio') {
      fetchTopics(fgCode, 'radio');
    } else if (mainMode === 'matches') {
      fetchSportMatches(fgCode);
      fetchMatchHighlights(fgCode, selectedHighlightLeague, '', false);
    } else if (mainMode === 'movies') {
      if (movieTopics.length === 0) {
        fetchMovieTopics(fgCode);
      }
      fetchMovieShows(selectedMovieTopicId || 'all_movies_combined', fgCode, moviePage, '');
    } else if (mainMode === 'vod') {
      setSelectedVodShow(null);
      if (vodTopics.length === 0) {
        fetchVodTopics(fgCode);
      }
      fetchVodShows(selectedVodTopicId || 'all_series_combined', fgCode, vodPage, '');
    } else if (mainMode === 'masstv') {
      if (masstvLiveCats.length === 0) {
        fetchMasstvCatalog();
      }
    }
  }, [mainMode, fgCode, fetchTopics, fetchSportMatches, fetchMatchHighlights, selectedHighlightLeague, fetchMovieTopics, fetchMovieShows, movieTopics.length, selectedMovieTopicId, moviePage, fetchVodTopics, fetchVodShows, masstvLiveCats.length, fetchMasstvCatalog]);

  // Load channels when topic changes in TV/Radio mode
  useEffect(() => {
    if (mainMode === 'tv' && !showCustomList) {
      fetchChannels(selectedTopicId, fgCode, 'tv');
    } else if (mainMode === 'radio' && !showCustomList) {
      fetchChannels(selectedTopicId, fgCode, 'radio');
    }
  }, [selectedTopicId, fgCode, mainMode, showCustomList, fetchChannels]);

  // Load Movies when movie topic or page changes
  useEffect(() => {
    if (mainMode === 'movies' && selectedMovieTopicId) {
      fetchMovieShows(selectedMovieTopicId, fgCode, moviePage, contentSearch);
    }
  }, [mainMode, selectedMovieTopicId, moviePage, fgCode, fetchMovieShows]);

  // Load VOD shows when VOD topic changes
  useEffect(() => {
    if (mainMode === 'vod' && selectedVodTopicId && !selectedVodShow) {
      fetchVodShows(selectedVodTopicId, fgCode, vodPage, '', selectedHighlightLeague);
    }
  }, [mainMode, selectedVodTopicId, vodPage, fgCode, selectedVodShow, selectedHighlightLeague, fetchVodShows]);

  // Helper: Measure client-to-stream response latency (ms) for a candidate stream URL
  const measureStreamLatencyClient = useCallback(async (url: string, timeoutMs = 2200): Promise<{ ok: boolean; latencyMs: number }> => {
    if (!url || url === '1' || url === '0') return { ok: false, latencyMs: 99999 };
    const start = performance.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: { Range: 'bytes=0-512' },
        signal: controller.signal,
      });
      const elapsed = Math.max(15, Math.round(performance.now() - start));
      let sampleText = '';
      if (res.body) {
        const reader = res.body.getReader();
        try {
          const { value } = await reader.read();
          if (value) {
            sampleText = new TextDecoder().decode(value.subarray(0, 512)).toLowerCase();
          }
        } catch {}
        try {
          await reader.cancel();
        } catch {}
      }
      if (
        sampleText.includes('domain protected') ||
        sampleText.includes('not allowed') ||
        sampleText.includes('this stream is domain')
      ) {
        return { ok: false, latencyMs: 99999 };
      }
      if (res.ok || res.status === 206) {
        return { ok: true, latencyMs: elapsed };
      }
      return { ok: false, latencyMs: 99999 };
    } catch {
      return { ok: false, latencyMs: 99999 };
    } finally {
      clearTimeout(timer);
    }
  }, []);

  // Resolve and Play Live Channel (100% identical to DramaLive Web: plays Primary Server 1 first, or user-selected server)
  const resolveChannelStream = useCallback(
    async (
      channel: Channel,
      optionIdx?: number,
      manualSelect: boolean = false,
      selectedOptionRawUrl?: string
    ) => {
      setResolvingStream(true);
      setStreamError(null);
      setIframeUrl(null);
      setActiveVodEpisode(null);

      try {
        const requestedIdx = optionIdx ?? 0;

        const payload: Record<string, any> = {
          channelId: channel.id,
          channelName: channel.name,
          channelUrl: channel.url || '',
          channelAgent: channel.agent || '',
          channelBackup: channel.backup || '',
          fgCode,
          optionIndex: requestedIdx,
          manualSelect,
          ...(selectedOptionRawUrl ? { selectedOptionRawUrl } : {}),
        };

        if (channel.isCustomM3u) {
          payload.directRawUrl = channel.url;
          payload.directAgent = channel.agent || 'Mozilla';
        }

        let data: any = null;
        let lastFetchErr: any = null;
        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            const res = await fetch('/api/resolve-channel', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            });
            const parsed = await res.json();
            if (!res.ok || parsed.error) {
              if (attempt < 3 && res.status >= 500) {
                await new Promise((r) => setTimeout(r, 400));
                continue;
              }
              setServerOptions(parsed.options || []);
              throw new Error(parsed.error || 'تعذر جلب رابط البث لهذه القناة');
            }
            data = parsed;
            break;
          } catch (err: any) {
            lastFetchErr = err;
            if (attempt < 3) {
              await new Promise((r) => setTimeout(r, 400));
            }
          }
        }

        if (!data) {
          throw lastFetchErr || new Error('تعذر جلب رابط البث لهذه القناة');
        }

        const bestProxiedUrl: string | null = data.proxiedStreamUrl || null;
        const bestRawUrl: string | null = data.streamUrl || null;
        const bestMediaType: string = data.mediaType || 'hls';
        const bestIframeUrl: string | null =
          bestMediaType === 'iframe' || !bestProxiedUrl ? (data.iframeUrl || null) : null;
        const bestDirectIframeUrl: string | null = data.directIframeUrl || null;
        const bestOptionIndex: number = data.activeOptionIndex ?? requestedIdx;
        const optionsList: ServerOption[] = Array.isArray(data.options) ? [...data.options] : [];

        setProxiedStreamUrl(bestProxiedUrl);
        setRawStreamUrl(bestRawUrl);
        setIframeUrl(bestIframeUrl);
        setDirectIframeUrl(bestDirectIframeUrl);
        setMediaType(bestMediaType);
        setServerOptions(optionsList);
        setActiveOptionIndex(bestOptionIndex);
      } catch (err: any) {
        setStreamError(err.message || 'حدث خطأ أثناء الاتصال بسيرفر القناة');
        setProxiedStreamUrl(null);
        setRawStreamUrl(null);
        setDirectIframeUrl(null);
      } finally {
        setResolvingStream(false);
      }
    },
    [fgCode]
  );

  // Resolve and Play VOD Episode (aso)
  const resolveVodEpisodeStream = useCallback(
    async (episode: VodEpisode, show: VodShow, optionIdx: number = 0) => {
      setResolvingStream(true);
      setStreamError(null);
      setIframeUrl(null);
      setDirectIframeUrl(null);
      setActiveVodEpisode(episode);
      setActiveChannel({
        id: episode.id,
        name: `${show.name} — ${episode.name}`,
        url: '',
        agent: 'double_redirect',
        topicId: 'vod',
        image: show.image,
      });

      try {
        const res = await fetch('/api/vod/resolve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            episodeId: episode.id,
            title: show.name || episode.name,
            fgCode,
            optionIndex: optionIdx,
          }),
        });

        const data = await res.json();
        if (!res.ok || data.error) {
          setServerOptions(data.options || []);
          throw new Error(data.error || 'تعذر تشغيل هذه الحلقة');
        }

        setProxiedStreamUrl(data.proxiedStreamUrl || null);
        setRawStreamUrl(data.streamUrl || null);
        setIframeUrl(data.iframeUrl || null);
        setDirectIframeUrl(data.directIframeUrl || null);
        setDownloadUrl(
          data.downloadUrl ||
            `/api/vod/download?episodeId=${encodeURIComponent(episode.id)}&fgCode=${encodeURIComponent(fgCode)}&optionIndex=${optionIdx}`
        );
        setMediaType(data.mediaType || 'iframe');
        setServerOptions(data.options || []);
        setActiveOptionIndex(data.activeOptionIndex ?? optionIdx);
      } catch (err: any) {
        setStreamError(err.message || 'حدث خطأ أثناء جلب سيرفرات الحلقة');
        setProxiedStreamUrl(null);
        setRawStreamUrl(null);
        setDirectIframeUrl(null);
        setDownloadUrl(null);
      } finally {
        setResolvingStream(false);
      }
    },
    [fgCode]
  );

  useEffect(() => {
    if (activeChannel && !activeVodEpisode && activeChannel.topicId !== 'masstv') {
      resolveChannelStream(activeChannel);
    }
  }, [activeChannel, activeVodEpisode, resolveChannelStream]);

  // Play Movie Directly in 1 Click (from Source 1 DramaLive or Source 2 MASSTV)
  const handlePlayMovieDirectly = useCallback(
    async (movie: VodShow) => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (movie.id.startsWith('mtv_movie_')) {
        await resolveVodEpisodeStream(
          { id: movie.id, name: movie.name, parentId: movie.id },
          movie,
          0
        );
        return;
      }
      try {
        const res = await fetch(
          `/api/vod/episodes?showId=${encodeURIComponent(movie.id)}&fgCode=${encodeURIComponent(
            fgCode
          )}&lang=ar`
        );
        const data = await res.json();
        const eps: VodEpisode[] = Array.isArray(data.episodes) ? data.episodes : [];
        const targetEp = eps[0] || { id: movie.id, name: movie.name, parentId: movie.id };
        await resolveVodEpisodeStream(targetEp, movie, 0);
      } catch {
        await resolveVodEpisodeStream(
          { id: movie.id, name: movie.name, parentId: movie.id },
          movie,
          0
        );
      }
    },
    [fgCode, resolveVodEpisodeStream]
  );

  // Global Smart Search Handler (sl / ss)
  const handleGlobalSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = contentSearch.trim();
    if (!q) {
      setGlobalSearchResults(null);
      if (mainMode === 'movies') {
        fetchMovieShows(selectedMovieTopicId, fgCode, 1, '');
      } else if (mainMode === 'vod') {
        fetchVodShows(selectedVodTopicId, fgCode, 1, '');
      } else if (mainMode === 'matches' && matchesTab === 'highlights') {
        fetchMatchHighlights(fgCode, selectedHighlightLeague, '', false);
      }
      return;
    }

    if (mainMode === 'movies') {
      setMoviePage(1);
      fetchMovieShows(selectedMovieTopicId, fgCode, 1, q);
      return;
    }

    if (mainMode === 'vod') {
      setSelectedVodShow(null);
      fetchVodShows(selectedVodTopicId, fgCode, 1, q);
      return;
    }

    if (mainMode === 'matches') {
      if (matchesTab === 'highlights') {
        fetchMatchHighlights(fgCode, selectedHighlightLeague, q, false);
      }
      return;
    }

    setIsSearchingGlobal(true);
    try {
      const res = await fetch(
        `/api/search-channels?q=${encodeURIComponent(q)}&fgCode=${encodeURIComponent(
          fgCode
        )}&lang=ar`
      );
      const data = await res.json();
      setGlobalSearchResults(data.channels || []);
    } catch (err) {
      console.error('Global search error:', err);
    } finally {
      setIsSearchingGlobal(false);
    }
  };

  // Play Channel from Match Card
  const handlePlayMatch = (match: SportMatch) => {
    if (!match.channelId) return;
    const matchChannel: Channel = {
      id: match.channelId,
      name: `${match.firstTeam} × ${match.secondTeam} (${match.channelId.replace('live_tv_', '')})`,
      url: '1',
      agent: 'all_streams_redirect',
      topicId: 'live_matches',
      image: match.firstTeamImage || '',
    };
    setActiveVodEpisode(null);
    setActiveChannel(matchChannel);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleFavorite = (e: React.MouseEvent, channel: Channel) => {
    e.stopPropagation();
    setFavorites((prev) => {
      const exists = prev.some((f) => f.id === channel.id);
      if (exists) {
        return prev.filter((f) => f.id !== channel.id);
      }
      return [channel, ...prev];
    });
  };

  const isFavorite = (channelId: string) => favorites.some((f) => f.id === channelId);

  const filteredTopics = useMemo(() => {
    if (mainMode === 'masstv') {
      const catSource =
        masstvTab === 'live'
          ? masstvLiveCats
          : masstvTab === 'movies'
          ? masstvVodCats
          : masstvSeriesCats;
      const mapped: Topic[] = [
        {
          id: 'all',
          name:
            masstvTab === 'live'
              ? `🌟 كل باقات البث (${masstvLiveCats.length || 85})`
              : masstvTab === 'movies'
              ? `🌟 كل أقسام الأفلام (${masstvVodCats.length || 113})`
              : `🌟 كل أقسام المسلسلات (${masstvSeriesCats.length || 54})`,
          image: '',
        },
        ...catSource.map((c) => ({
          id: c.id,
          name: c.name,
          image: '',
        })),
      ];
      const q = topicSearch.trim().toLowerCase();
      if (!q) return mapped;
      return mapped.filter((t) => t.name.toLowerCase().includes(q) || t.id.toLowerCase().includes(q));
    }
    const list = mainMode === 'movies' ? movieTopics : mainMode === 'vod' ? vodTopics : topics;
    const q = topicSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((t) => t.name.toLowerCase().includes(q) || t.id.toLowerCase().includes(q));
  }, [topics, movieTopics, vodTopics, mainMode, topicSearch, masstvTab, masstvLiveCats, masstvVodCats, masstvSeriesCats]);

  const displayedChannels = useMemo(() => {
    if (globalSearchResults !== null) {
      return globalSearchResults;
    }
    let baseList = channels;
    if (mainMode === 'favorites') {
      baseList = favorites;
    } else if (showCustomList) {
      baseList = customChannels;
    }
    const q = contentSearch.trim().toLowerCase();
    if (!q) return baseList;
    return baseList.filter((ch) => ch.name.toLowerCase().includes(q));
  }, [channels, favorites, customChannels, mainMode, showCustomList, contentSearch, globalSearchResults]);

  const displayedMatches = useMemo(() => {
    const q = contentSearch.trim().toLowerCase();
    if (!q) return matches;
    return matches.filter(
      (m) =>
        m.firstTeam.toLowerCase().includes(q) ||
        m.secondTeam.toLowerCase().includes(q) ||
        m.tournament.toLowerCase().includes(q) ||
        m.title.toLowerCase().includes(q)
    );
  }, [matches, contentSearch]);

  const displayedHighlights = useMemo(() => {
    const q = contentSearch.trim().toLowerCase();
    if (!q) return matchHighlights;
    return matchHighlights.filter(
      (h) =>
        h.name.toLowerCase().includes(q) ||
        (h.tournament && h.tournament.toLowerCase().includes(q))
    );
  }, [matchHighlights, contentSearch]);

  const currentSectionTitle = useMemo(() => {
    if (globalSearchResults !== null) return `نتائج البحث الشامل عن "${contentSearch}"`;
    if (mainMode === 'favorites') return 'القنوات المفضلة';
    if (showCustomList) return 'قوائم M3U والقنوات الخاصة';
    if (mainMode === 'matches') {
      return matchesTab === 'highlights'
        ? 'ملخصات وأهداف المباريات'
        : 'جدول المباريات المباشرة والقنوات الناقلة';
    }
    if (mainMode === 'movies') {
      return (
        movieTopics.find((t) => t.id === selectedMovieTopicId)?.name ||
        '🎬 قسم الأفلام الشامل (المصدرين معاً)'
      );
    }
    if (mainMode === 'masstv') {
      return masstvTab === 'live'
        ? `مكتبة MASSTV • البث المباشر (${masstvLiveCats.length || 85} باقة)`
        : masstvTab === 'movies'
        ? `مكتبة MASSTV • الأفلام VOD (${masstvVodCats.length || 113} قسم)`
        : `مكتبة MASSTV • المسلسلات (${masstvSeriesCats.length || 54} قسم)`;
    }
    if (mainMode === 'vod') {
      if (selectedVodShow) return selectedVodShow.name;
      return vodTopics.find((t) => t.id === selectedVodTopicId)?.name || 'المسلسلات';
    }
    return topics.find((t) => t.id === selectedTopicId)?.name || 'الأكثر مشاهدة';
  }, [
    globalSearchResults,
    contentSearch,
    mainMode,
    matchesTab,
    showCustomList,
    movieTopics,
    selectedMovieTopicId,
    selectedVodShow,
    vodTopics,
    selectedVodTopicId,
    topics,
    selectedTopicId,
    masstvTab,
    masstvLiveCats.length,
    masstvVodCats.length,
    masstvSeriesCats.length,
  ]);

  const handleApplyFgCode = (newCode: string) => {
    setFgCode(newCode);
    localStorage.setItem('streampulse_fg_code', newCode);
  };

  const handleImportM3uChannels = (imported: any[]) => {
    setCustomChannels((prev) => [...imported, ...prev]);
    setShowCustomList(true);
    setMainMode('tv');
    if (imported.length > 0) {
      setActiveVodEpisode(null);
      setActiveChannel(imported[0]);
    }
  };

  const handleAddCustomChannel = (item: { name: string; url: string; group: string }) => {
    const newCh: Channel = {
      id: `custom_${Date.now()}`,
      name: item.name,
      url: item.url,
      agent: 'Mozilla',
      topicId: 'CUSTOM_M3U',
      image: '',
      isCustomM3u: true,
    };
    setCustomChannels((prev) => [newCh, ...prev]);
    setShowCustomList(true);
    setMainMode('tv');
    setActiveVodEpisode(null);
    setActiveChannel(newCh);
  };

  const quickCategories = [
    { id: 'hot_now', label: 'الأكثر مشاهدة', icon: Flame },
    { id: 'live_matches', label: 'قنوات المباريات', icon: Trophy },
    { id: 'sports_highlights', label: 'ملخصات المباريات', icon: Play },
    { id: 'alwan', label: 'ألوان الرياضية', icon: Radio },
    { id: 'shahid', label: 'شاهد VIP', icon: Film },
    { id: 'news', label: 'الأخبار', icon: Newspaper },
  ];

  // Fortress Gateway: If unauthenticated (neither Master Admin nor valid Subscriber), block intruders!
  if (!isServerAuthenticated && !verifiedSub) {
    return (
      <ServerLoginPage
        brandName={brandName}
        onSuccess={() => {
          setIsServerAuthenticated(true);
          setMainMode('admin');
        }}
        onSubscriberLoginSuccess={(sub, target) => {
          setVerifiedSub(sub);
          setMainMode(target);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex flex-col">
      {/* Top Bar Contract: 3 Zones (Brand Wordmark — 5 Single-Line Nav Links — 1 Primary Action) */}
      <header className="flex items-center justify-between gap-8 px-6 py-3.5 bg-[#121824] border-b border-slate-800/80 sticky top-0 z-30">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setShowCustomList(false);
            setMainMode('tv');
          }}
          className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 font-display"
        >
          {brandName}
        </a>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          <button
            onClick={() => {
              setShowCustomList(false);
              setMainMode('tv');
            }}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
              mainMode === 'tv' && !showCustomList
                ? 'text-white border-b-2 border-blue-500'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            البث التلفزيوني
          </button>
          <button
            onClick={() => {
              setShowCustomList(false);
              setMainMode('matches');
            }}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
              mainMode === 'matches'
                ? 'text-white border-b-2 border-blue-500'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            جدول وملخصات المباريات
          </button>
          <button
            onClick={() => {
              setShowCustomList(false);
              setMainMode('movies');
            }}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
              mainMode === 'movies'
                ? 'text-white border-b-2 border-blue-500'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            الأفلام
          </button>
          <button
            onClick={() => {
              setShowCustomList(false);
              setSelectedVodShow(null);
              setMainMode('vod');
            }}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
              mainMode === 'vod'
                ? 'text-white border-b-2 border-blue-500'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            المسلسلات
          </button>
          <button
            onClick={() => {
              setShowCustomList(false);
              setMainMode('favorites');
            }}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
              mainMode === 'favorites'
                ? 'text-white border-b-2 border-blue-500'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            المفضلة ({favorites.length})
          </button>
        </nav>

        {/* Zone 3: Admin & Source Action Buttons + Quick Search */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setIsQuickSearchOpen(true)}
            className="px-3 py-2 text-xs font-semibold rounded-lg bg-blue-600/15 hover:bg-blue-600/25 text-blue-300 border border-blue-500/30 transition-all flex items-center gap-2 cursor-pointer shadow-xs group"
            title="بحث سريع عن القنوات والمباريات والأفلام (Ctrl + K)"
          >
            <Search className="w-3.5 h-3.5 text-blue-400 group-hover:scale-110 transition-transform" />
            <span className="hidden sm:inline">بحث</span>
            <kbd className="hidden lg:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-slate-900 border border-slate-700/80 rounded text-slate-400">
              Ctrl K
            </kbd>
          </button>

          {verifiedSub && (
            <span className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-medium">
              <KeyRound className="w-3.5 h-3.5" />
              <span>{verifiedSub.clientName} ({verifiedSub.remainingDays} يوم)</span>
            </span>
          )}

          {isServerAuthenticated && (
            <span className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-500/10 border border-blue-500/30 text-blue-400 text-xs font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>إدارة السيرفر</span>
            </span>
          )}

          <button
            onClick={() => {
              if (mainMode === 'portal') {
                setMainMode('tv');
              } else {
                setMainMode('portal');
              }
            }}
            className={`px-3 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
              mainMode === 'portal'
                ? 'bg-cyan-600 text-slate-950 font-bold shadow-lg shadow-cyan-500/30 ring-2 ring-cyan-400'
                : 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30'
            }`}
          >
            <Wifi className="w-3.5 h-3.5" />
            <span>{mainMode === 'portal' ? 'العودة للبث' : 'بوابة مدير الشبكة'}</span>
          </button>

          <button
            onClick={() => {
              if (mainMode === 'admin') {
                closeAdminPanel();
              } else {
                openAdminPanel();
              }
            }}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
              mainMode === 'admin'
                ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-600/30 ring-2 ring-blue-400/50'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{mainMode === 'admin' ? 'العودة للبث المباشر' : 'لوحة تحكم السيرفر'}</span>
          </button>

          <button
            onClick={handleServerLockLogout}
            title="قفل السيرفر وتسجيل الخروج لحمايته من المتطفلين"
            className="px-3 py-2 text-xs font-bold rounded-lg bg-rose-950/50 hover:bg-rose-900/70 text-rose-300 border border-rose-800/60 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Lock className="w-3.5 h-3.5 text-rose-400" />
            <span className="hidden sm:inline">قفل السيرفر وخروج</span>
          </button>


          <button
            onClick={() => setIsSourceModalOpen(true)}
            className="px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>المصدر ({fgCode})</span>
          </button>
        </div>
      </header>

      {/* Global Announcement Bar (if configured in Server Settings) */}
      {announcement && (
        <div className="bg-blue-950/60 border-b border-blue-900/50 px-6 py-2 flex items-center justify-center gap-2 text-xs text-blue-200">
          <Megaphone className="w-4 h-4 text-blue-400 shrink-0" />
          <span className="font-medium">{announcement}</span>
        </div>
      )}

      {/* Subscriber Gate Overlay */}
      {requireSubscription && !verifiedSub && (
        <div className="fixed inset-0 z-40 bg-[#0B0F17]/95 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#121824] border border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-5 text-center shadow-2xl">
            <div className="w-14 h-14 rounded-2xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center mx-auto text-blue-400">
              <Lock className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-white">{brandName} — بوابة المشتركين</h2>
              <p className="text-xs text-slate-400">
                أدخل كود الاشتراك الخاص بك لتفعيل البث المباشر ومكتبة المسلسلات والأفلام.
              </p>
            </div>
            <form onSubmit={handleVerifySubscriptionSubmit} className="space-y-3">
              <input
                type="text"
                required
                value={subCodeInput}
                onChange={(e) => setSubCodeInput(e.target.value)}
                placeholder="أدخل كود الاشتراك (مثال: VIP-2026)"
                dir="ltr"
                className="w-full px-4 py-3 bg-slate-900 border border-slate-700 rounded-xl text-center font-mono text-sm text-white focus:outline-hidden focus:border-blue-500"
              />
              {subAuthError && (
                <p className="text-xs text-rose-400 font-medium">{subAuthError}</p>
              )}
              <button
                type="submit"
                disabled={verifyingSub}
                className="w-full py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                {verifyingSub ? 'جاري التحقق من الكود...' : 'تفعيل الاشتراك والدخول'}
              </button>
            </form>
            <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
              <span>بوابة الدخول المشفرة</span>
              <button
                onClick={openAdminPanel}
                className="text-slate-300 hover:text-white underline cursor-pointer"
              >
                دخول لوحة الإدارة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Mode View: Network Owner Portal OR Master Admin Panel OR Streaming Workspace */}
      {mainMode === 'portal' ? (
        <main className="flex-1 w-full bg-[#070d1e]">
          <NetworkOwnerPortal onBackToApp={() => setMainMode('tv')} />
        </main>
      ) : mainMode === 'admin' ? (
        <main className="flex-1 w-full bg-[#070b12]">
          {isServerAuthenticated ? (
            <AdminPanel
              onBack={closeAdminPanel}
              onSettingsUpdated={() => {
                fetchServerStatus();
                fetchChannels(selectedTopicId, fgCode, 'tv');
              }}
              onLogout={() => {
                setIsServerAuthenticated(false);
                closeAdminPanel();
              }}
            />
          ) : (
            <ServerLoginPage
              brandName={brandName}
              onSuccess={() => {
                setIsServerAuthenticated(true);
              }}
              onSubscriberLoginSuccess={(sub, target) => {
                setVerifiedSub(sub);
                setMainMode(target);
              }}
              onBackToStream={closeAdminPanel}
            />
          )}
        </main>
      ) : (
        <div className="flex-1 flex flex-col lg:flex-row max-w-[1600px] w-full mx-auto">
          {/* Sidebar: Topics / Bouquets Directory */}
          <aside className="w-full lg:w-72 xl:w-80 bg-[#121824]/60 border-b lg:border-b-0 lg:border-l border-slate-800/80 flex flex-col shrink-0">
            <div className="p-4 border-b border-slate-800/80 space-y-3">
              {/* Mobile Mode Switcher */}
              <div className="grid grid-cols-5 gap-1 p-1 bg-slate-900 rounded-lg md:hidden">
                <button
                  onClick={() => {
                    setShowCustomList(false);
                    setMainMode('tv');
                  }}
                  className={`py-1.5 text-[11px] font-medium rounded-md whitespace-nowrap ${
                    mainMode === 'tv' ? 'bg-blue-600 text-white' : 'text-slate-400'
                  }`}
                >
                  قنوات
                </button>
                <button
                  onClick={() => {
                    setShowCustomList(false);
                    setMainMode('matches');
                  }}
                  className={`py-1.5 text-[11px] font-medium rounded-md whitespace-nowrap ${
                    mainMode === 'matches' ? 'bg-blue-600 text-white' : 'text-slate-400'
                  }`}
                >
                  مباريات
                </button>
                <button
                  onClick={() => {
                    setShowCustomList(false);
                    setMainMode('movies');
                  }}
                  className={`py-1.5 text-[11px] font-medium rounded-md whitespace-nowrap ${
                    mainMode === 'movies' ? 'bg-blue-600 text-white' : 'text-slate-400'
                  }`}
                >
                  الأفلام
                </button>
                <button
                  onClick={() => {
                    setShowCustomList(false);
                    setMainMode('vod');
                  }}
                  className={`py-1.5 text-[11px] font-medium rounded-md whitespace-nowrap ${
                    mainMode === 'vod' ? 'bg-blue-600 text-white' : 'text-slate-400'
                  }`}
                >
                  المسلسلات
                </button>
                <button
                  onClick={openAdminPanel}
                  className="py-1.5 text-[11px] font-medium rounded-md whitespace-nowrap text-emerald-400 hover:text-white"
                >
                  السيرفر
                </button>
              </div>

            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">
                {mainMode === 'matches'
                  ? 'أقسام المباريات والملخصات'
                  : mainMode === 'movies'
                  ? `باقات الأفلام من المصدرين (${movieTopics.length})`
                  : mainMode === 'masstv'
                  ? masstvTab === 'live'
                    ? `باقات MASSTV المباشرة (${masstvLiveCats.length || 85})`
                    : masstvTab === 'movies'
                    ? `أقسام أفلام MASSTV (${masstvVodCats.length || 113})`
                    : `أقسام مسلسلات MASSTV (${masstvSeriesCats.length || 54})`
                  : mainMode === 'vod'
                  ? `باقات المسلسلات من المصدرين (${vodTopics.length})`
                  : mainMode === 'radio'
                  ? `باقات الراديو (${topics.length})`
                  : `الباقات التلفزيونية (${topics.length})`}
              </span>
              <button
                onClick={() => {
                  if (mainMode === 'matches') {
                    fetchSportMatches(fgCode);
                    fetchMatchHighlights(fgCode, selectedHighlightLeague, '', true);
                  } else if (mainMode === 'movies') {
                    fetchMovieTopics(fgCode);
                    fetchMovieShows(selectedMovieTopicId, fgCode, moviePage, contentSearch);
                  } else if (mainMode === 'masstv') fetchMasstvCatalog();
                  else if (mainMode === 'vod') fetchVodTopics(fgCode);
                  else if (mainMode === 'radio') fetchTopics(fgCode, 'radio');
                  else fetchTopics(fgCode, 'tv');
                }}
                className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                title="تحديث الأقسام"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${
                    loadingTopics || loadingMovieTopics || loadingVodTopics || loadingMatches || loadingHighlights || loadingMasstvCatalog
                      ? 'animate-spin'
                      : ''
                  }`}
                />
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={topicSearch}
                onChange={(e) => setTopicSearch(e.target.value)}
                placeholder="تصفية الأقسام والباقات..."
                className="w-full pr-9 pl-3 py-2 bg-slate-900/90 border border-slate-800 rounded-lg text-xs text-white placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500"
              />
            </div>

            {/* Quick Category Segmented Buttons */}
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                onClick={() => {
                  setShowCustomList(false);
                  setMainMode('favorites');
                }}
                className={`px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap truncate cursor-pointer ${
                  mainMode === 'favorites'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-slate-800/80'
                }`}
              >
                <Star className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">المفضلة ({favorites.length})</span>
              </button>
              <button
                onClick={() => {
                  setMainMode('tv');
                  setShowCustomList(true);
                }}
                className={`px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap truncate cursor-pointer ${
                  showCustomList
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-slate-800/80'
                }`}
              >
                <FolderOpen className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span className="truncate">قوائم M3U ({customChannels.length})</span>
              </button>
            </div>
          </div>

          {/* Topics Scrollable List */}
          {mainMode === 'matches' ? (
            <div className="flex-1 overflow-y-auto max-h-60 lg:max-h-[calc(100vh-220px)] divide-y divide-slate-800/40">
              <button
                type="button"
                onClick={() => setMatchesTab('schedule')}
                className={`w-full px-4 py-3 flex items-center gap-3 text-right transition-colors cursor-pointer ${
                  matchesTab === 'schedule'
                    ? 'bg-blue-600/15 text-blue-400 font-semibold'
                    : 'text-slate-300 hover:bg-slate-800/50 hover:text-white'
                }`}
              >
                <div className="w-7 h-7 rounded-md bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4 text-amber-400" />
                </div>
                <div className="flex-1 truncate">
                  <div className="text-xs truncate font-medium">جدول المباريات المباشرة</div>
                  <div className="text-[10px] text-slate-400">{matches.length} مباراة اليوم</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMatchesTab('highlights');
                  setSelectedHighlightLeague('all');
                  fetchMatchHighlights(fgCode, 'all');
                }}
                className={`w-full px-4 py-3 flex items-center gap-3 text-right transition-colors cursor-pointer ${
                  matchesTab === 'highlights' && selectedHighlightLeague === 'all'
                    ? 'bg-blue-600/15 text-blue-400 font-semibold'
                    : 'text-slate-300 hover:bg-slate-800/50 hover:text-white'
                }`}
              >
                <div className="w-7 h-7 rounded-md bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
                  <Flame className="w-4 h-4 text-rose-400" />
                </div>
                <div className="flex-1 truncate">
                  <div className="text-xs truncate font-medium">جميع ملخصات المباريات 🔥</div>
                  <div className="text-[10px] text-slate-400">{matchHighlights.length} ملخص فيديو HD</div>
                </div>
              </button>

              {/* Highlights League Filter Sub-items */}
              {[
                { id: 'premier_league', label: 'الدوري الإنجليزي والكؤوس', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿' },
                { id: 'laliga', label: 'الدوري الإسباني وكأس الملك', flag: '🇪🇸' },
                { id: 'serie_a', label: 'الدوري الإيطالي (Serie A)', flag: '🇮🇹' },
                { id: 'champions', label: 'دوري أبطال أوروبا وآسيا', flag: '🏆' },
                { id: 'arabic', label: 'البطولات العربية والخليجية', flag: '🇸🇦' },
              ].map((league) => (
                <button
                  key={league.id}
                  type="button"
                  onClick={() => {
                    setMatchesTab('highlights');
                    setSelectedHighlightLeague(league.id);
                    fetchMatchHighlights(fgCode, league.id);
                  }}
                  className={`w-full pr-7 pl-4 py-2.5 flex items-center gap-2.5 text-right transition-colors cursor-pointer text-xs ${
                    matchesTab === 'highlights' && selectedHighlightLeague === league.id
                      ? 'bg-blue-600/20 text-blue-300 font-bold border-r-2 border-blue-500'
                      : 'text-slate-400 hover:bg-slate-800/40 hover:text-slate-200'
                  }`}
                >
                  <span className="text-sm shrink-0">{league.flag}</span>
                  <span className="truncate">{league.label}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto max-h-60 lg:max-h-[calc(100vh-220px)] divide-y divide-slate-800/40">
              {loadingTopics || loadingMovieTopics || loadingVodTopics ? (
                <div className="p-4 space-y-2.5">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <div key={i} className="h-9 bg-slate-800/50 rounded-lg animate-pulse" />
                  ))}
                </div>
              ) : filteredTopics.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  لا توجد باقات مطابقة للبحث
                </div>
              ) : (
                filteredTopics.map((topic) => {
                  const isSelected =
                    mainMode === 'masstv'
                      ? selectedMasstvCatId === topic.id
                      : mainMode === 'movies'
                      ? selectedMovieTopicId === topic.id
                      : mainMode === 'vod'
                      ? selectedVodTopicId === topic.id
                      : !showCustomList &&
                        mainMode !== 'favorites' &&
                        selectedTopicId === topic.id;

                  return (
                    <button
                      key={topic.id}
                      onClick={() => {
                        setShowCustomList(false);
                        setGlobalSearchResults(null);
                        if (mainMode === 'masstv') {
                          setSelectedMasstvCatId(topic.id);
                        } else if (mainMode === 'movies') {
                          setMoviePage(1);
                          setSelectedMovieTopicId(topic.id);
                        } else if (mainMode === 'vod') {
                          setSelectedVodShow(null);
                          setVodPage(1);
                          setSelectedVodTopicId(topic.id);
                        } else {
                          if (mainMode !== 'radio') setMainMode('tv');
                          setSelectedTopicId(topic.id);
                        }
                      }}
                      className={`w-full px-4 py-2.5 flex items-center gap-3 text-right transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-blue-600/15 text-blue-400 font-semibold'
                          : 'text-slate-300 hover:bg-slate-800/50 hover:text-white'
                      }`}
                    >
                      <div className="w-7 h-7 rounded-md bg-slate-900 border border-slate-800 flex items-center justify-center overflow-hidden shrink-0">
                        {topic.image ? (
                          <img
                            src={topic.image}
                            alt={topic.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.display = 'none';
                            }}
                          />
                        ) : mainMode === 'radio' ? (
                          <Radio className="w-3.5 h-3.5 text-slate-500" />
                        ) : mainMode === 'movies' || mainMode === 'vod' || (mainMode === 'masstv' && masstvTab !== 'live') ? (
                          <Film className="w-3.5 h-3.5 text-slate-500" />
                        ) : (
                          <Tv className="w-3.5 h-3.5 text-slate-500" />
                        )}
                      </div>
                      <span className="text-xs truncate flex-1">{topic.name}</span>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </aside>

        {/* Main Viewport: Video Player + Dynamic Content Area */}
        <main className="flex-1 p-4 sm:p-6 space-y-6 min-w-0">
          {/* 1. Primary Video / Audio / VOD Player */}
          <VideoPlayer
            channelName={activeChannel?.name || 'اختر قناة أو مباراة لبدء البث'}
            channelImage={activeChannel?.image}
            topicName={currentSectionTitle}
            proxiedStreamUrl={proxiedStreamUrl}
            rawStreamUrl={rawStreamUrl}
            iframeUrl={iframeUrl}
            directIframeUrl={directIframeUrl}
            downloadUrl={activeVodEpisode ? downloadUrl : null}
            mediaType={mediaType}
            isLoading={resolvingStream}
            error={streamError}
            options={serverOptions}
            activeOptionIndex={activeOptionIndex}
            onSelectOption={(idx) => {
              const opt = serverOptions.find((o) => o.index === idx);
              if (opt && opt.streamUrl && !activeVodEpisode) {
                setProxiedStreamUrl(opt.streamUrl);
                if (opt.rawStreamUrl) {
                  setRawStreamUrl(opt.rawStreamUrl);
                }
                setMediaType('hls');
                setIframeUrl(null);
                setDirectIframeUrl(null);
                setStreamError(null);
                setActiveOptionIndex(idx);
                return;
              }
              if (activeChannel?.topicId === 'masstv') {
                if (opt && opt.streamUrl) {
                  setProxiedStreamUrl(opt.streamUrl);
                  setActiveOptionIndex(idx);
                  return;
                }
              }
              if (activeVodEpisode) {
                resolveVodEpisodeStream(
                  activeVodEpisode,
                  selectedVodShow || {
                    id: activeVodEpisode.parentId || activeVodEpisode.id,
                    name: activeVodEpisode.name,
                    image: activeChannel?.image || '',
                  },
                  idx
                );
              } else if (activeChannel) {
                resolveChannelStream(activeChannel, idx, true, opt?.rawOptionUrl);
              }
            }}
            onRetry={() => {
              if (activeChannel?.topicId === 'masstv') {
                const opt = serverOptions.find((o) => o.index === activeOptionIndex) || serverOptions[0];
                if (opt && opt.streamUrl) {
                  setProxiedStreamUrl(opt.streamUrl);
                  return;
                }
              }
              if (activeVodEpisode) {
                resolveVodEpisodeStream(
                  activeVodEpisode,
                  selectedVodShow || {
                    id: activeVodEpisode.parentId || activeVodEpisode.id,
                    name: activeVodEpisode.name,
                    image: activeChannel?.image || '',
                  },
                  activeOptionIndex
                );
              } else if (activeChannel) {
                // Re-probe all available servers to find the lowest-latency stable server
                resolveChannelStream(activeChannel);
              }
            }}
          />

          {/* 2. Mode & Quick Filter Bar + Global Search */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pt-2">
            {/* Quick Category Buttons */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {quickCategories.map((cat) => {
                const Icon = cat.icon;
                const active =
                  cat.id === 'movies_hub'
                    ? mainMode === 'movies'
                    : cat.id === 'series_hub'
                    ? mainMode === 'vod'
                    : cat.id === 'masstv_hub'
                    ? mainMode === 'masstv'
                    : cat.id === 'sports_highlights'
                    ? mainMode === 'matches' && matchesTab === 'highlights'
                    : cat.id === 'live_matches'
                    ? mainMode === 'matches' && matchesTab === 'schedule'
                    : mainMode === 'tv' &&
                      !showCustomList &&
                      globalSearchResults === null &&
                      selectedTopicId === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => {
                      setShowCustomList(false);
                      setGlobalSearchResults(null);
                      if (cat.id === 'movies_hub') {
                        setMainMode('movies');
                      } else if (cat.id === 'series_hub') {
                        setSelectedVodShow(null);
                        setMainMode('vod');
                      } else if (cat.id === 'masstv_hub') {
                        setMainMode('masstv');
                      } else if (cat.id === 'sports_highlights') {
                        setMainMode('matches');
                        setMatchesTab('highlights');
                        if (matchHighlights.length === 0) {
                          fetchMatchHighlights(fgCode, selectedHighlightLeague, '', false);
                        }
                      } else if (cat.id === 'live_matches') {
                        setMainMode('matches');
                        setMatchesTab('schedule');
                        fetchSportMatches(fgCode);
                      } else {
                        setMainMode('tv');
                        setSelectedTopicId(cat.id);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      cat.id === 'movies_hub'
                        ? active
                          ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white font-extrabold shadow-md shadow-indigo-500/20'
                          : 'bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/40 font-bold'
                        : cat.id === 'masstv_hub'
                        ? active
                          ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-extrabold shadow-md shadow-amber-500/20'
                          : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 font-bold'
                        : active
                        ? 'bg-blue-600 text-white'
                        : 'bg-[#121824] hover:bg-slate-800 text-slate-300 border border-slate-800/80'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Compact Quick Search Trigger & Filter Indicator */}
            <div className="flex items-center gap-2 shrink-0">
              {contentSearch && (
                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-950/70 border border-blue-800/80 rounded-lg text-xs text-blue-200">
                  <span className="truncate max-w-[160px]">
                    تصفية: <strong className="text-white font-semibold">"{contentSearch}"</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setContentSearch('');
                      setGlobalSearchResults(null);
                      if (mainMode === 'movies') fetchMovieShows(selectedMovieTopicId, fgCode, 1, '');
                      else if (mainMode === 'vod') fetchVodShows(selectedVodTopicId, fgCode, 1, '');
                      else if (mainMode === 'matches' && matchesTab === 'highlights') fetchMatchHighlights(fgCode, selectedHighlightLeague, '', false);
                    }}
                    className="p-0.5 text-blue-400 hover:text-white rounded hover:bg-blue-900/60 transition-colors cursor-pointer"
                    title="إلغاء التصفية"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setIsQuickSearchOpen(true)}
                className="flex items-center gap-2 px-3 py-1.5 bg-[#121824] hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-800/80 rounded-lg text-xs transition-colors cursor-pointer group"
                title="افتح البحث السريع بالاقتراحات الفورية"
              >
                <Search className="w-3.5 h-3.5 text-blue-400 group-hover:scale-110 transition-transform" />
                <span className="hidden sm:inline">ابحث في القنوات والمباريات والأفلام...</span>
                <span className="sm:hidden">بحث سريع</span>
                <kbd className="hidden md:inline-block text-[10px] font-mono px-1.5 py-0.5 bg-slate-900 border border-slate-700/80 rounded text-slate-400">
                  Ctrl K
                </kbd>
              </button>
            </div>
          </div>

          {/* 3. Section Header */}
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
            <div className="flex items-center gap-2">
              {mainMode === 'vod' && selectedVodShow && (
                <button
                  onClick={() => setSelectedVodShow(null)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer ml-1"
                  title="العودة لقائمة المسلسلات والأفلام"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
              <h1 className="text-lg font-bold text-white font-display">{currentSectionTitle}</h1>
              <span className="text-xs text-slate-400 tabular-nums">
                ·{' '}
                {mainMode === 'matches'
                  ? matchesTab === 'highlights'
                    ? `${displayedHighlights.length} ملخص فيديو`
                    : `${displayedMatches.length} مباراة`
                  : mainMode === 'movies'
                  ? `${movieShows.length} فيلم`
                  : mainMode === 'vod'
                  ? selectedVodShow
                    ? `${vodEpisodes.length} حلقة`
                    : `${vodShows.length} عمل`
                  : `${displayedChannels.length} قناة`}
              </span>
            </div>

            {globalSearchResults !== null && (
              <button
                onClick={() => {
                  setGlobalSearchResults(null);
                  setContentSearch('');
                }}
                className="text-xs text-blue-400 hover:text-blue-300 transition-colors cursor-pointer"
              >
                إلغاء البحث الشامل والعودة للباقة
              </button>
            )}
          </div>

          {/* 4. Dynamic Body Content by Mode */}
          {mainMode === 'masstv' && globalSearchResults === null ? (
            <MasstvSection
              activeTab={masstvTab}
              onChangeTab={(t) => {
                setMasstvTab(t);
                setSelectedMasstvCatId('all');
              }}
              liveCategories={masstvLiveCats}
              vodCategories={masstvVodCats}
              seriesCategories={masstvSeriesCats}
              selectedCategoryId={selectedMasstvCatId}
              onSelectCategory={(catId) => setSelectedMasstvCatId(catId)}
              activeStreamId={activeChannel?.id || null}
              onPlayStream={(payload) => {
                if (payload.mediaType === 'mp4') {
                  setSelectedVodShow({
                    id: payload.id,
                    name: payload.name,
                    image: payload.image,
                  });
                  setActiveVodEpisode({
                    id: payload.id,
                    name: payload.name,
                    parentId: payload.id,
                  });
                } else {
                  setActiveVodEpisode(null);
                }
                const nextCh: Channel = {
                  id: payload.id,
                  name: payload.name,
                  url: payload.rawStreamUrl,
                  agent: 'VLC',
                  topicId: 'masstv',
                  image: payload.image,
                };
                setActiveChannel(nextCh);

                // Resolve all available MASSTV qualities for any live channel starting from lowest quality
                if (payload.mediaType === 'hls') {
                  resolveChannelStream(nextCh);
                  return;
                }

                setProxiedStreamUrl(payload.proxiedStreamUrl);
                setRawStreamUrl(payload.rawStreamUrl);
                setMediaType(payload.mediaType);
                setDownloadUrl(payload.downloadUrl || null);
                setServerOptions(payload.options);
                setActiveOptionIndex(payload.activeOptionIndex);
                setResolvingStream(false);
                setStreamError(null);
                setIframeUrl(null);
                setDirectIframeUrl(null);
              }}
              onToggleFavorite={(e, item) =>
                toggleFavorite(e, {
                  id: item.id,
                  name: item.name,
                  url: item.url,
                  agent: 'VLC',
                  topicId: 'masstv',
                  image: item.image,
                })
              }
              isFavorite={isFavorite}
            />
          ) : mainMode === 'matches' && globalSearchResults === null ? (
            /* SPORT MATCHES & HIGHLIGHTS CENTER */
            <div className="space-y-6">
              {/* Top Mode Sub-tabs: Live Matches vs Highlights */}
              <div className="flex items-center gap-2 border-b border-slate-800/80 pb-3">
                <button
                  type="button"
                  onClick={() => setMatchesTab('schedule')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                    matchesTab === 'schedule'
                      ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30 ring-1 ring-blue-400'
                      : 'bg-[#121824] hover:bg-slate-800 text-slate-300 border border-slate-800'
                  }`}
                >
                  <Trophy className="w-4 h-4 text-amber-400" />
                  <span>جدول وبث المباريات المباشرة</span>
                  <span className="px-1.5 py-0.5 rounded-md bg-slate-900/80 text-[10px] text-slate-300 font-mono">
                    {matches.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMatchesTab('highlights');
                    if (matchHighlights.length === 0) {
                      fetchMatchHighlights(fgCode, selectedHighlightLeague, '', false);
                    }
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                    matchesTab === 'highlights'
                      ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30 ring-1 ring-blue-400'
                      : 'bg-[#121824] hover:bg-slate-800 text-slate-300 border border-slate-800'
                  }`}
                >
                  <Flame className="w-4 h-4 text-rose-400" />
                  <span>ملخصات وأهداف المباريات 🔥</span>
                  <span className="px-1.5 py-0.5 rounded-md bg-rose-500/20 text-[10px] text-rose-300 font-mono border border-rose-500/30">
                    {matchHighlights.length || 'HD'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setMatchCenter365Query({ gameId: 4847394 })}
                  className="px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40"
                >
                  <Trophy className="w-4 h-4 text-emerald-400" />
                  <span>التشكيلات والإحصائيات (365Scores)</span>
                </button>

              </div>

              {matchesTab === 'schedule' ? (
                /* LIVE MATCH SCHEDULE */
                loadingMatches ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div
                        key={i}
                        className="h-32 bg-[#121824] border border-slate-800/60 rounded-xl animate-pulse"
                      />
                    ))}
                  </div>
                ) : displayedMatches.length === 0 ? (
                  <div className="bg-[#121824] border border-slate-800/80 rounded-xl p-10 text-center space-y-2">
                    <Trophy className="w-10 h-10 text-slate-600 mx-auto" />
                    <p className="text-sm font-semibold text-slate-200">
                      لا توجد مباريات مطابقة للبحث في هذه اللحظة
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {displayedMatches.map((match) => (
                      <div
                        key={match.id}
                        onClick={() => handlePlayMatch(match)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handlePlayMatch(match);
                          }
                        }}
                        className="bg-[#121824] hover:bg-[#192132] border border-slate-800/80 rounded-xl p-4 flex flex-col justify-between gap-4 transition-all cursor-pointer group"
                      >
                        {/* Top Meta: Tournament & Time */}
                        <div className="flex items-center justify-between text-xs text-slate-400 border-b border-slate-800/60 pb-2.5">
                          <span className="truncate font-medium text-slate-300 flex items-center gap-1.5">
                            {match.competitionLogo && (
                              <img
                                src={match.competitionLogo}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="w-4 h-4 object-contain shrink-0"
                                onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                              />
                            )}
                            <span className="truncate">{match.tournament}</span>
                          </span>
                          <span className="flex items-center gap-1 tabular-nums text-slate-400 shrink-0">
                            <Clock className="w-3.5 h-3.5 text-blue-400" />
                            <span>{match.time || 'اليوم'}</span>
                          </span>
                        </div>

                        {/* Teams & Scoreboard */}
                        <div className="grid grid-cols-3 items-center gap-2 py-1">
                          {/* First Team */}
                          <div className="flex flex-col items-center text-center gap-2">
                            <div className="w-12 h-12 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center p-1.5 overflow-hidden">
                              {match.firstTeamImage ? (
                                <img
                                  src={match.firstTeamImage}
                                  alt={match.firstTeam}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-contain"
                                  onError={(e) => {
                                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                                  }}
                                />
                              ) : (
                                <Trophy className="w-5 h-5 text-slate-600" />
                              )}
                            </div>
                            <span className="text-xs font-bold text-white line-clamp-1">
                              {match.firstTeam}
                            </span>
                          </div>

                          {/* Score / VS */}
                          <div className="flex flex-col items-center justify-center gap-1">
                            <div className="flex items-center gap-2 text-lg font-bold text-white tabular-nums">
                              <span>{match.firstTeamScore}</span>
                              <span className="text-slate-600">:</span>
                              <span>{match.secondTeamScore}</span>
                            </div>
                            <span className="text-[11px] text-blue-400 font-medium group-hover:underline flex items-center gap-1">
                              <Play className="w-3 h-3 fill-current" />
                              <span>مشاهدة البث</span>
                            </span>
                          </div>

                          {/* Second Team */}
                          <div className="flex flex-col items-center text-center gap-2">
                            <div className="w-12 h-12 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center p-1.5 overflow-hidden">
                              {match.secondTeamImage ? (
                                <img
                                  src={match.secondTeamImage}
                                  alt={match.secondTeam}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-contain"
                                  onError={(e) => {
                                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                                  }}
                                />
                              ) : (
                                <Trophy className="w-5 h-5 text-slate-600" />
                              )}
                            </div>
                            <span className="text-xs font-bold text-white line-clamp-1">
                              {match.secondTeam}
                            </span>
                          </div>
                        </div>

                        {/* Footer: Channel Info & 365Scores Match Center */}
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pt-2 border-t border-slate-800/60">
                          <div className="flex items-center gap-2">
                            <span>القناة الناقلة: {match.channelId.replace('live_tv_', '').toUpperCase()}</span>
                            {match.hasLineups365 && (
                              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 font-bold text-[10px] border border-emerald-500/30">
                                👕 التشكيلة متوفرة
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setMatchCenter365Query({
                                  gameId: match.game365Id,
                                  team1: match.firstTeam,
                                  team2: match.secondTeam,
                                });
                              }}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-bold cursor-pointer transition-colors"
                            >
                              📊 التشكيلة والإحصائيات
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : (
                /* MATCH HIGHLIGHTS & GOALS CENTER */
                <div className="space-y-6">
                  {/* League Filter Bar & Live Refresh for Match Highlights */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
                    <div className="flex items-center gap-2 overflow-x-auto scrollbar-none text-xs">
                      {[
                        { id: 'all', label: '🌟 أحدث الملخصات اليوم' },
                        { id: 'premier_league', label: '🏴󠁧󠁢󠁥󠁮󠁧󠁿 الدوري الإنجليزي والكؤوس' },
                        { id: 'laliga', label: '🇪🇸 الدوري الإسباني وكأس الملك' },
                        { id: 'serie_a', label: '🇮🇹 الدوري الإيطالي' },
                        { id: 'champions', label: '🏆 دوري أبطال أوروبا وآسيا' },
                        { id: 'arabic', label: '🇸🇦 البطولات العربية والخليجية' },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            setSelectedHighlightLeague(tab.id);
                            fetchMatchHighlights(fgCode, tab.id, contentSearch, false);
                          }}
                          className={`px-3 py-1.5 rounded-lg whitespace-nowrap font-medium transition-all cursor-pointer ${
                            selectedHighlightLeague === tab.id
                              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30 font-bold ring-1 ring-blue-400'
                              : 'bg-slate-900/90 hover:bg-slate-800 text-slate-300 border border-slate-800'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={loadingHighlights}
                      onClick={() =>
                        fetchMatchHighlights(
                          fgCode,
                          selectedHighlightLeague,
                          contentSearch,
                          true
                        )
                      }
                      className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 disabled:opacity-50"
                      title="جلب أحدث ملخصات المباريات المرفوعة الآن"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingHighlights ? 'animate-spin' : ''}`} />
                      <span>تحديث الملخصات الآن</span>
                    </button>
                  </div>

                  {/* Highlights Grid */}
                  {loadingHighlights ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                      {Array.from({ length: 8 }).map((_, i) => (
                        <div
                          key={i}
                          className="aspect-video bg-[#121824] border border-slate-800/60 rounded-xl animate-pulse"
                        />
                      ))}
                    </div>
                  ) : displayedHighlights.length === 0 ? (
                    <div className="bg-[#121824] border border-slate-800/80 rounded-xl p-10 text-center space-y-2">
                      <Film className="w-10 h-10 text-slate-600 mx-auto" />
                      <p className="text-sm font-semibold text-slate-200">
                        لا توجد ملخصات مطابقة للبحث أو البطولة المحددة حالياً
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-6">
                      {displayedHighlights.map((show) => (
                        <div
                          key={show.id}
                          onClick={() => {
                            setActiveVodEpisode({
                              id: show.id,
                              name: show.name,
                              parentId: show.id,
                              badge: show.badge,
                            });
                            setActiveChannel({
                              id: show.id,
                              name: show.name,
                              url: show.embedUrl || '',
                              agent: 'official_stream',
                              topicId: 'sports_highlights',
                              image: show.image,
                            });
                            resolveVodEpisodeStream(
                              {
                                id: show.id,
                                name: show.name,
                                parentId: show.id,
                              },
                              show,
                              0
                            );
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              resolveVodEpisodeStream({ id: show.id, name: show.name, parentId: show.id }, show, 0);
                            }
                          }}
                          className="group flex flex-col gap-2.5 cursor-pointer"
                        >
                          {/* YouTube 16:9 Thumbnail Container */}
                          <div className="aspect-video w-full bg-[#0f172a] rounded-xl relative overflow-hidden border border-slate-800/80 group-hover:border-slate-600 transition-colors">
                            {show.image ? (
                              <img
                                src={show.image}
                                alt={show.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).src = '/1.webp';
                                }}
                              />
                            ) : (
                              <div className="w-full h-full bg-slate-900 flex items-center justify-center">
                                <Trophy className="w-10 h-10 text-slate-700" />
                              </div>
                            )}

                            {/* Subtle Play Button Center (YouTube style) */}
                            <div className="absolute inset-0 flex items-center justify-center bg-black/15 group-hover:bg-black/30 transition-colors pointer-events-none">
                              <div className="w-12 h-8 rounded-lg bg-red-600/90 group-hover:bg-red-600 text-white flex items-center justify-center shadow-lg transition-transform group-hover:scale-105">
                                <Play className="w-4 h-4 fill-current ml-0.5" />
                              </div>
                            </div>

                            {/* Bottom-left Duration Badge (YouTube style) */}
                            <span className="absolute bottom-2 left-2 z-10 px-1.5 py-0.5 rounded bg-black/85 text-white text-[11px] font-mono font-bold tracking-tight">
                              {show.badge || 'HD'}
                            </span>
                          </div>

                          {/* YouTube Metadata Row Below Thumbnail */}
                          <div className="flex items-start gap-2.5 px-0.5" dir="rtl">
                            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-600 to-indigo-900 border border-blue-400/30 flex items-center justify-center shrink-0 text-white text-sm font-bold shadow-sm mt-0.5">
                              ⚽
                            </div>
                            <div className="flex-1 min-w-0">
                              <h3
                                className="text-[13px] font-bold text-slate-100 group-hover:text-blue-400 line-clamp-2 leading-snug transition-colors"
                                title={show.name}
                              >
                                {show.name}
                              </h3>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                                <span className="truncate max-w-[170px] font-medium text-slate-300">
                                  {show.tournament || 'beIN SPORTS • بطولات'}
                                </span>
                                <span className="text-slate-500">•</span>
                                <span
                                  className={
                                    show.publishedLabel?.includes('🔥')
                                      ? 'text-emerald-400 font-semibold'
                                      : 'text-slate-400'
                                  }
                                >
                                  {show.publishedLabel || 'اليوم'}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : mainMode === 'movies' && globalSearchResults === null ? (
            /* DEDICATED UNIFIED MOVIES SECTION (BOTH SOURCES: SOURCE 1 DRAMALIVE + SOURCE 2 MASSTV) */
            <div className="space-y-5">
              {/* Quick Source Filter Bar */}
              <div className="flex flex-wrap items-center gap-2 p-2 bg-[#121824] border border-slate-800/80 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setMoviePage(1);
                    setSelectedMovieTopicId('all_movies_combined');
                  }}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                    selectedMovieTopicId === 'all_movies_combined'
                      ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-md shadow-indigo-600/30'
                      : 'bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-slate-800'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>🌟 كل الأفلام من المصدرين (شامل)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoviePage(1);
                    setSelectedMovieTopicId('source1_all_movies');
                  }}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                    selectedMovieTopicId === 'source1_all_movies'
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                      : 'bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-slate-800'
                  }`}
                >
                  <Film className="w-3.5 h-3.5 text-blue-400" />
                  <span>🎬 أفلام المصدر الأول (السيرفر الأساسي)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoviePage(1);
                    setSelectedMovieTopicId('mtv_cat_vod_all');
                  }}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                    selectedMovieTopicId === 'mtv_cat_vod_all' || selectedMovieTopicId.startsWith('mtv_cat_vod_')
                      ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/30'
                      : 'bg-slate-900/80 hover:bg-slate-800 text-amber-300 border border-amber-500/30'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5 text-amber-400" />
                  <span>🔥 أفلام المصدر الثاني (MASSTV • 113 باقة)</span>
                </button>
              </div>

              {loadingMovieShows ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <div
                      key={i}
                      className="aspect-[3/4] bg-[#121824] border border-slate-800/60 rounded-xl animate-pulse"
                    />
                  ))}
                </div>
              ) : movieShows.length === 0 ? (
                <div className="bg-[#121824] border border-slate-800/80 rounded-xl p-10 text-center space-y-2">
                  <Film className="w-10 h-10 text-slate-600 mx-auto" />
                  <p className="text-sm font-semibold text-slate-200">
                    لا توجد أفلام مطابقة للبحث في هذا القسم حالياً
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
                    {movieShows.map((movie) => {
                      const isMasstvMovie = movie.id.startsWith('mtv_movie_');
                      return (
                        <div
                          key={movie.id}
                          onClick={() => handlePlayMovieDirectly(movie)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handlePlayMovieDirectly(movie);
                            }
                          }}
                          className="group relative bg-[#121824] hover:bg-[#192132] border border-slate-800/80 hover:border-indigo-500/60 rounded-xl overflow-hidden flex flex-col transition-all cursor-pointer shadow-sm"
                        >
                          <div className="aspect-[3/4] w-full bg-slate-900 relative overflow-hidden flex items-center justify-center">
                            <span
                              className={`absolute top-2 right-2 z-10 px-2 py-0.5 rounded-md text-[10px] font-bold shadow-md ${
                                isMasstvMovie
                                  ? 'bg-amber-500 text-slate-950'
                                  : 'bg-indigo-600 text-white'
                              }`}
                            >
                              {movie.badge || (isMasstvMovie ? '🔥 MASSTV' : '🎬 المصدر 1')}
                            </span>
                            {movie.image ? (
                              <img
                                src={movie.image}
                                alt={movie.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                                }}
                              />
                            ) : (
                              <Film className="w-10 h-10 text-slate-600" />
                            )}
                            <div className="absolute inset-0 bg-black/20 group-hover:bg-black/40 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                              <div className="w-11 h-11 rounded-full bg-indigo-600 text-white flex items-center justify-center shadow-lg">
                                <Play className="w-5 h-5 fill-current ml-0.5" />
                              </div>
                            </div>
                          </div>
                          <div className="p-3">
                            <h3 className="text-xs font-bold text-slate-100 group-hover:text-indigo-400 truncate">
                              {movie.name}
                            </h3>
                            <p className="text-[11px] text-slate-400 mt-0.5 flex items-center justify-between">
                              <span>{isMasstvMovie ? 'سيرفر MASSTV' : 'السيرفر الأساسي'}</span>
                              <span className="text-indigo-400 font-semibold">تشغيل فوري ▶</span>
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Pagination Controls for Movies */}
                  {movieShows.length >= 15 && (
                    <div className="flex items-center justify-center gap-3 pt-2">
                      <button
                        disabled={moviePage <= 1}
                        onClick={() => setMoviePage((p) => Math.max(1, p - 1))}
                        className="px-4 py-2 rounded-lg bg-[#121824] hover:bg-slate-800 disabled:opacity-40 text-xs font-medium text-slate-200 border border-slate-800 cursor-pointer"
                      >
                        الصفحة السابقة
                      </button>
                      <span className="text-xs text-slate-400 tabular-nums">صفحة {moviePage}</span>
                      <button
                        onClick={() => setMoviePage((p) => p + 1)}
                        className="px-4 py-2 rounded-lg bg-[#121824] hover:bg-slate-800 text-xs font-medium text-slate-200 border border-slate-800 cursor-pointer"
                      >
                        الصفحة التالية
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : mainMode === 'vod' && globalSearchResults === null ? (
            /* DEDICATED UNIFIED SERIES LIBRARY (BOTH SOURCES: SOURCE 1 DRAMALIVE + SOURCE 2 MASSTV) */
            <div className="space-y-5">
              {/* Quick Series Source Filter Bar */}
              {!selectedVodShow && (
                <div className="flex flex-wrap items-center gap-2 p-2 bg-[#121824] border border-slate-800/80 rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setVodPage(1);
                      setSelectedVodTopicId('all_series_combined');
                    }}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                      selectedVodTopicId === 'all_series_combined'
                        ? 'bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white shadow-md shadow-purple-600/30'
                        : 'bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-slate-800'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>🌟 كل المسلسلات من المصدرين (شامل)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setVodPage(1);
                      setSelectedVodTopicId('source1_all_series');
                    }}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                      selectedVodTopicId === 'source1_all_series' ||
                      (!selectedVodTopicId.startsWith('mtv_') && selectedVodTopicId !== 'all_series_combined')
                        ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                        : 'bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-slate-800'
                    }`}
                  >
                    <Tv className="w-3.5 h-3.5 text-blue-400" />
                    <span>📺 مسلسلات المصدر الأول (دراما لايف)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setVodPage(1);
                      setSelectedVodTopicId('mtv_cat_series_all');
                    }}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                      selectedVodTopicId === 'mtv_cat_series_all' || selectedVodTopicId.startsWith('mtv_cat_series_')
                        ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/30'
                        : 'bg-slate-900/80 hover:bg-slate-800 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5 text-amber-400" />
                    <span>🔥 مسلسلات المصدر الثاني (MASSTV • {masstvSeriesCats.length || 54} باقة)</span>
                  </button>
                </div>
              )}

              {selectedVodShow ? (
                /* Episodes List for Selected Series */
                loadingVodEpisodes ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                    {Array.from({ length: 12 }).map((_, i) => (
                      <div
                        key={i}
                        className="h-14 bg-[#121824] border border-slate-800/60 rounded-xl animate-pulse"
                      />
                    ))}
                  </div>
                ) : vodEpisodes.length === 0 ? (
                  <div className="bg-[#121824] border border-slate-800/80 rounded-xl p-10 text-center space-y-2">
                    <Tv className="w-10 h-10 text-slate-600 mx-auto" />
                    <p className="text-sm font-semibold text-slate-200">
                      لا توجد حلقات متوفرة لهذا المسلسل حالياً
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                    {vodEpisodes.map((ep) => {
                      const isPlayingEp = activeVodEpisode?.id === ep.id;
                      return (
                        <button
                          key={ep.id}
                          type="button"
                          onClick={() => resolveVodEpisodeStream(ep, selectedVodShow, 0)}
                          className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-2.5 text-right w-full cursor-pointer group ${
                            isPlayingEp
                              ? 'bg-purple-600/25 text-white border-purple-500 font-bold shadow-md shadow-purple-500/10 ring-1 ring-purple-500/50'
                              : 'bg-[#121824] hover:bg-[#192132] text-slate-200 border-slate-800/80 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`p-1.5 rounded-lg shrink-0 ${
                                isPlayingEp
                                  ? 'bg-purple-600 text-white'
                                  : 'bg-slate-800/80 text-slate-400 group-hover:text-purple-400 group-hover:bg-purple-600/20'
                              } transition-colors`}
                            >
                              <Play className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-xs truncate font-medium" dir="ltr">
                              {ep.name}
                            </span>
                          </div>
                          {isPlayingEp ? (
                            <span className="text-[10px] bg-purple-500/25 text-purple-300 border border-purple-500/30 px-2 py-0.5 rounded-md shrink-0">
                              جاري التشغيل
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-500 group-hover:text-slate-300 transition-colors shrink-0">
                              تشغيل
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )
              ) : loadingVodShows ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <div
                      key={i}
                      className="aspect-[3/4] bg-[#121824] border border-slate-800/60 rounded-xl animate-pulse"
                    />
                  ))}
                </div>
              ) : vodShows.length === 0 ? (
                <div className="bg-[#121824] border border-slate-800/80 rounded-xl p-10 text-center space-y-2">
                  <Tv className="w-10 h-10 text-slate-600 mx-auto" />
                  <p className="text-sm font-semibold text-slate-200">
                    لا توجد مسلسلات مطابقة للبحث في هذا القسم حالياً
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Grid: 3:4 Posters for Series from Source 1 & Source 2 */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
                    {vodShows.map((show) => {
                      const isMasstvSeries = show.id.startsWith('mtv_series_');
                      return (
                        <div
                          key={show.id}
                          onClick={() => fetchVodEpisodes(show, fgCode)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              fetchVodEpisodes(show, fgCode);
                            }
                          }}
                          className="group relative bg-[#121824] hover:bg-[#192132] border border-slate-800/80 hover:border-purple-500/60 rounded-xl overflow-hidden flex flex-col transition-all cursor-pointer shadow-sm"
                        >
                          <div className="aspect-[3/4] w-full bg-slate-900 relative overflow-hidden flex items-center justify-center">
                            <span
                              className={`absolute top-2 right-2 z-10 px-2 py-0.5 rounded-md text-[10px] font-bold shadow-md ${
                                isMasstvSeries
                                  ? 'bg-amber-500 text-slate-950'
                                  : 'bg-purple-600 text-white'
                              }`}
                            >
                              {show.badge || (isMasstvSeries ? '🔥 MASSTV • مسلسل' : '📺 المصدر 1 • مسلسل')}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setAdminEditTarget({
                                  id: show.id,
                                  type: 'vod',
                                  originalName: show.originalName || show.name,
                                  currentName: show.name,
                                  currentImage: show.image,
                                  currentBadge: show.badge,
                                });
                                setIsAdminModalOpen(true);
                              }}
                              className="absolute top-2 left-2 z-10 p-1.5 rounded-lg bg-slate-900/85 hover:bg-blue-600 text-slate-200 hover:text-white border border-slate-700/80 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                              title="تعديل اسم المسلسل في السيرفر"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            {show.image ? (
                              <img
                                src={show.image}
                                alt={show.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                                }}
                              />
                            ) : (
                              <Tv className="w-10 h-10 text-slate-600" />
                            )}
                            <div className="absolute inset-0 bg-black/20 group-hover:bg-black/40 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                              <div className="w-11 h-11 rounded-full bg-purple-600 text-white flex items-center justify-center shadow-lg">
                                <Play className="w-5 h-5 fill-current ml-0.5" />
                              </div>
                            </div>
                          </div>
                          <div className="p-3">
                            <h3 className="text-xs font-bold text-slate-100 group-hover:text-purple-400 truncate">
                              {show.name}
                            </h3>
                            <p className="text-[11px] text-slate-400 mt-0.5 flex items-center justify-between">
                              <span>{isMasstvSeries ? 'مسلسل MASSTV' : 'دراما لايف الأساسي'}</span>
                              <span className="text-purple-400 font-semibold">عرض الحلقات ▶</span>
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Pagination Controls for Series */}
                  {vodShows.length >= 15 && (
                    <div className="flex items-center justify-center gap-3 pt-2">
                      <button
                        disabled={vodPage <= 1}
                        onClick={() => setVodPage((p) => Math.max(1, p - 1))}
                        className="px-4 py-2 rounded-lg bg-[#121824] hover:bg-slate-800 disabled:opacity-40 text-xs font-medium text-slate-200 border border-slate-800 cursor-pointer"
                      >
                        الصفحة السابقة
                      </button>
                      <span className="text-xs text-slate-400 tabular-nums">صفحة {vodPage}</span>
                      <button
                        onClick={() => setVodPage((p) => p + 1)}
                        className="px-4 py-2 rounded-lg bg-[#121824] hover:bg-slate-800 text-xs font-medium text-slate-200 border border-slate-800 cursor-pointer"
                      >
                        الصفحة التالية
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            /* TV & RADIO CHANNELS GRID */
            loadingChannels || isSearchingGlobal ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
                {Array.from({ length: 15 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-24 bg-[#121824] border border-slate-800/60 rounded-xl animate-pulse p-3"
                  />
                ))}
              </div>
            ) : displayedChannels.length === 0 ? (
              <div className="bg-[#121824] border border-slate-800/80 rounded-xl p-10 text-center space-y-3">
                <Tv className="w-10 h-10 text-slate-600 mx-auto" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-200">
                    {mainMode === 'favorites'
                      ? 'قائمة المفضلة فارغة حالياً'
                      : showCustomList
                      ? 'لم تقم بإضافة قوائم M3U أو قنوات خاصة بعد'
                      : 'لا توجد قنوات مطابقة للبحث'}
                  </p>
                  <p className="text-xs text-slate-400">
                    {mainMode === 'favorites'
                      ? 'اضغط على أيقونة القلب بجانب أي قناة لإضافتها إلى مفضلتك السريعة.'
                      : showCustomList
                      ? 'اضغط على زر إعدادات المصدر في الأعلى لإضافة رابط M3U أو قناة مباشرة.'
                      : 'اضغط على زر "بحث شامل" للبحث في جميع الـ 265 باقة دفعة واحدة.'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
                {displayedChannels.map((ch) => {
                  const isCurrent = activeChannel?.id === ch.id;
                  const fav = isFavorite(ch.id);

                  return (
                    <div
                      key={ch.id}
                      onClick={() => {
                        setActiveVodEpisode(null);
                        if (activeChannel?.id === ch.id) {
                          resolveChannelStream(ch, activeOptionIndex);
                        } else {
                          setActiveChannel(ch);
                        }
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActiveVodEpisode(null);
                          setActiveChannel(ch);
                        }
                      }}
                      className={`group relative flex flex-col justify-between p-3.5 rounded-xl border transition-all text-right cursor-pointer ${
                        isCurrent
                          ? 'bg-blue-600/15 border-blue-500 shadow-sm'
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
                          ) : mainMode === 'radio' || ch.type === 'radio' ? (
                            <Radio className="w-5 h-5 text-slate-500" />
                          ) : (
                            <Tv className="w-5 h-5 text-slate-500" />
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setAdminEditTarget({
                                id: ch.id,
                                type: 'channel',
                                originalName: ch.originalName || ch.name,
                                currentName: ch.name,
                                currentImage: ch.image,
                                currentBadge: ch.badge,
                              });
                              setIsAdminModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-400 hover:bg-slate-800 opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                            title="تعديل اسم القناة"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => toggleFavorite(e, ch)}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                              fav
                                ? 'text-rose-500 bg-rose-500/10'
                                : 'text-slate-500 hover:text-slate-200 hover:bg-slate-800'
                            }`}
                            title={fav ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
                          >
                            <Heart className={`w-4 h-4 ${fav ? 'fill-current' : ''}`} />
                          </button>
                        </div>
                      </div>

                      <div className="mt-3">
                        <h3
                          className={`text-xs font-semibold truncate ${
                            isCurrent ? 'text-blue-400' : 'text-slate-100 group-hover:text-white'
                          }`}
                        >
                          {ch.name}
                        </h3>
                        <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                          {ch.badge
                            ? ch.badge
                            : isCurrent
                            ? 'يعمل الآن'
                            : mainMode === 'radio' || ch.type === 'radio'
                            ? 'بث إذاعي مباشر'
                            : 'بث تلفزيوني مباشر'}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          )}
        </main>
      </div>
      )}

      {/* Source & FG Code Configuration Modal */}
      <SourceModal
        isOpen={isSourceModalOpen}
        onClose={() => setIsSourceModalOpen(false)}
        currentFgCode={fgCode}
        onApplyFgCode={handleApplyFgCode}
        onImportM3uChannels={handleImportM3uChannels}
        onAddCustomChannel={handleAddCustomChannel}
      />

      {/* Server & Subscriptions Admin Dashboard Modal */}
      <AdminDashboardModal
        isOpen={isAdminModalOpen}
        onClose={() => setIsAdminModalOpen(false)}
        initialEditItem={adminEditTarget}
        onSettingsUpdated={() => {
          fetchServerStatus();
          if (mainMode === 'vod') {
            fetchVodShows(selectedVodTopicId, fgCode, vodPage, contentSearch);
          } else if (mainMode === 'tv' || mainMode === 'radio') {
            fetchChannels(selectedTopicId, fgCode, mainMode);
          }
        }}
      />


      {/* 365Scores Match Center Modal */}
      <MatchCenter365Modal
        isOpen={Boolean(matchCenter365Query)}
        onClose={() => setMatchCenter365Query(null)}
        query={matchCenter365Query}
        onSelectMatchQuery={(q) => setMatchCenter365Query(q)}
        onWatchLive={() => {
          if (!matchCenter365Query) return;
          const targetMatch = matches.find(
            (m) =>
              (matchCenter365Query.gameId && m.game365Id === matchCenter365Query.gameId) ||
              (m.firstTeam === matchCenter365Query.team1 && m.secondTeam === matchCenter365Query.team2)
          );
          if (targetMatch) {
            handlePlayMatch(targetMatch);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }}
      />

      {/* Quick Spotlight Search Modal with Live Suggestions */}
      <QuickSearchModal
        isOpen={isQuickSearchOpen}
        onClose={() => setIsQuickSearchOpen(false)}
        fgCode={fgCode}
        onSelectChannel={(ch) => {
          setActiveVodEpisode(null);
          setActiveChannel(ch);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onSelectMatch={(m) => {
          handlePlayMatch(m);
        }}
        onSelectMovie={(movie) => {
          handlePlayMovieDirectly(movie);
        }}
        onSelectSeries={(series) => {
          setShowCustomList(false);
          setMainMode('vod');
          setSelectedVodShow(series);
          fetchVodEpisodes(series, fgCode);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onFullSearchSubmit={(q) => {
          setContentSearch(q);
          if (mainMode === 'movies') {
            setMoviePage(1);
            fetchMovieShows(selectedMovieTopicId, fgCode, 1, q);
          } else if (mainMode === 'vod') {
            setSelectedVodShow(null);
            fetchVodShows(selectedVodTopicId, fgCode, 1, q);
          } else if (mainMode === 'matches') {
            if (matchesTab === 'highlights') {
              fetchMatchHighlights(fgCode, selectedHighlightLeague, q, false);
            }
          } else {
            setIsSearchingGlobal(true);
            fetch(`/api/search-channels?q=${encodeURIComponent(q)}&fgCode=${encodeURIComponent(fgCode)}&lang=ar`)
              .then((r) => r.json())
              .then((data) => {
                setGlobalSearchResults(data.channels || []);
              })
              .catch(() => {})
              .finally(() => setIsSearchingGlobal(false));
          }
        }}
      />
    </div>
  );
}
