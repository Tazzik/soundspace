'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

type RepeatMode = 'off' | 'all' | 'one';

export type Track = {
  id: string;
  title: string;
  artist: string;
  /** Direct audio URL for HTML Audio tracks. Empty for YouTube tracks. */
  src: string;
  /** Defaults to 'audio'. */
  kind?: 'audio' | 'youtube';
  /** YouTube video id, required when kind is 'youtube'. */
  videoId?: string;
  /** A https image URL or a CSS gradient. */
  cover?: string;
  duration?: number;
  sourceLabel?: string;
};

type PlayerContextValue = {
  current: Track | null;
  queue: Track[];
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  error: string | null;
  setTrack: (track: Track) => void;
  playTrack: (track: Track) => void;
  toggle: () => void;
  nextTrack: () => void;
  previousTrack: () => void;
  seek: (time: number) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;
  enqueue: (track: Track) => void;
  removeFromQueue: (trackId: string) => void;
  clearQueue: () => void;
  importLocalFiles: (files: FileList | File[]) => number;
  clearError: () => void;
};

/* ---------- Minimal typings for the YouTube IFrame Player API ---------- */

type YTPlayer = {
  loadVideoById: (options: { videoId: string; startSeconds?: number }) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
};

type YTEvent = { data: number };

type YTNamespace = {
  Player: new (
    element: HTMLElement,
    options: {
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: () => void;
        onStateChange?: (event: YTEvent) => void;
        onError?: (event: YTEvent) => void;
      };
    },
  ) => YTPlayer;
};

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const YT_ENDED = 0;
const YT_PLAYING = 1;
const YT_PAUSED = 2;
const YT_BUFFERING = 3;

const YT_ERRORS: Record<number, string> = {
  2: 'YouTube не принял идентификатор видео.',
  5: 'Плеер YouTube не смог воспроизвести это видео.',
  100: 'Видео удалено или скрыто автором.',
  101: 'Автор запретил встраивание этого видео.',
  150: 'Автор запретил встраивание этого видео.',
};

let youTubeApiPromise: Promise<void> | null = null;

function loadYouTubeApi(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('YouTube API доступен только в браузере'));
  if (window.YT?.Player) return Promise.resolve();
  if (youTubeApiPromise) return youTubeApiPromise;

  youTubeApiPromise = new Promise<void>((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve();
    };

    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = () => {
      youTubeApiPromise = null;
      reject(new Error('Скрипт YouTube не загрузился'));
    };
    document.head.appendChild(script);
  });

  return youTubeApiPromise;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

