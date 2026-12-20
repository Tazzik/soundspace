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

export type ExternalEmbedTrack = {
  id: string;
  title: string;
  artist: string;
  embedUrl: string;
  landingUrl?: string | null;
  sourceLabel?: string;
};

export type Track = {
  id: string;
  title: string;
  artist: string;
  src: string;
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
  externalEmbed: ExternalEmbedTrack | null;
  playExternalEmbed: (track: ExternalEmbedTrack) => void;
  closeExternalEmbed: () => void;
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
    cover: 'linear-gradient(135deg, #7c3aed 0%, #0ea5e9 100%)',
    sourceLabel: 'Только на этом устройстве',
  };
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement>(null);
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
  const [externalEmbed, setExternalEmbed] = useState<ExternalEmbedTrack | null>(null);

  const updateCurrent = useCallback((track: Track | null) => {
    currentRef.current = track;
    setCurrent(track);
  }, []);

  const updateQueue = useCallback((tracks: Track[]) => {
    queueRef.current = tracks;
    setQueue(tracks);
  }, []);

  const startTrack = useCallback((track: Track) => {
    setExternalEmbed(null);
    if (!track.src) {
      setError('У этой композиции пока нет доступного аудиоисточника.');
      setIsPlaying(false);
      return;
    }

    updateCurrent(track);
    setCurrentTime(0);
    setDuration(track.duration ?? 0);
    setError(null);

    const audio = audioRef.current;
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
  }, [updateCurrent]);

  const playExternalEmbed = useCallback((track: ExternalEmbedTrack) => {
    let parsed: URL;
    try {
      parsed = new URL(track.embedUrl);
    } catch {
      setError('Некорректная ссылка встроенного плеера.');
      return;
    }

    const isAllowedYandexEmbed =
      parsed.protocol === 'https:' &&
      ['music.yandex.ru', 'music.yandex.com'].includes(parsed.hostname.toLowerCase()) &&
      parsed.pathname === '/iframe/' &&
      /^#track\/\d+\/\d+\/?$/.test(parsed.hash);

    if (!isAllowedYandexEmbed) {
      setError('Поддерживаются только официальные ссылки на встроенный плеер Яндекс Музыки.');
      return;
    }

    audioRef.current?.pause();
    setIsPlaying(false);
    setError(null);
    setExternalEmbed({ ...track, embedUrl: parsed.toString() });
  }, []);

  const closeExternalEmbed = useCallback(() => {
    // Unmounting the official iframe stops its playback.
    setExternalEmbed(null);
  }, []);

  const playTrack = useCallback((track: Track) => {
    setExternalEmbed(null);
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
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    const previous = historyRef.current[historyRef.current.length - 1];
    if (!previous) {
      if (audio) audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    historyRef.current = historyRef.current.slice(0, -1);
    const currentItem = currentRef.current;
    if (currentItem) updateQueue([currentItem, ...queueRef.current]);
    startTrack(previous);
  }, [startTrack, updateQueue]);

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentRef.current) {
      setError('Сначала добавь аудиофайл на главной странице.');
      return;
    }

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
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(time)) return;
    const safeTime = Math.max(0, Math.min(time, Number.isFinite(audio.duration) ? audio.duration : time));
    audio.currentTime = safeTime;
    setCurrentTime(safeTime);
  }, []);

  const setVolume = useCallback((nextVolume: number) => {
    const safeVolume = Math.max(0, Math.min(1, nextVolume));
    volumeRef.current = safeVolume;
    setVolumeState(safeVolume);
    const audio = audioRef.current;
    if (audio) {
      audio.volume = safeVolume;
      if (safeVolume > 0 && mutedRef.current) {
        mutedRef.current = false;
        setIsMuted(false);
        audio.muted = false;
      }
    }
  }, []);

  const toggleMute = useCallback(() => {
    const nextMuted = !mutedRef.current;
    mutedRef.current = nextMuted;
    setIsMuted(nextMuted);
    if (audioRef.current) audioRef.current.muted = nextMuted;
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

    setExternalEmbed(null);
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
    externalEmbed,
    playExternalEmbed,
    closeExternalEmbed,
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
    shuffle, repeatMode, error, externalEmbed, playExternalEmbed, closeExternalEmbed, playTrack, toggle, nextTrack, previousTrack,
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

  return (
    <PlayerContext.Provider value={value}>
      {children}
      <audio
        ref={audioRef}
        preload="metadata"
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime || 0)}
        onLoadedMetadata={(event) => {
          const nextDuration = event.currentTarget.duration;
          setDuration(Number.isFinite(nextDuration) ? nextDuration : 0);
        }}
        onEnded={handleEnded}
        onError={() => {
          setIsPlaying(false);
          setError('Не удалось прочитать этот аудиофайл. Попробуй MP3, WAV или другой поддерживаемый браузером формат.');
        }}
        className="hidden"
      />
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const value = useContext(PlayerContext);
  if (!value) throw new Error('usePlayer must be used inside PlayerProvider');
  return value;
}
