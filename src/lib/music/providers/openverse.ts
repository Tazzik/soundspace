import {
  ProviderUnavailableError,
  type CatalogTrack,
  type MusicCatalogProvider,
  type ProviderSearchResult,
} from './types';

type OpenverseAudio = {
  id?: string;
  title?: string | null;
  creator?: string | null;
  url?: string | null;
  thumbnail?: string | null;
  duration?: number | null;
  foreign_landing_url?: string | null;
  creator_url?: string | null;
  license?: string | null;
  license_version?: string | null;
  license_url?: string | null;
  attribution?: string | null;
  provider?: string | null;
  source?: string | null;
  filetype?: string | null;
  audio_set?: { title?: string | null } | null;
};

type OpenverseResponse = {
  result_count?: number;
  page?: number;
  page_count?: number;
  results?: OpenverseAudio[];
};

function safeHttpsUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function cleanText(value: string | null | undefined): string | null {
  return typeof value === 'string' && value.trim()
    ? value.trim().slice(0, 1000)
    : null;
}

// CC0, PDM, CC BY, CC BY-SA and CC BY-ND allow commercial reuse under
// their respective conditions. The original source and attribution are
// still shown to users; this check is not a legal verification of a work.
const COMMERCIAL_REUSE_LICENSES = new Set(['cc0', 'pdm', 'by', 'by-sa', 'by-nd']);

function mapOpenverseItem(item: OpenverseAudio): CatalogTrack | null {
  if (!item.id) return null;

  const license = cleanText(item.license)?.toLowerCase() ?? null;
  const licenseUrl = safeHttpsUrl(item.license_url);
  const landingUrl = safeHttpsUrl(item.foreign_landing_url);
  const rawAudioUrl = safeHttpsUrl(item.url);
  const sourceName = cleanText(item.source || item.provider) ?? 'Openverse';

  // Keep the result visible even when it cannot be played. Search metadata
  // and permission to play are separate capabilities in the hybrid model.
  const licenseAllowsCommercialReuse = Boolean(license && COMMERCIAL_REUSE_LICENSES.has(license));
  const playbackAvailable = Boolean(
    rawAudioUrl && landingUrl && licenseUrl && licenseAllowsCommercialReuse,
  );

  let playbackReason: string | null = null;
  if (!rawAudioUrl) playbackReason = 'Источник не предоставил прямой аудиофайл.';
  else if (!landingUrl || !licenseUrl) playbackReason = 'Не хватает ссылок для проверки источника и лицензии.';
  else if (!licenseAllowsCommercialReuse) playbackReason = 'Лицензия не входит в список разрешённых для коммерческого использования.';

  return {
    id: `openverse:${item.id}`,
    providerId: 'openverse',
    providerTrackId: item.id,
    title: cleanText(item.title) ?? 'Без названия',
    artist: cleanText(item.creator) ?? 'Неизвестный автор',
    album: cleanText(item.audio_set?.title),
    durationMs: typeof item.duration === 'number' && item.duration > 0 ? item.duration : null,
    artworkUrl: safeHttpsUrl(item.thumbnail),
    playback: playbackAvailable && rawAudioUrl
      ? { kind: 'html-audio', url: rawAudioUrl }
      : { kind: 'none', reason: playbackReason ?? 'Воспроизведение недоступно.' },
    landingUrl,
    creatorUrl: safeHttpsUrl(item.creator_url),
    license,
    licenseVersion: cleanText(item.license_version),
    licenseUrl,
    attribution: cleanText(item.attribution),
    sourceName,
    filetype: cleanText(item.filetype),
  };
}


/** Resolve a catalog record again on the server before persisting it.
 * This prevents the browser from submitting an arbitrary audio URL or forged
 * attribution metadata to a playlist.
 */
export async function getOpenverseTrack(trackId: string): Promise<CatalogTrack | null> {
  if (!/^[0-9a-f-]{36}$/i.test(trackId)) return null;

  const url = new URL(`https://api.openverse.org/v1/audio/${encodeURIComponent(trackId)}/`);
  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'SoundSpace-private-beta/0.5 (playlist catalog validation)',
      },
      signal: AbortSignal.timeout(12000),
      cache: 'no-store',
    });
  } catch (error) {
    const message = error instanceof Error && error.name === 'TimeoutError'
      ? 'Openverse не ответил за 12 секунд.'
      : 'Не удалось соединиться с Openverse.';
    throw new ProviderUnavailableError(message, 503, 'openverse');
  }

  if (response.status === 404) return null;
  if (!response.ok) {
    const message = response.status === 429
      ? 'Openverse временно ограничил частоту запросов. Попробуйте позже.'
      : response.status >= 500
        ? `Openverse временно недоступен (HTTP ${response.status}).`
        : `Openverse отклонил запрос (HTTP ${response.status}).`;
    throw new ProviderUnavailableError(message, response.status, 'openverse');
  }

  const item = (await response.json()) as OpenverseAudio;
  return mapOpenverseItem(item);
}

export async function searchOpenverse(
  query: string,
  page = 1,
): Promise<ProviderSearchResult> {
  const url = new URL('https://api.openverse.org/v1/audio/');
  url.searchParams.set('q', query);
  url.searchParams.set('category', 'music');
  url.searchParams.set('license_type', 'commercial');
  url.searchParams.set('filter_dead', 'true');
  url.searchParams.set('mature', 'false');
  url.searchParams.set('page_size', '20');
  url.searchParams.set('page', String(Math.min(Math.max(page, 1), 5)));

  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'SoundSpace-private-beta/0.4 (hybrid music providers)',
      },
      signal: AbortSignal.timeout(12000),
      cache: 'no-store',
    });
  } catch (error) {
    const message = error instanceof Error && error.name === 'TimeoutError'
      ? 'Openverse не ответил за 12 секунд.'
      : 'Не удалось соединиться с Openverse.';
    throw new ProviderUnavailableError(message, 503, 'openverse');
  }

  if (!response.ok) {
    const message = response.status === 429
      ? 'Openverse временно ограничил частоту запросов. Попробуйте позже.'
      : response.status >= 500
        ? `Openverse временно недоступен (HTTP ${response.status}).`
        : `Openverse отклонил запрос (HTTP ${response.status}).`;
    throw new ProviderUnavailableError(message, response.status, 'openverse');
  }

  const data = (await response.json()) as OpenverseResponse;
  const results = (data.results ?? [])
    .map(mapOpenverseItem)
    .filter((item): item is CatalogTrack => item !== null);

  return {
    providerId: 'openverse',
    results,
    resultCount: data.result_count ?? results.length,
    page: data.page ?? page,
    pageCount: data.page_count ?? 1,
  };
}

/** Openverse adapter implementing the shared catalog-provider contract. */
export const openverseProvider: MusicCatalogProvider = {
  id: 'openverse',
  search: searchOpenverse,
};
