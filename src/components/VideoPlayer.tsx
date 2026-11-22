import React, { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  RefreshCw,
  AlertCircle,
  Tv,
  Sliders,
  PictureInPicture2,
  Copy,
  Check,
  ExternalLink,
  Sparkles,
} from 'lucide-react';

export interface ServerOption {
  index: number;
  label: string;
  baseLabel?: string;
  quality?: string;
  agent?: string;
  latencyMs?: number | null;
  healthy?: boolean;
  status?: number;
  reason?: string;
  isSmart?: boolean;
  streamUrl?: string;
  rawStreamUrl?: string;
  rawOptionUrl?: string;
  sourceNum?: 1 | 2;
  qualityRank?: number;
}

const getOptionQualityRank = (opt?: ServerOption | null): number => {
  if (!opt) return 0;
  if (typeof opt.qualityRank === 'number' && opt.qualityRank > 0) return opt.qualityRank;
  const q = (opt.quality || opt.baseLabel || opt.label || '').toUpperCase();
  if (q.includes('LOW') || q.includes('ضعيف') || q.includes('240') || q.includes('360')) return 6;
  if (q.includes('SD') || q.includes('480')) return 5;
  if (q.includes('HD') && !q.includes('FHD') && !q.includes('UHD') && !q.includes('1080')) return 4;
  if (q.includes('FHD') || q.includes('1080')) return 3;
  if (q.includes('HEVC')) return 2;
  if (q.includes('4K') || q.includes('UHD') || q.includes('2160')) return 1;
  return 0;
};

interface VideoPlayerProps {
  channelName: string;
  channelImage?: string;
  topicName?: string;
  proxiedStreamUrl: string | null;
  rawStreamUrl: string | null;
  iframeUrl?: string | null;
  directIframeUrl?: string | null;
  downloadUrl?: string | null;
  mediaType?: string;
  isLoading: boolean;
  error: string | null;
  options: ServerOption[];
  activeOptionIndex: number;
  onSelectOption: (index: number) => void;
  onRetry: () => void;
}