function makeLocalTrack(file: File): Track {
  const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const title = file.name.replace(/\.[^.]+$/, '') || 'Локальный аудиофайл';

  return {
    id: `local-${id}`,
    title,
    artist: 'Локальный файл',
    src: URL.createObjectURL(file),
    kind: 'audio',
    cover: 'linear-gradient(135deg, #7c3aed 0%, #0ea5e9 100%)',
    sourceLabel: 'Только на этом устройстве',
  };
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const ytHostRef = useRef<HTMLDivElement>(null);
  const ytPlayerRef = useRef<YTPlayer | null>(null);
  const ytPromiseRef = useRef<Promise<YTPlayer> | null>(null);
  const ytStateRef = useRef<(code: number) => void>(() => {});
  const ytErrorRef = useRef<(code: number) => void>(() => {});
  const localUrlsRef = useRef<string[]>([]);
  const currentRef = useRef<Track | null>(null);
  const queueRef = useRef<Track[]>([]);
  const historyRef = useRef<Track[]>([]);
  const shuffleRef = useRef(false);
  const repeatModeRef = useRef<RepeatMode>('off');
  const volumeRef = useRef(0.8);
  const mutedRef = useRef(false);

  const [current, setCurrent] = useState<Track | null>(null);
  const [queue, setQueue] = useState<Track[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [error, setError] = useState<string | null>(null);

  const updateCurrent = useCallback((track: Track | null) => {
    currentRef.current = track;
    setCurrent(track);
  }, []);

  const updateQueue = useCallback((tracks: Track[]) => {
    queueRef.current = tracks;
    setQueue(tracks);
  }, []);

  // The YouTube player is created once and lives in the root layout, so it
  // keeps playing while the user navigates between pages.
  const getYouTubePlayer = useCallback((): Promise<YTPlayer> => {
    if (ytPromiseRef.current) return ytPromiseRef.current;

    const promise = loadYouTubeApi().then(() => new Promise<YTPlayer>((resolve, reject) => {
      const host = ytHostRef.current;
      if (!host || !window.YT) {
        reject(new Error('Контейнер плеера YouTube недоступен'));
        return;
      }

      // YouTube replaces the element it is given, so give it a child that
      // React does not manage.
      const target = document.createElement('div');
      host.appendChild(target);

      const player: YTPlayer = new window.YT.Player(target, {
        width: '100%',
        height: '100%',
        playerVars: { playsinline: 1, rel: 0, origin: window.location.origin },
        events: {
          onReady: () => {
            ytPlayerRef.current = player;
            resolve(player);
          },
          onStateChange: (event) => ytStateRef.current(event.data),
          onError: (event) => ytErrorRef.current(event.data),
        },
      });
    }));

    ytPromiseRef.current = promise;
    promise.catch(() => {
      if (ytPromiseRef.current === promise) ytPromiseRef.current = null;
    });
    return promise;
  }, []);

  const startTrack = useCallback((track: Track) => {
    const isYouTube = track.kind === 'youtube';

    if (isYouTube ? !track.videoId : !track.src) {
      setError('У этой композиции нет доступного источника звука.');
      setIsPlaying(false);
      return;
    }

    updateCurrent(track);
    setCurrentTime(0);
    setDuration(track.duration ?? 0);
    setError(null);

    const audio = audioRef.current;

    if (isYouTube) {
      if (audio) audio.pause();
      setIsPlaying(false); // the player's state events switch this to true

      void getYouTubePlayer()
        .then((player) => {
          // A newer track may have been selected while the player was loading.
          if (currentRef.current?.id !== track.id) return;
          player.setVolume(Math.round(volumeRef.current * 100));
          if (mutedRef.current) player.mute(); else player.unMute();
          player.loadVideoById({ videoId: track.videoId as string });
        })
        .catch(() => {
          setIsPlaying(false);
          setError('Не удалось загрузить плеер YouTube. Проверь соединение и расширения, которые блокируют встроенные плееры.');
        });
      return;
    }

    // Switching from YouTube to a file: stop the video first.
    try { ytPlayerRef.current?.stopVideo(); } catch { /* player not ready */ }

    if (!audio) {
      setError('Аудиоплеер ещё не готов. Обнови страницу и попробуй снова.');
      setIsPlaying(false);
      return;
    }

    audio.pause();
    audio.src = track.src;
    audio.volume = volumeRef.current;
    audio.muted = mutedRef.current;
    audio.load();

    // play() вызывается непосредственно в обработчике действия пользователя.
    const playRequest = audio.play();
    if (playRequest) {
      playRequest
        .then(() => setIsPlaying(true))
        .catch(() => {
          setIsPlaying(false);
          setError('Браузер не смог начать воспроизведение. Проверь формат файла и нажми Play ещё раз.');
        });
    } else {
      setIsPlaying(true);
    }
  }, [getYouTubePlayer, updateCurrent]);

  const playTrack = useCallback((track: Track) => {
    updateQueue(queueRef.current.filter((item) => item.id !== track.id));
    if (currentRef.current && currentRef.current.id !== track.id) {
      historyRef.current = [...historyRef.current, currentRef.current];
    }
    startTrack(track);
  }, [startTrack, updateQueue]);

  // Manual Next moves through the queue and, when it is exhausted,
  // wraps to the oldest previously played track. This circular navigation
  // is independent of the Repeat setting.
  const nextTrack = useCallback(() => {
    const items = queueRef.current;
    const currentItem = currentRef.current;

    if (items.length > 0) {
      const index = shuffleRef.current && items.length > 1
        ? Math.floor(Math.random() * items.length)
        : 0;
      const next = items[index];
      const rest = items.filter((_, itemIndex) => itemIndex !== index);

      if (currentItem) {
        historyRef.current = [...historyRef.current, currentItem];
      }
      if (repeatModeRef.current === 'all' && currentItem) {
        rest.push(currentItem);
      }
      updateQueue(rest);
      startTrack(next);
      return;
    }

    // No upcoming items: wrap around the played part of the list.
    // historyRef is chronological, so index 0 is the first track in the cycle.
    const played = historyRef.current;
    if (played.length > 0) {
      const index = shuffleRef.current && played.length > 1
        ? Math.floor(Math.random() * played.length)
        : 0;
      const next = played[index];
      const remaining = played.filter((_, itemIndex) => itemIndex !== index);

      // Move the track we are leaving to the end of the cycle.
      historyRef.current = currentItem
        ? [...remaining, currentItem]
        : remaining;
      startTrack(next);
      return;
    }

    // A one-track list is also circular: Next starts that same track again.
    if (currentItem) {
      startTrack(currentItem);
      return;
    }

    setIsPlaying(false);
    setCurrentTime(0);
    const audio = audioRef.current;
    if (audio) audio.pause();
  }, [startTrack, updateQueue]);

  const previousTrack = useCallback(() => {
    const currentItem = currentRef.current;
    const audio = audioRef.current;
    const youtube = ytPlayerRef.current;
    const isYouTube = currentItem?.kind === 'youtube';

    const position = isYouTube
      ? (youtube?.getCurrentTime() ?? 0)
      : (audio?.currentTime ?? 0);

    const restart = () => {
      if (isYouTube) youtube?.seekTo(0, true);
      else if (audio) audio.currentTime = 0;
      setCurrentTime(0);
    };

    if (position > 3) {
      restart();
      return;
    }

    const previous = historyRef.current[historyRef.current.length - 1];
    if (!previous) {
      restart();
      return;
    }

    historyRef.current = historyRef.current.slice(0, -1);
    if (currentItem) updateQueue([currentItem, ...queueRef.current]);
    startTrack(previous);
  }, [startTrack, updateQueue]);

  const toggle = useCallback(() => {
    const currentItem = currentRef.current;
    if (!currentItem) {
      setError('Сначала найди трек в поиске или добавь аудиофайл на главной.');
      return;
    }

    if (currentItem.kind === 'youtube') {
      const player = ytPlayerRef.current;
      if (!player) {
        setError('Плеер YouTube ещё загружается. Попробуй через секунду.');
        return;
      }
      const state = player.getPlayerState();
      if (state === YT_PLAYING || state === YT_BUFFERING) player.pauseVideo();
      else player.playVideo();
      return;
    }

    const audio = audioRef.current;
    if (!audio) return;

    if (audio.paused) {
      const playRequest = audio.play();
      if (playRequest) {
        playRequest
          .then(() => {
            setIsPlaying(true);
            setError(null);
          })
          .catch(() => {
            setIsPlaying(false);
            setError('Не удалось продолжить воспроизведение. Нажми Play ещё раз.');
          });
      }
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, []);

  const seek = useCallback((time: number) => {
    if (!Number.isFinite(time)) return;

    if (currentRef.current?.kind === 'youtube') {
      const player = ytPlayerRef.current;
      if (!player) return;
      const safeTime = Math.max(0, time);
      player.seekTo(safeTime, true);
      setCurrentTime(safeTime);
      return;
    }

    const audio = audioRef.current;
    if (!audio) return;
    const safeTime = Math.max(0, Math.min(time, Number.isFinite(audio.duration) ? audio.duration : time));
    audio.currentTime = safeTime;
    setCurrentTime(safeTime);
  }, []);

  const setVolume = useCallback((nextVolume: number) => {
    const safeVolume = Math.max(0, Math.min(1, nextVolume));
    volumeRef.current = safeVolume;
    setVolumeState(safeVolume);

    const youtube = ytPlayerRef.current;
    youtube?.setVolume(Math.round(safeVolume * 100));

    const audio = audioRef.current;
    if (audio) audio.volume = safeVolume;

    if (safeVolume > 0 && mutedRef.current) {
      mutedRef.current = false;
      setIsMuted(false);
      if (audio) audio.muted = false;
      youtube?.unMute();
    }
  }, []);

  const toggleMute = useCallback(() => {
    const nextMuted = !mutedRef.current;
    mutedRef.current = nextMuted;
    setIsMuted(nextMuted);
    if (audioRef.current) audioRef.current.muted = nextMuted;
    const youtube = ytPlayerRef.current;
    if (youtube) {
      if (nextMuted) youtube.mute(); else youtube.unMute();
    }
  }, []);

  const toggleShuffle = useCallback(() => {
    const nextValue = !shuffleRef.current;
    shuffleRef.current = nextValue;
    setShuffle(nextValue);
  }, []);

  const cycleRepeatMode = useCallback(() => {
    const nextMode: RepeatMode = repeatModeRef.current === 'off'
      ? 'all'
      : repeatModeRef.current === 'all'
        ? 'one'
        : 'off';
    repeatModeRef.current = nextMode;
    setRepeatMode(nextMode);
  }, []);

  const enqueue = useCallback((track: Track) => {
    const alreadyCurrent = currentRef.current?.id === track.id;
    const alreadyQueued = queueRef.current.some((item) => item.id === track.id);
    if (alreadyCurrent || alreadyQueued) return;

    if (!currentRef.current) {
      startTrack(track);
      return;
    }

    updateQueue([...queueRef.current, track]);
  }, [startTrack, updateQueue]);

  const removeFromQueue = useCallback((trackId: string) => {
    updateQueue(queueRef.current.filter((track) => track.id !== trackId));
  }, [updateQueue]);

  const clearQueue = useCallback(() => updateQueue([]), [updateQueue]);

  const importLocalFiles = useCallback((files: FileList | File[]) => {
    const acceptedExtensions = /\.(mp3|wav|ogg|oga|m4a|aac|flac|opus|webm)$/i;
    const selected = Array.from(files).filter((file) =>
      file.type.startsWith('audio/') || acceptedExtensions.test(file.name),
    );
    if (selected.length === 0) {
      setError('Не нашёл аудиофайлов. Попробуй MP3, WAV, OGG или M4A.');
      return 0;
    }

    const tracks = selected.map((file) => {
      const track = makeLocalTrack(file);
      localUrlsRef.current.push(track.src);
      return track;
    });

    setError(null);
    const [first, ...rest] = tracks;
    if (!currentRef.current && first) {
      updateQueue([...queueRef.current, ...rest]);
      startTrack(first);
    } else {
      updateQueue([...queueRef.current, ...tracks]);
    }
    return tracks.length;
  }, [startTrack, updateQueue]);

  const handleEnded = useCallback(() => {
    if (repeatModeRef.current === 'one' && currentRef.current) {
      if (currentRef.current.kind === 'youtube') {
        const player = ytPlayerRef.current;
        if (player) {
          player.seekTo(0, true);
          player.playVideo();
        }
        return;
      }
      const audio = audioRef.current;
      if (audio) {
        audio.currentTime = 0;
        audio.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
      }
      return;
    }

    // Natural playback advances through upcoming tracks. At the end of the
    // queue it stops unless Repeat All is enabled. The Next button itself
    // still wraps around independently of Repeat.
    if (queueRef.current.length > 0 || repeatModeRef.current === 'all') {
      nextTrack();
      return;
    }

    setIsPlaying(false);
    setCurrentTime(0);
  }, [nextTrack]);

  // Event handlers registered once inside the YouTube player read the latest
  // callbacks through refs, so they never act on stale state.
  useEffect(() => {
    ytStateRef.current = (code: number) => {
      if (currentRef.current?.kind !== 'youtube') return;

      if (code === YT_PLAYING) {
        setIsPlaying(true);
        setError(null);
        const total = ytPlayerRef.current?.getDuration() ?? 0;
        if (total > 0) setDuration(total);
      } else if (code === YT_PAUSED) {
        setIsPlaying(false);
      } else if (code === YT_ENDED) {
        handleEnded();
      }
    };

    ytErrorRef.current = (code: number) => {
      if (currentRef.current?.kind !== 'youtube') return;

      const failedId = currentRef.current.id;
      const hasNext = queueRef.current.length > 0;
      setIsPlaying(false);
      setError(`${YT_ERRORS[code] ?? 'Ошибка плеера YouTube.'}${hasNext ? ' Переключаю на следующий трек.' : ''}`);

      if (hasNext) {
        window.setTimeout(() => {
          if (currentRef.current?.id === failedId) nextTrack();
        }, 1500);
      }
    };
  }, [handleEnded, nextTrack]);

  // Preload the YouTube player so that the first Play click is not delayed.
  useEffect(() => {
    void getYouTubePlayer().catch(() => { /* reported when a video is started */ });
  }, [getYouTubePlayer]);

  // The IFrame API has no progress event, so poll while a video is current.
  useEffect(() => {
    if (current?.kind !== 'youtube') return;

    const timer = window.setInterval(() => {
      const player = ytPlayerRef.current;
      if (!player) return;
      try {
        const time = player.getCurrentTime();
        if (Number.isFinite(time)) setCurrentTime(time);
        const total = player.getDuration();
        if (total > 0) setDuration((previous) => (Math.abs(previous - total) > 0.5 ? total : previous));
      } catch { /* player is reloading */ }
    }, 500);

    return () => window.clearInterval(timer);
  }, [current?.kind, current?.id]);

  const clearError = useCallback(() => setError(null), []);

  const value = useMemo<PlayerContextValue>(() => ({
    current,
    queue,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    shuffle,
    repeatMode,
    error,
    setTrack: playTrack,
    playTrack,
    toggle,
    nextTrack,
    previousTrack,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeatMode,
    enqueue,
    removeFromQueue,
    clearQueue,
    importLocalFiles,
    clearError,
  }), [
    current, queue, isPlaying, currentTime, duration, volume, isMuted,
    shuffle, repeatMode, error, playTrack, toggle, nextTrack, previousTrack,
    seek, setVolume, toggleMute, toggleShuffle, cycleRepeatMode, enqueue,
    removeFromQueue, clearQueue, importLocalFiles, clearError,
  ]);

  // Keep the object URLs alive while the player is mounted. They are local to
  // this browser tab and are intentionally not uploaded to the server.
  useEffect(() => {
    return () => {
      localUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      localUrlsRef.current = [];
    };
  }, []);

  const isYouTubeCurrent = current?.kind === 'youtube';

  return (
    <PlayerContext.Provider value={value}>
      {children}
      <audio
        ref={audioRef}
        preload="metadata"
        onTimeUpdate={(event) => {
          if (currentRef.current?.kind === 'youtube') return;
          setCurrentTime(event.currentTarget.currentTime || 0);
        }}
        onLoadedMetadata={(event) => {
          if (currentRef.current?.kind === 'youtube') return;
          const nextDuration = event.currentTarget.duration;
          setDuration(Number.isFinite(nextDuration) ? nextDuration : 0);
        }}
        onEnded={() => {
          if (currentRef.current?.kind === 'youtube') return;
          handleEnded();
        }}
        onError={() => {
          if (currentRef.current?.kind === 'youtube') return;
          setIsPlaying(false);
          setError('Не удалось прочитать этот аудиофайл. Попробуй MP3, WAV или другой поддерживаемый браузером формат.');
        }}
        className="hidden"
      />
      {/*
        YouTube requires the video to stay visible while it plays (minimum
        200x200). The panel is shown only for YouTube tracks and sits above
        the player bar. It is not unmounted, so playback survives navigation.
      */}
      <div
        aria-label="Видео YouTube"
        className={`fixed bottom-[176px] left-2 z-40 h-[200px] w-[min(320px,calc(100vw-1rem))] overflow-hidden rounded-xl border border-white/10 bg-black shadow-2xl md:bottom-[92px] md:left-4 ${isYouTubeCurrent ? '' : 'pointer-events-none invisible'}`}
      >
        <div ref={ytHostRef} className="h-full w-full" />
      </div>
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const value = useContext(PlayerContext);
  if (!value) throw new Error('usePlayer must be used inside PlayerProvider');
  return value;
}
