import { ProviderUnavailableError, type CatalogTrack } from './types';

const API_BASE = 'https://www.googleapis.com/youtube/v3';
const SEARCH_TTL_MS = 10 * 60 * 1000;
const TRACK_TTL_MS = 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;

type YouTubeVideo = {
  id?: string;
  snippet?: {
    title?: string;
    channelTitle?: string;
    channelId?: string;
    thumbnails?: Record<string, { url?: string } | undefined>;
  };
  contentDetails?: { duration?: string };
  status?: { embeddable?: boolean; privacyStatus?: string };
};

type CacheEntry<T> = { expiresAt: number; value: T };

// The cache lives in server memory. It saves daily API quota: one search
// costs ~101 units out of the default 10,000, so repeated queries should not
// hit YouTube again.
const searchCache = new Map<string, CacheEntry<CatalogTrack[]>>();
const trackCache = new Map<string, CacheEntry<CatalogTrack | null>>();

function readCache<T>(cache: Map<string, CacheEntry<T>>, key: string): T | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt < Date.now()) {
    cache.delete(key);
    return undefined;
  }
  return entry.value;
}

function writeCache<T>(cache: Map<string, CacheEntry<T>>, key: string, value: T, ttlMs: number) {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

function getApiKey(): string {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) {
    throw new ProviderUnavailableError(
      'YouTube пока не настроен: добавь YOUTUBE_API_KEY в .env.local и перезапусти сервер.',
      503,
      'youtube',
    );
  }
  return key;
}

type YouTubeErrorBody = { error?: { message?: string; errors?: { reason?: string }[] } };

async function youtubeFetch<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = new URL(`${API_BASE}/${path}`);
  Object.entries(params).forEach(([name, value]) => url.searchParams.set(name, value));
  url.searchParams.set('key', getApiKey());

  let response: Response;
  try {
    response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(10_000) });
  } catch {
    throw new ProviderUnavailableError('YouTube не ответил. Попробуй ещё раз через минуту.', 504, 'youtube');
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as YouTubeErrorBody | null;
    const reason = body?.error?.errors?.[0]?.reason;

    if (reason === 'quotaExceeded' || reason === 'dailyLimitExceeded' || reason === 'rateLimitExceeded') {
      throw new ProviderUnavailableError('Дневная квота YouTube API исчерпана. Поиск заработает снова завтра.', 429, 'youtube');
    }
    if (reason === 'keyInvalid' || reason === 'ipRefererBlocked' || reason === 'accessNotConfigured') {
      throw new ProviderUnavailableError(
        'YouTube API отклонил ключ. Проверь, что включён YouTube Data API v3 и у ключа нет ограничений по сайтам (HTTP referrer).',
        503,
        'youtube',
      );
    }

    // Log only the message: the request URL contains the API key.
    console.error('YouTube API error:', response.status, reason, body?.error?.message);
    throw new ProviderUnavailableError('YouTube API вернул ошибку. Попробуй позже.', 502, 'youtube');
  }

  return (await response.json()) as T;
}

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)));
}

function parseIsoDuration(value: string | undefined): number | null {
  const match = value?.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return null;
  const [, days = '0', hours = '0', minutes = '0', seconds = '0'] = match;
  const total = ((Number(days) * 24 + Number(hours)) * 60 + Number(minutes)) * 60 + Number(seconds);
  return total > 0 ? total * 1000 : null;
}

function safeHttpsUrl(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function isYouTubeVideoId(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{11}$/.test(value);
}

function mapVideo(video: YouTubeVideo): CatalogTrack | null {
  const id = video.id;
  if (!isYouTubeVideoId(id)) return null;
  if (video.status?.embeddable === false) return null;
  if (video.status?.privacyStatus && video.status.privacyStatus !== 'public') return null;

  const snippet = video.snippet;
  if (!snippet?.title) return null;

  const thumbnail = snippet.thumbnails?.medium?.url
    ?? snippet.thumbnails?.high?.url
    ?? snippet.thumbnails?.default?.url;
  const channel = decodeEntities(snippet.channelTitle ?? '').replace(/\s*-\s*Topic$/i, '').trim();

  return {
    id: `youtube:${id}`,
    providerId: 'youtube',
    providerTrackId: id,
    title: decodeEntities(snippet.title).slice(0, 300),
    artist: channel || 'Неизвестный канал',
    album: null,
    durationMs: parseIsoDuration(video.contentDetails?.duration),
    artworkUrl: safeHttpsUrl(thumbnail),
    playback: { kind: 'external-sdk', providerTrackId: id },
    landingUrl: `https://www.youtube.com/watch?v=${id}`,
    creatorUrl: snippet.channelId ? `https://www.youtube.com/channel/${snippet.channelId}` : null,
    license: null,
    licenseVersion: null,
    licenseUrl: null,
    attribution: null,
    sourceName: 'YouTube',
    filetype: null,
  };
}

export async function searchYouTube(
  query: string,
  options: { musicOnly?: boolean } = {},
): Promise<CatalogTrack[]> {
  const cacheKey = `${options.musicOnly ? 'music' : 'all'}:${query.toLowerCase()}`;
  const cached = readCache(searchCache, cacheKey);
  if (cached) return cached;

  const search = await youtubeFetch<{ items?: { id?: { videoId?: string } }[] }>('search', {
    part: 'snippet',
    type: 'video',
    q: query,
    maxResults: '12',
    videoEmbeddable: 'true',
    safeSearch: 'none',
    // Category 10 is "Music". It removes most reaction and interview videos.
    ...(options.musicOnly ? { videoCategoryId: '10' } : {}),
  });

  const ids = (search.items ?? [])
    .map((item) => item.id?.videoId)
    .filter(isYouTubeVideoId);

  if (ids.length === 0) {
    writeCache(searchCache, cacheKey, [], SEARCH_TTL_MS);
    return [];
  }

  // search.list has no duration or embeddable flag, so one extra call (1 unit)
  // fetches them for all results at once.
  const details = await youtubeFetch<{ items?: YouTubeVideo[] }>('videos', {
    part: 'snippet,contentDetails,status',
    id: ids.join(','),
  });
  const byId = new Map((details.items ?? []).map((video) => [video.id, video]));

  const tracks = ids
    .map((id) => byId.get(id))
    .map((video) => (video ? mapVideo(video) : null))
    .filter((track): track is CatalogTrack => track !== null);

  writeCache(searchCache, cacheKey, tracks, SEARCH_TTL_MS);
  return tracks;
}

export async function getYouTubeTrack(videoId: string): Promise<CatalogTrack | null> {
  if (!isYouTubeVideoId(videoId)) return null;

  const cached = readCache(trackCache, videoId);
  if (cached !== undefined) return cached;

  const details = await youtubeFetch<{ items?: YouTubeVideo[] }>('videos', {
    part: 'snippet,contentDetails,status',
    id: videoId,
  });
  const track = details.items?.[0] ? mapVideo(details.items[0]) : null;
  writeCache(trackCache, videoId, track, TRACK_TTL_MS);
  return track;
}