const extractYouTubeId = (url: string | null | undefined): string | null => {
  if (!url) return null;
  const match = url.match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=)|youtube-nocookie\.com\/embed\/)([\w-]{11})/i
  );
  return match ? match[1] : null;
};

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  channelName,
  channelImage,
  topicName,
  proxiedStreamUrl,
  rawStreamUrl,
  iframeUrl,
  directIframeUrl,
  downloadUrl,
  mediaType,
  isLoading,
  error,
  options,
  activeOptionIndex,
  onSelectOption,
  onRetry,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const video0Ref = useRef<HTMLVideoElement | null>(null);
  const video1Ref = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const hls0Ref = useRef<Hls | null>(null);
  const hls1Ref = useRef<Hls | null>(null);
  const [activeSlot, setActiveSlot] = useState<0 | 1>(0);
  const activeSlotRef = useRef<0 | 1>(0);
  const loadedChannelRef = useRef<string>('');
  const hasLivePlayingSlotRef = useRef<boolean>(false);
  const triedOptionsRef = useRef<Set<number>>(new Set());
  const networkRetryCountRef = useRef<number>(0);
  const hasStartedPlaybackRef = useRef<boolean>(false);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const isMutedRef = useRef<boolean>(false);
  const volumeRef = useRef<number>(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [levels, setLevels] = useState<{ height: number; bitrate: number; index: number }[]>([]);
  const [currentLevel, setCurrentLevel] = useState<number>(-1);
  const [showQualityMenu, setShowQualityMenu] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [useDirectStream, setUseDirectStream] = useState(false);
  const [useDirectIframe, setUseDirectIframe] = useState(false);
  const [showSandboxTip, setShowSandboxTip] = useState(true);
  const [isVideoBuffering, setIsVideoBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [videoDuration, setVideoDuration] = useState(0);
  const [weakNetworkMode, setWeakNetworkMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem('streampulse_weak_net');
      } catch {}
    }
    return false;
  });
  const [autoStepQuality, setAutoStepQuality] = useState<boolean>(false);
  const [autoStepNotice, setAutoStepNotice] = useState<string | null>(null);

  const autoStepQualityRef = useRef<boolean>(false);
  const weakNetworkModeRef = useRef<boolean>(weakNetworkMode);
  const ceilingRankRef = useRef<number>(1);
  const tierStartTimeRef = useRef<number>(Date.now());
  const smoothFragCountRef = useRef<number>(0);
  const recentBandwidthsRef = useRef<number[]>([]);
  const autoStepNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const optionsRef = useRef<ServerOption[]>(options);
  const activeOptionIndexRef = useRef<number>(activeOptionIndex);
  const onSelectOptionRef = useRef(onSelectOption);

  const destroySlot = (slot: 0 | 1) => {
    const h = slot === 0 ? hls0Ref.current : hls1Ref.current;
    if (h) {
      try {
        h.destroy();
      } catch {}
      if (slot === 0) hls0Ref.current = null;
      else hls1Ref.current = null;
    }
    const v = slot === 0 ? video0Ref.current : video1Ref.current;
    if (v) {
      try {
        v.muted = true;
        v.pause();
        v.removeAttribute('src');
        v.load();
      } catch {}
    }
  };

  useEffect(() => {
    return () => {
      destroySlot(0);
      destroySlot(1);
    };
  }, []);

  useEffect(() => {
    optionsRef.current = options;
    activeOptionIndexRef.current = activeOptionIndex;
    onSelectOptionRef.current = onSelectOption;
    weakNetworkModeRef.current = weakNetworkMode;
    isMutedRef.current = isMuted;
    volumeRef.current = volume;
  }, [options, activeOptionIndex, onSelectOption, weakNetworkMode, isMuted, volume]);

  const showAutoStepBanner = (msg: string) => {
    setAutoStepNotice(msg);
    if (autoStepNoticeTimerRef.current) {
      clearTimeout(autoStepNoticeTimerRef.current);
    }
    autoStepNoticeTimerRef.current = setTimeout(() => {
      setAutoStepNotice(null);
    }, 3800);
  };

  const toggleAutoStepQuality = () => {
    setAutoStepQuality((prev) => {
      const next = !prev;
      autoStepQualityRef.current = next;
      if (next) {
        ceilingRankRef.current = 3;
        tierStartTimeRef.current = Date.now();
        smoothFragCountRef.current = 0;
      }
      return next;
    });
  };

  const toggleWeakNetworkMode = () => {
    setWeakNetworkMode((prev) => {
      const next = !prev;
      weakNetworkModeRef.current = next;
      try {
        localStorage.setItem('streampulse_weak_net', next ? '1' : '0');
      } catch {}
      return next;
    });
  };

  const baseEffectiveStreamUrl = useDirectStream ? rawStreamUrl : proxiedStreamUrl;
  const effectiveStreamUrl = React.useMemo(() => {
    if (!baseEffectiveStreamUrl) return null;
    if (
      weakNetworkMode &&
      baseEffectiveStreamUrl.startsWith('/api/stream-proxy') &&
      !baseEffectiveStreamUrl.includes('onlyLowest=')
    ) {
      return `${baseEffectiveStreamUrl}${baseEffectiveStreamUrl.includes('?') ? '&' : '?'}onlyLowest=1`;
    }
    return baseEffectiveStreamUrl;
  }, [baseEffectiveStreamUrl, weakNetworkMode]);

  const isActuallyDirectStream = Boolean(
    effectiveStreamUrl &&
    effectiveStreamUrl !== '1' &&
    effectiveStreamUrl !== '0' &&
    !effectiveStreamUrl.includes('url=1&') &&
    !effectiveStreamUrl.includes('url=0&') &&
    (
      mediaType === 'hls' ||
      mediaType === 'mp4' ||
      mediaType === 'dash' ||
      effectiveStreamUrl.includes('.m3u8') ||
      effectiveStreamUrl.includes('.mp4') ||
      effectiveStreamUrl.includes('.mkv') ||
      effectiveStreamUrl.includes('/api/masstv/remux/') ||
      effectiveStreamUrl.includes('/api/stream-proxy')
    )
  );

  const hasValidDirectStream = isActuallyDirectStream;
  const shouldUseIframe = Boolean(iframeUrl && !hasValidDirectStream);

  const isYouTube = Boolean(
    (directIframeUrl || iframeUrl || rawStreamUrl || '')
      .match(/(?:youtube\.com|youtu\.be|youtube-nocookie\.com)/i)
  );

  const openInNewTab = () => {
    let target = directIframeUrl || iframeUrl || rawStreamUrl;
    if (!target) return;

    // Detect YouTube video and convert to clean official watch URL
    const ytId = extractYouTubeId(target) || extractYouTubeId(rawStreamUrl) || extractYouTubeId(iframeUrl);
    if (ytId) {
      target = `https://www.youtube.com/watch?v=${ytId}`;
    } else {
      if (target.includes('twoapistack.work')) {
        const match = target.match(/[?&]url=([^&]+)/i);
        if (match && match[1]) {
          try { target = decodeURIComponent(match[1]); } catch {}
        }
      }
      if (target.includes('twoapistack.work')) return;
    }

    try {
      const opened = window.open(target, '_blank', 'noopener,noreferrer');
      if (opened) return;
    } catch {}

    const link = document.createElement('a');
    link.href = target;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  useEffect(() => {
    triedOptionsRef.current.clear();
    autoStepQualityRef.current = true;
    setAutoStepQuality(true);
    ceilingRankRef.current = 1;
    recentBandwidthsRef.current = [];
    smoothFragCountRef.current = 0;
    tierStartTimeRef.current = Date.now();
    setAutoStepNotice(null);
    loadedChannelRef.current = '';
    hasLivePlayingSlotRef.current = false;
  }, [channelName]);

  useEffect(() => {
    setUseDirectStream(false);
    networkRetryCountRef.current = 0;
    smoothFragCountRef.current = 0;
    tierStartTimeRef.current = Date.now();
  }, [proxiedStreamUrl, rawStreamUrl]);

  useEffect(() => {
    if (shouldUseIframe) {
      setIsVideoBuffering(true);
      const timer = setTimeout(() => setIsVideoBuffering(false), 800);
      return () => clearTimeout(timer);
    }
  }, [shouldUseIframe, iframeUrl, useDirectIframe]);

  useEffect(() => {
    setStreamError(null);
    networkRetryCountRef.current = 0;
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }

    if (!effectiveStreamUrl || shouldUseIframe) {
      destroySlot(0);
      destroySlot(1);
      hasLivePlayingSlotRef.current = false;
      if (!shouldUseIframe) setIsVideoBuffering(false);
      return;
    }

    const isDirectMp4 =
      mediaType === 'mp4' ||
      effectiveStreamUrl.includes('/api/masstv/remux/') ||
      Boolean(
        rawStreamUrl &&
          /\.(mp4|mkv)(\?|$)/i.test(rawStreamUrl) &&
          !/\.m3u8(\?|$)/i.test(rawStreamUrl)
      );

    // Check if we are already playing this exact same channel and can seamlessly pre-buffer the new quality on the standby video slot!
    const isSeamlessQualitySwitch =
      loadedChannelRef.current === channelName &&
      hasLivePlayingSlotRef.current &&
      !isDirectMp4 &&
      Hls.isSupported();

    const targetSlot: 0 | 1 = isSeamlessQualitySwitch
      ? activeSlotRef.current === 0
        ? 1
        : 0
      : 0;

    if (!isSeamlessQualitySwitch) {
      destroySlot(0);
      destroySlot(1);
      loadedChannelRef.current = channelName;
      hasLivePlayingSlotRef.current = false;
      hasStartedPlaybackRef.current = false;
      activeSlotRef.current = 0;
      setActiveSlot(0);
      setLevels([]);
      setCurrentLevel(-1);
      setCurrentTime(0);
      setVideoDuration(0);
      setIsVideoBuffering(true);
    } else {
      // Clean up any unfinished preload on the standby slot while keeping the active slot playing uninterrupted!
      destroySlot(targetSlot);
    }

    const video = targetSlot === 0 ? video0Ref.current : video1Ref.current;
    if (!video) return;

    if (!isSeamlessQualitySwitch) {
      videoRef.current = video;
      video.volume = volumeRef.current;
      video.muted = isMutedRef.current;
    } else {
      // Mute standby video while it silently pre-buffers in the background so there is zero double audio
      video.muted = true;
      video.volume = 0;
    }

    (video as any)._switchedVideoLvl = false;
    (video as any)._switchedNoVideoServer = false;

    let hasSwapped = !isSeamlessQualitySwitch;

    const completeSeamlessSwap = () => {
      if (hasSwapped) return;
      hasSwapped = true;
      const prevSlot = activeSlotRef.current;
      video.volume = volumeRef.current;
      video.muted = isMutedRef.current;
      activeSlotRef.current = targetSlot;
      setActiveSlot(targetSlot);
      videoRef.current = video;
      hlsRef.current = targetSlot === 0 ? hls0Ref.current : hls1Ref.current;
      hasLivePlayingSlotRef.current = true;
      hasStartedPlaybackRef.current = true;
      tierStartTimeRef.current = Date.now();
      smoothFragCountRef.current = 0;
      networkRetryCountRef.current = 0;
      setIsVideoBuffering(false);
      setIsPlaying(true);
      if (prevSlot !== targetSlot) {
        destroySlot(prevSlot);
      }
    };

    if (isDirectMp4) {
      video.preload = 'auto';
      video.src = effectiveStreamUrl;
      const handleLoadedMeta = () => {
        setIsVideoBuffering(false);
        hasLivePlayingSlotRef.current = true;
        video
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => {
            video.muted = true;
            setIsMuted(true);
            video
              .play()
              .then(() => setIsPlaying(true))
              .catch(() => setIsPlaying(false));
          });
      };
      const handleMp4Error = () => {
        triedOptionsRef.current.add(activeOptionIndex);
        const otherOptions = options.filter(
          (o) =>
            o.index >= 0 &&
            o.index !== activeOptionIndex &&
            !triedOptionsRef.current.has(o.index)
        );
        if (otherOptions.length > 0) {
          triedOptionsRef.current.add(otherOptions[0].index);
          onSelectOption(otherOptions[0].index);
          return;
        }
        if (!useDirectStream && rawStreamUrl && rawStreamUrl.startsWith('http')) {
          setUseDirectStream(true);
          return;
        }
        setIsVideoBuffering(false);
        setStreamError('تعذر تشغيل ملف الفيديو من هذا السيرفر، يرجى اختيار سيرفر آخر بالأسفل.');
      };

      video.addEventListener('loadedmetadata', handleLoadedMeta);
      video.addEventListener('canplay', handleLoadedMeta);
      video.addEventListener('error', handleMp4Error);
      video.load();

      return () => {
        video.removeEventListener('loadedmetadata', handleLoadedMeta);
        video.removeEventListener('canplay', handleLoadedMeta);
        video.removeEventListener('error', handleMp4Error);
        video.removeAttribute('src');
      };
    }

    const handleStandbyPlaying = () => {
      if (isSeamlessQualitySwitch && !hasSwapped && video.readyState >= 2) {
        completeSeamlessSwap();
      }
    };

    const handleStandbyTimeUpdate = () => {
      if (isSeamlessQualitySwitch && !hasSwapped && !video.paused && video.currentTime > 0 && video.readyState >= 2) {
        completeSeamlessSwap();
      }
    };

    if (isSeamlessQualitySwitch) {
      video.addEventListener('playing', handleStandbyPlaying);
      video.addEventListener('timeupdate', handleStandbyTimeUpdate);
    }

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        startFragPrefetch: true,
        startLevel: 0,
        capLevelToPlayerSize: weakNetworkMode,
        abrEwmaDefaultEstimate: weakNetworkMode ? 180000 : 850000,
        abrBandWidthFactor: weakNetworkMode ? 0.55 : 0.85,
        abrBandWidthUpFactor: weakNetworkMode ? 0.35 : 0.7,
        backBufferLength: 20,
        maxBufferLength: 30,
        maxMaxBufferLength: 90,
        maxBufferHole: 2.5,
        highBufferWatchdogPeriod: 2,
        nudgeOffset: 0.25,
        nudgeMaxRetry: 18,
        liveSyncDurationCount: 2,
        liveMaxLatencyDurationCount: 8,
        manifestLoadingTimeOut: 20000,
        manifestLoadingMaxRetry: 8,
        manifestLoadingRetryDelay: 400,
        levelLoadingTimeOut: 20000,
        levelLoadingMaxRetry: 10,
        levelLoadingRetryDelay: 400,
        fragLoadingTimeOut: 25000,
        fragLoadingMaxRetry: 16,
        fragLoadingRetryDelay: 350,
      });

      if (targetSlot === 0) hls0Ref.current = hls;
      else hls1Ref.current = hls;

      if (!isSeamlessQualitySwitch) {
        hlsRef.current = hls;
      }

      hls.loadSource(effectiveStreamUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.FRAG_LOADED, (_event, data) => {
        if (targetSlot !== activeSlotRef.current) return;

        networkRetryCountRef.current = 0;
        hasStartedPlaybackRef.current = true;
        hasLivePlayingSlotRef.current = true;
        smoothFragCountRef.current += 1;

        const stats = (data as any)?.frag?.stats;
        const loadMs = stats?.loading ? Math.max(1, stats.loading.end - stats.loading.start) : 0;
        const loadedBytes = stats?.total || stats?.loaded || 0;
        const fragBps = loadMs > 5 && loadedBytes > 4000 ? (loadedBytes * 8 * 1000) / loadMs : 0;
        const hlsEst =
          hls.bandwidthEstimate && Number.isFinite(hls.bandwidthEstimate)
            ? hls.bandwidthEstimate
            : 0;
        const sampleBps =
          fragBps > 0 && hlsEst > 0 ? fragBps * 0.65 + hlsEst * 0.35 : fragBps || hlsEst;

        if (sampleBps > 50_000 && sampleBps < 200_000_000) {
          recentBandwidthsRef.current = [...recentBandwidthsRef.current.slice(-3), sampleBps];
        }

        // Automatic Gradual Quality Step-Up (LOW -> SD -> HD -> FHD) silently in background based on real internet speed & buffer stability
        if (
          autoStepQualityRef.current &&
          !weakNetworkModeRef.current &&
          smoothFragCountRef.current >= 2
        ) {
          const elapsedOnTier = Date.now() - tierStartTimeRef.current;
          if (elapsedOnTier >= 6500) {
            const curOpts = optionsRef.current;
            const curIdx = activeOptionIndexRef.current;
            const curOpt = curOpts.find((o) => o.index === curIdx);
            const curRank = getOptionQualityRank(curOpt);

            // Auto-upgrade steps LOW (6) -> SD (5) -> HD (4) -> FHD (3); 4K/HEVC (1-2) remain manual
            if (curRank > 3) {
              const minAllowedRank = Math.max(3, ceilingRankRef.current);
              const higherCandidates = curOpts
                .filter((o) => {
                  if (!o.streamUrl || o.healthy === false || o.agent === 'FFMPEG') return false;
                  const r = getOptionQualityRank(o);
                  return r >= minAllowedRank && r < curRank;
                })
                .sort((a, b) => getOptionQualityRank(b) - getOptionQualityRank(a));

              const nextOpt = higherCandidates[0];
              if (nextOpt) {
                const nextRank = getOptionQualityRank(nextOpt);
                const requiredBps =
                  nextRank === 5
                    ? 1_300_000 // SD 480p: >= 1.3 Mbps
                    : nextRank === 4
                    ? 2_800_000 // HD 720p: >= 2.8 Mbps
                    : 5_200_000; // FHD 1080p: >= 5.2 Mbps

                const bwSamples = recentBandwidthsRef.current;
                const avgBps =
                  bwSamples.length > 0
                    ? bwSamples.reduce((acc, v) => acc + v, 0) / bwSamples.length
                    : 0;

                let bufferedAhead = 0;
                try {
                  const curTime = video.currentTime;
                  for (let i = 0; i < video.buffered.length; i++) {
                    if (
                      video.buffered.start(i) <= curTime + 0.5 &&
                      video.buffered.end(i) >= curTime
                    ) {
                      bufferedAhead = video.buffered.end(i) - curTime;
                      break;
                    }
                  }
                } catch {}

                const isSmoothlyBuffered =
                  smoothFragCountRef.current >= 3 && bufferedAhead >= 1.8 && !video.paused;

                if (avgBps >= requiredBps || isSmoothlyBuffered) {
                  tierStartTimeRef.current = Date.now();
                  smoothFragCountRef.current = 0;
                  onSelectOptionRef.current(nextOpt.index);
                }
              }
            }
          }
        }
      });

      hls.on(Hls.Events.LEVEL_LOADED, () => {
        if (targetSlot === activeSlotRef.current && hasStartedPlaybackRef.current) {
          networkRetryCountRef.current = 0;
        }
      });

      hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
        const extractedLevels = data.levels
          .map((lvl, idx) => ({
            height: lvl.height || 0,
            bitrate: lvl.bitrate || 0,
            index: idx,
            videoCodec: lvl.videoCodec || '',
          }))
          .filter((l) => l.height > 0);
        if (targetSlot === activeSlotRef.current || isSeamlessQualitySwitch) {
          setLevels(extractedLevels);
        }

        if (weakNetworkMode && data.levels.length > 1 && extractedLevels.length > 0) {
          const validH264Levels = extractedLevels.filter(
            (l) =>
              !l.videoCodec.toLowerCase().includes('hev1') &&
              !l.videoCodec.toLowerCase().includes('hvc1')
          );
          const candidatePool = validH264Levels.length > 0 ? validH264Levels : extractedLevels;
          const sortedLightestFirst = [...candidatePool].sort(
            (a, b) => (a.height - b.height) || (a.bitrate - b.bitrate)
          );
          const lightestLevel = sortedLightestFirst[0];
          if (lightestLevel) {
            hls.startLevel = lightestLevel.index;
            hls.currentLevel = lightestLevel.index;
            hls.loadLevel = lightestLevel.index;
            hls.nextLoadLevel = lightestLevel.index;
            setCurrentLevel(lightestLevel.index);
          }
        } else if (extractedLevels.length > 0) {
          const fixedLvl = extractedLevels[extractedLevels.length - 1];
          if (fixedLvl) {
            hls.currentLevel = fixedLvl.index;
            hls.loadLevel = fixedLvl.index;
            setCurrentLevel(fixedLvl.index);
          }
        }

        video
          .play()
          .then(() => {
            if (!isSeamlessQualitySwitch) {
              hasLivePlayingSlotRef.current = true;
              hasStartedPlaybackRef.current = true;
              setIsPlaying(true);
              setIsVideoBuffering(false);
            } else if (video.readyState >= 2) {
              completeSeamlessSwap();
            }
          })
          .catch(() => {
            video.muted = true;
            if (!isSeamlessQualitySwitch) setIsMuted(true);
            video
              .play()
              .then(() => {
                if (!isSeamlessQualitySwitch) {
                  hasLivePlayingSlotRef.current = true;
                  hasStartedPlaybackRef.current = true;
                  setIsPlaying(true);
                  setIsVideoBuffering(false);
                } else if (video.readyState >= 2) {
                  completeSeamlessSwap();
                }
              })
              .catch(() => {});
          });
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        // If this error occurred on a background preloading slot before it swapped in, abort the background preload silently without interrupting the active video!
        if (isSeamlessQualitySwitch && !hasSwapped) {
          if (data.fatal || data.response?.code === 404 || data.response?.code === 410) {
            const failedOpt = optionsRef.current.find((o) => o.index === activeOptionIndexRef.current);
            const failedRank = getOptionQualityRank(failedOpt);
            if (failedRank > 0) {
              ceilingRankRef.current = failedRank + 1;
            }
            destroySlot(targetSlot);
          }
          return;
        }

        const httpStatus =
          data.response?.code ||
          (data as any).networkDetails?.status ||
          (data.context as any)?.response?.code;

        if (httpStatus === 404 || httpStatus === 410) {
          triedOptionsRef.current.add(activeOptionIndex);
          const otherHealthyOptions = options.filter(
            (o) =>
              o.index >= 0 &&
              o.index !== activeOptionIndex &&
              !triedOptionsRef.current.has(o.index) &&
              o.healthy !== false
          );
          const candidateOptions =
            otherHealthyOptions.length > 0
              ? otherHealthyOptions
              : options.filter(
                  (o) =>
                    o.index >= 0 &&
                    o.index !== activeOptionIndex &&
                    !triedOptionsRef.current.has(o.index)
                );

          if (candidateOptions.length > 0) {
            const nextCandidate = candidateOptions[0];
            triedOptionsRef.current.add(nextCandidate.index);
            onSelectOption(nextCandidate.index);
            return;
          }
        }

        if (!data.fatal) {
          if (
            data.details === Hls.ErrorDetails.FRAG_LOAD_TIMEOUT ||
            data.details === Hls.ErrorDetails.FRAG_LOAD_ERROR ||
            data.details === Hls.ErrorDetails.LEVEL_LOAD_TIMEOUT ||
            data.details === Hls.ErrorDetails.BUFFER_STALLED_ERROR
          ) {
            smoothFragCountRef.current = 0;
            if (hls.levels && hls.levels.length > 1) {
              hls.nextLoadLevel = 0;
            }
            if (
              autoStepQualityRef.current &&
              (data.details === Hls.ErrorDetails.FRAG_LOAD_TIMEOUT ||
                data.details === Hls.ErrorDetails.BUFFER_STALLED_ERROR) &&
              Date.now() - tierStartTimeRef.current > 4000
            ) {
              const curOpts = optionsRef.current;
              const curIdx = activeOptionIndexRef.current;
              const curOpt = curOpts.find((o) => o.index === curIdx);
              const curRank = getOptionQualityRank(curOpt);
              if (curRank > 0) {
                const lowerCandidates = curOpts
                  .filter((o) => {
                    if (!o.streamUrl || o.healthy === false || o.agent === 'FFMPEG') return false;
                    const r = getOptionQualityRank(o);
                    return r > curRank;
                  })
                  .sort((a, b) => getOptionQualityRank(a) - getOptionQualityRank(b));

                if (lowerCandidates.length > 0) {
                  const saferOpt = lowerCandidates[0];
                  ceilingRankRef.current = curRank + 1;
                  tierStartTimeRef.current = Date.now();
                  onSelectOptionRef.current(saferOpt.index);
                  return;
                }
              }
            }
            if (data.details === Hls.ErrorDetails.BUFFER_STALLED_ERROR && video.buffered.length > 0) {
              const cur = video.currentTime;
              for (let i = 0; i < video.buffered.length; i++) {
                const start = video.buffered.start(i);
                const end = video.buffered.end(i);
                if (start > cur && start - cur <= 4.5 && end > start + 0.3) {
                  video.currentTime = start + 0.1;
                  break;
                }
              }
            }
          }
          return;
        }

        switch (data.type) {
          case Hls.ErrorTypes.NETWORK_ERROR: {
            const isManifestError =
              data.details === Hls.ErrorDetails.MANIFEST_LOAD_ERROR ||
              data.details === Hls.ErrorDetails.MANIFEST_LOAD_TIMEOUT ||
              data.details === Hls.ErrorDetails.MANIFEST_PARSING_ERROR;

            const maxAllowedRetries = hasStartedPlaybackRef.current ? 15 : (isManifestError ? 2 : 4);

            if (networkRetryCountRef.current < maxAllowedRetries) {
              networkRetryCountRef.current += 1;
              if (hls.levels && hls.levels.length > 1) {
                hls.loadLevel = 0;
                hls.nextLoadLevel = 0;
              }
              if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
              retryTimerRef.current = setTimeout(() => {
                if (hlsRef.current) {
                  hlsRef.current.startLoad();
                }
              }, 700);
              return;
            }

            triedOptionsRef.current.add(activeOptionIndex);
            const otherHealthy = options.filter(
              (o) =>
                o.index >= 0 &&
                o.index !== activeOptionIndex &&
                !triedOptionsRef.current.has(o.index) &&
                o.healthy !== false
            );
            const candidatePool =
              otherHealthy.length > 0
                ? otherHealthy
                : options.filter(
                    (o) =>
                      o.index >= 0 &&
                      o.index !== activeOptionIndex &&
                      !triedOptionsRef.current.has(o.index)
                  );

            if (candidatePool.length > 0) {
              triedOptionsRef.current.add(candidatePool[0].index);
              onSelectOption(candidatePool[0].index);
            } else {
              setStreamError('تعذر الاتصال بهذا السيرفر حالياً بسبب ضعف الشبكة، اضغط إعادة المحاولة أو اختر سيرفراً آخر.');
            }
            break;
          }
          case Hls.ErrorTypes.MEDIA_ERROR:
            hls.recoverMediaError();
            break;
          default:
            setStreamError('تعذر تشغيل هذا السيرفر، يرجى اختيار سيرفر آخر من القائمة بالأسفل.');
            hls.destroy();
            break;
        }
      });
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = effectiveStreamUrl;
      video.addEventListener('loadedmetadata', () => {
        hasLivePlayingSlotRef.current = true;
        setIsVideoBuffering(false);
        video.play().catch(() => {});
      });
    }

    return () => {
      if (isSeamlessQualitySwitch) {
        video.removeEventListener('playing', handleStandbyPlaying);
        video.removeEventListener('timeupdate', handleStandbyTimeUpdate);
        if (!hasSwapped) {
          destroySlot(targetSlot);
        }
      }
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
    };
  }, [effectiveStreamUrl, shouldUseIframe, rawStreamUrl, useDirectStream, weakNetworkMode, mediaType]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setIsMuted(video.muted);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    if (videoRef.current) {
      videoRef.current.volume = val;
      videoRef.current.muted = val === 0;
      setIsMuted(val === 0);
    }
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const togglePiP = async () => {
    try {
      if (videoRef.current && document.pictureInPictureElement !== videoRef.current) {
        await videoRef.current.requestPictureInPicture();
      } else if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      }
    } catch {}
  };

  const handleLevelChange = (levelIndex: number) => {
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIndex;
      setCurrentLevel(levelIndex);
    }
    setShowQualityMenu(false);
  };

  const copyStreamUrl = () => {
    if (!rawStreamUrl) return;
    navigator.clipboard.writeText(rawStreamUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const isSeekableVod = videoDuration > 0 && Number.isFinite(videoDuration) && videoDuration < 86400;

  const formatVideoTime = (sec: number) => {
    if (!Number.isFinite(sec) || sec < 0) return '00:00';
    const total = Math.floor(sec);
    const hrs = Math.floor(total / 3600);
    const mins = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    if (hrs > 0) {
      return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleSeekChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setCurrentTime(val);
    if (videoRef.current && Number.isFinite(val)) {
      videoRef.current.currentTime = val;
    }
  };

  const skipSeconds = (delta: number) => {
    if (!videoRef.current || !isSeekableVod) return;
    const next = Math.min(Math.max(0, videoRef.current.currentTime + delta), videoDuration);
    videoRef.current.currentTime = next;
    setCurrentTime(next);
  };

  const displayError = error || streamError;

  return (
    <div className="bg-[#121824] border border-slate-800/80 rounded-xl overflow-hidden">
      {/* Video Viewport */}
      <div
        ref={containerRef}
        className="relative aspect-video w-full bg-[#060b16] bg-[url('/1.webp')] bg-cover bg-center flex items-center justify-center group overflow-hidden"
      >
        {shouldUseIframe && iframeUrl ? (
          <div className="relative w-full h-full flex flex-col">
            {/* Top Bar for Embedded Iframe with Direct Window Button */}
            <div className="absolute top-2.5 right-2.5 left-2.5 z-30 flex items-center justify-between gap-2 pointer-events-auto">
              <div className="flex items-center gap-2">
                <button
                  onClick={openInNewTab}
                  className={`px-3.5 py-1.5 rounded-lg text-white text-xs font-bold flex items-center gap-1.5 shadow-lg backdrop-blur-md transition-all cursor-pointer hover:scale-105 active:scale-95 ${
                    isYouTube
                      ? 'bg-red-600 hover:bg-red-500 shadow-red-950/50 ring-1 ring-red-400/40'
                      : 'bg-blue-600 hover:bg-blue-500'
                  }`}
                  title="فتح المشغل في نافذة مستقلة لتجاوز أي قيود أو أخطاء"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{isYouTube ? 'فتح في نافذة مستقلة (YouTube)' : 'فتح في نافذة مستقلة (بدون Sandbox)'}</span>
                </button>
                {directIframeUrl && directIframeUrl !== iframeUrl && (
                  <button
                    onClick={() => setUseDirectIframe((prev) => !prev)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-200 text-xs font-medium border border-slate-700/80 backdrop-blur-md transition-colors cursor-pointer"
                    title="التبديل بين المشغل الداخلي والمباشر"
                  >
                    {useDirectIframe ? 'المشغل الداخلي' : 'المشغل المباشر'}
                  </button>
                )}
              </div>
              <button
                onClick={() => {
                  const target = directIframeUrl || iframeUrl;
                  if (target) {
                    navigator.clipboard.writeText(target);
                    setCopiedUrl(true);
                    setTimeout(() => setCopiedUrl(false), 2000);
                  }
                }}
                className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-200 border border-slate-700/80 backdrop-blur-md transition-colors cursor-pointer"
                title="نسخ رابط المشغل المباشر"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>

            <iframe
              src={useDirectIframe && directIframeUrl ? directIframeUrl : iframeUrl}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
              sandbox={
                isYouTube
                  ? undefined
                  : "allow-scripts allow-same-origin allow-forms allow-presentation allow-top-navigation-by-user-activation allow-popups allow-popups-to-escape-sandbox"
              }
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
              title={channelName}
              onLoad={() => setIsVideoBuffering(false)}
            />
          </div>
        ) : (
          <div className="relative w-full h-full">
            {([0, 1] as const).map((slotIdx) => {
              const isCurrentSlot = activeSlot === slotIdx;
              return (
                <video
                  key={slotIdx}
                  ref={(el) => {
                    if (slotIdx === 0) video0Ref.current = el;
                    else video1Ref.current = el;
                    if (activeSlotRef.current === slotIdx) {
                      videoRef.current = el;
                    }
                  }}
                  poster={isPlaying && !isVideoBuffering ? undefined : '/1.webp'}
                  className={`absolute inset-0 w-full h-full object-contain cursor-pointer transition-opacity duration-150 ${
                    isCurrentSlot ? 'opacity-100 z-10 pointer-events-auto' : 'opacity-0 z-0 pointer-events-none'
                  }`}
                  playsInline
                  onClick={togglePlay}
                  onLoadStart={() => {
                    if (activeSlotRef.current !== slotIdx) return;
                    if (!hasLivePlayingSlotRef.current) {
                      setIsVideoBuffering(true);
                    }
                  }}
                  onWaiting={() => {
                    if (activeSlotRef.current !== slotIdx) return;
                    if (!hasLivePlayingSlotRef.current) {
                      setIsVideoBuffering(true);
                    }
                  }}
                  onLoadedData={() => {
                    if (activeSlotRef.current !== slotIdx) return;
                    setIsVideoBuffering(false);
                  }}
                  onCanPlay={() => {
                    if (activeSlotRef.current !== slotIdx) return;
                    setIsVideoBuffering(false);
                  }}
                  onPlaying={() => {
                    if (activeSlotRef.current !== slotIdx) return;
                    hasLivePlayingSlotRef.current = true;
                    setIsPlaying(true);
                    setIsVideoBuffering(false);
                  }}
                  onLoadedMetadata={(e) => {
                    if (activeSlotRef.current !== slotIdx) return;
                    const d = e.currentTarget.duration;
                    if (Number.isFinite(d) && d > 0) setVideoDuration(d);
                  }}
                  onDurationChange={(e) => {
                    if (activeSlotRef.current !== slotIdx) return;
                    const d = e.currentTarget.duration;
                    if (Number.isFinite(d) && d > 0) setVideoDuration(d);
                  }}
                  onTimeUpdate={(e) => {
                    if (activeSlotRef.current !== slotIdx) return;
                    const v = e.currentTarget;
                    setCurrentTime(v.currentTime || 0);
                    if (Number.isFinite(v.duration) && v.duration > 0 && v.duration !== videoDuration) {
                      setVideoDuration(v.duration);
                    }
                    if (!v.paused && v.currentTime > 0 && v.readyState >= 2) {
                      hasLivePlayingSlotRef.current = true;
                      if (isVideoBuffering) setIsVideoBuffering(false);
                      if (!isPlaying) setIsPlaying(true);

                      const isRadioStream =
                        topicName?.includes('راديو') || topicName?.toLowerCase().includes('radio');
                      if (!isRadioStream && v.currentTime > 3 && v.videoWidth === 0) {
                        const hls = hlsRef.current;
                        if (hls && hls.levels && hls.levels.length > 1) {
                          const nextVideoLvl = hls.levels.findIndex(
                            (lvl, idx) =>
                              idx !== hls.currentLevel &&
                              (lvl.height > 0 || Boolean(lvl.videoCodec)) &&
                              !lvl.videoCodec?.toLowerCase().includes('hev1') &&
                              !lvl.videoCodec?.toLowerCase().includes('hvc1')
                          );
                          if (nextVideoLvl !== -1 && !(v as any)._switchedVideoLvl) {
                            (v as any)._switchedVideoLvl = true;
                            hls.currentLevel = nextVideoLvl;
                            return;
                          }
                        }
                        if (options.length > 1 && !(v as any)._switchedNoVideoServer) {
                          (v as any)._switchedNoVideoServer = true;
                          const otherOptions = options.filter((o) => o.index !== activeOptionIndex);
                          if (otherOptions.length > 0) {
                            onSelectOption(otherOptions[0].index);
                          }
                        }
                      }
                    }
                  }}
                  onPlay={() => {
                    if (activeSlotRef.current === slotIdx) setIsPlaying(true);
                  }}
                  onPause={() => {
                    if (activeSlotRef.current === slotIdx) setIsPlaying(false);
                  }}
                />
              );
            })}
          </div>
        )}

        {/* Professional Cover + Animated Loading Spinner Overlay */}
        {(isLoading || (isVideoBuffering && !displayError)) && (
          <div className="absolute inset-0 bg-[url('/1.webp')] bg-cover bg-center z-20 flex flex-col items-center justify-center">
            <div className="absolute inset-0 bg-gradient-to-t from-[#030712]/95 via-[#030712]/60 to-[#030712]/40 backdrop-blur-[2px]" />
            <div className="relative z-10 flex flex-col items-center justify-center gap-4 px-6 text-center">
              {/* Glowing Double-Ring Spinner */}
              <div className="relative flex items-center justify-center w-16 h-16">
                <div className="absolute inset-0 rounded-full border-4 border-sky-400/20" />
                <div className="absolute inset-0 rounded-full border-4 border-sky-400 border-t-transparent animate-spin shadow-[0_0_25px_rgba(56,189,248,0.6)]" />
                {channelImage ? (
                  <img
                    src={channelImage}
                    alt={channelName}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 object-contain rounded-full"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <Tv className="w-6 h-6 text-sky-400 animate-pulse" />
                )}
              </div>

              <div className="bg-slate-950/85 border border-sky-500/35 px-5 py-2.5 rounded-full shadow-2xl backdrop-blur-md flex flex-col items-center gap-0.5">
                <p className="text-xs sm:text-sm font-bold text-white">
                  {isLoading
                    ? 'جاري فحص السيرفرات واختيار الأسرع استجابة...'
                    : 'جاري تحميل البث المباشر وتجهيز الصورة...'}
                </p>
                {channelName && (
                  <span className="text-[11px] font-medium text-sky-300">{channelName}</span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Auto-Gradual Quality Step Toast Banner */}
        {autoStepNotice && !isLoading && !displayError && (
          <div className="absolute top-3 left-3 z-20 pointer-events-none">
            <div className="bg-slate-950/85 border border-blue-500/40 text-blue-200 text-xs font-semibold px-3 py-1.5 rounded-lg shadow-lg backdrop-blur-md flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping shrink-0" />
              <span>{autoStepNotice}</span>
            </div>
          </div>
        )}

        {/* Error Overlay */}
        {!isLoading && displayError && (
          <div className="absolute inset-0 bg-black/85 flex flex-col items-center justify-center gap-4 p-6 text-center z-20">
            <AlertCircle className="w-10 h-10 text-amber-400" />
            <div className="max-w-md space-y-1">
              <p className="text-base font-semibold text-white">{displayError}</p>
              <p className="text-xs text-slate-400">
                يمكنك التبديل فوراً إلى أحد السيرفرات الاحتياطية بالأسفل أو إعادة المحاولة.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap justify-center">
              <button
                onClick={onRetry}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>إعادة المحاولة</span>
              </button>
              {options.filter((o) => o.index !== activeOptionIndex).length > 0 && (() => {
                const currentIdx = options.findIndex((o) => o.index === activeOptionIndex);
                const nextServer =
                  options[(currentIdx + 1) % options.length] ||
                  options.find((o) => o.index !== activeOptionIndex);
                if (!nextServer) return null;
                return (
                  <button
                    onClick={() => {
                      triedOptionsRef.current.clear();
                      onSelectOption(nextServer.index);
                    }}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                  >
                    تجربة السيرفر التالي ({nextServer.baseLabel || nextServer.label})
                  </button>
                );
              })()}
            </div>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !displayError && !effectiveStreamUrl && !shouldUseIframe && (
          <div className="flex flex-col items-center justify-center gap-3 text-slate-400 p-6 text-center">
            <Tv className="w-12 h-12 text-slate-600" />
            <p className="text-sm">اختر قناة من القائمة لبدء المشاهدة المباشرة</p>
          </div>
        )}

        {/* Bottom Custom Controls Bar */}
        {!shouldUseIframe && effectiveStreamUrl && (
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent px-4 pt-10 pb-3 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col gap-2 z-10">
            {/* Interactive Timeline Seek Bar for Highlights & VOD */}
            {isSeekableVod && (
              <div className="flex items-center gap-2.5 w-full" dir="ltr">
                <span className="text-[11px] font-mono text-sky-300 tabular-nums shrink-0">
                  {formatVideoTime(currentTime)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={videoDuration || 100}
                  step={0.5}
                  value={Math.min(currentTime, videoDuration || 100)}
                  onChange={handleSeekChange}
                  className="w-full h-1.5 bg-slate-700/80 rounded-lg accent-blue-500 cursor-pointer"
                />
                <span className="text-[11px] font-mono text-slate-300 tabular-nums shrink-0">
                  {formatVideoTime(videoDuration)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 sm:gap-3">
                <button
                  onClick={togglePlay}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                  title={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>

                {isSeekableVod && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => skipSeconds(-10)}
                      className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-mono transition-colors cursor-pointer"
                      title="إرجاع 10 ثوانٍ"
                    >
                      -10s
                    </button>
                    <button
                      onClick={() => skipSeconds(10)}
                      className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-mono transition-colors cursor-pointer"
                      title="تقديم 10 ثوانٍ"
                    >
                      +10s
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    onClick={toggleMute}
                    className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                    title={isMuted ? 'إلغاء كتم الصوت' : 'كتم الصوت'}
                  >
                    {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={isMuted ? 0 : volume}
                    onChange={handleVolumeChange}
                    className="w-20 accent-blue-500 cursor-pointer hidden sm:block"
                  />
                </div>

                <span className="text-xs font-medium text-slate-200 truncate max-w-[160px] sm:max-w-xs">
                  {channelName}
                </span>
              </div>

              <div className="flex items-center gap-2 relative">
                {levels.length > 1 && (
                  <div className="relative">
                    <button
                      onClick={() => setShowQualityMenu((prev) => !prev)}
                      className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-mono flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>
                        {`${levels.find((l) => l.index === currentLevel)?.height || levels[0]?.height || 720}p`}
                      </span>
                    </button>
                    {showQualityMenu && (
                      <div className="absolute bottom-full left-0 mb-2 w-32 bg-slate-900 border border-slate-700 rounded-lg py-1 shadow-xl z-30">
                        {levels.map((lvl) => (
                          <button
                            key={lvl.index}
                            onClick={() => handleLevelChange(lvl.index)}
                            className={`w-full text-right px-3 py-1.5 text-xs font-mono hover:bg-slate-800 ${
                              currentLevel === lvl.index ? 'text-blue-400 font-semibold' : 'text-slate-200'
                            }`}
                          >
                            {lvl.height}p
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <button
                  onClick={togglePiP}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                  title="صورة داخل صورة"
                >
                  <PictureInPicture2 className="w-4 h-4" />
                </button>

                <button
                  onClick={toggleFullscreen}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                  title="ملء الشاشة"
                >
                  {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Helpful Sandbox Notice ONLY if a third-party non-direct Embed is active */}
      {shouldUseIframe && showSandboxTip && !isYouTube && (
        <div className="border-t px-4 py-2.5 flex items-center justify-between text-xs gap-3 flex-wrap bg-blue-950/40 border-blue-900/40 text-blue-200">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="w-2 h-2 rounded-full shrink-0 animate-pulse bg-blue-400" />
            <span>
              💡 <strong>تنبيه لتجاوز الحظر:</strong> إذا ظهرت رسالة <code className="bg-blue-900/50 px-1 py-0.5 rounded text-amber-300">Disable sandbox to play the video</code>:
            </span>
            <button
              onClick={openInNewTab}
              className="font-bold px-2.5 py-1 rounded-md cursor-pointer inline-flex items-center gap-1.5 transition-all text-xs bg-blue-600 hover:bg-blue-500 text-white shadow-sm"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>فتح الفيديو في نافذة مستقلة</span>
            </button>
          </div>
          <button
            onClick={() => setShowSandboxTip(false)}
            className="text-slate-400 hover:text-white text-xs px-2 py-0.5 rounded cursor-pointer shrink-0"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* Info & Multi-Server Switcher Bar */}
      <div className="p-4 border-t border-slate-800/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Channel Identity */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center overflow-hidden shrink-0">
            {channelImage ? (
              <img
                src={channelImage}
                alt={channelName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain p-1"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
            ) : (
              <Tv className="w-5 h-5 text-slate-500" />
            )}
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-white truncate">{channelName || 'لم يتم اختيار قناة'}</h2>
            <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5 flex-wrap">
              <span className="whitespace-nowrap">{topicName || 'البث المباشر'}</span>
              {options.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="whitespace-nowrap tabular-nums">{options.length} سيرفرات متوفرة</span>
                </>
              )}
              {(() => {
                const activeOpt = options.find((o) => o.index === activeOptionIndex);
                if (activeOpt) {
                  return (
                    <>
                      <span aria-hidden="true">·</span>
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-500/10 border border-blue-500/30 text-blue-400 font-semibold tabular-nums whitespace-nowrap text-xs"
                      >
                        {activeOpt.baseLabel || activeOpt.label}
                      </span>
                    </>
                  );
                }
                return null;
              })()}
              {(directIframeUrl || iframeUrl) && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    onClick={openInNewTab}
                    className={`inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer font-medium ${
                      isYouTube ? 'text-red-400 hover:text-red-300' : 'text-emerald-400 hover:text-emerald-300'
                    }`}
                    title="فتح المشغل في نافذة مستقلة لتفادي أي حظر"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>{isYouTube ? 'مشاهدة في نافذة مستقلة (YouTube)' : 'مشاهدة في نافذة مستقلة'}</span>
                  </button>
                </>
              )}
              {rawStreamUrl && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    onClick={copyStreamUrl}
                    className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 transition-colors whitespace-nowrap cursor-pointer"
                    title="نسخ رابط البث المباشر المستخرج"
                  >
                    {copiedUrl ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedUrl ? 'تم نسخ الرابط' : 'نسخ رابط M3U8'}</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Server Switcher Buttons (Fixed Qualities Only) */}
        {options.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap">
            {options
              .filter((opt) => {
                const hasHealthy = options.some((o) => o.healthy !== false);
                if (hasHealthy && opt.healthy === false && opt.index !== activeOptionIndex) {
                  return false;
                }
                return true;
              })
              .map((opt) => {
                const isActive = opt.index === activeOptionIndex;
                const displayLabel = opt.baseLabel || opt.label;
                const isBroken = opt.healthy === false;
                return (
                  <button
                    key={opt.index}
                    onClick={() => {
                      // When user manually clicks a specific quality button, lock to that quality unless they re-enable auto-step
                      autoStepQualityRef.current = false;
                      setAutoStepQuality(false);
                      onSelectOption(opt.index);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                      isActive
                        ? 'bg-blue-600 text-white shadow-xs'
                        : isBroken
                        ? 'bg-red-950/40 hover:bg-red-900/60 text-red-400 border border-red-800/40 opacity-75'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
                    }`}
                    title={
                      isBroken
                        ? `${displayLabel} — معطل (${opt.reason || '404'})`
                        : opt.latencyMs
                        ? `${displayLabel} — استجابة ${opt.latencyMs}ms`
                        : `التبديل إلى ${displayLabel}`
                    }
                  >
                    {isBroken ? (
                      <span className="w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" />
                    ) : opt.healthy ? (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                    ) : null}
                    <span>{displayLabel}</span>
                  </button>
                );
              })}
            <button
              onClick={onRetry}
              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 transition-colors cursor-pointer"
              title="إعادة تحميل السيرفر الحالي"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
