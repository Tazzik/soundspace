export type ImportedProviderTrack = {
  providerId: 'yandex-music' | 'vk-music';
  providerTrackId: string;
  title: string;
  artist: string;
  album: string | null;
  landingUrl: string;
  embedUrl: string | null;
  playbackKind: 'external-embed' | 'none';
  playbackReason: string | null;
  sourceName: string;
};

type ImportInput = {
  url?: unknown;
  title?: unknown;
  artist?: unknown;
  album?: unknown;
};

function cleanText(value: unknown, maxLength: number): string | null {
  return typeof value === 'string' && value.trim()
    ? value.trim().slice(0, maxLength)
    : null;
}

function extractUrl(value: string): string {
  const iframeSource = value.match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1];
  return (iframeSource ?? value).trim().replace(/&amp;/g, '&');
}

function parseYandexUrl(url: URL, title: string, artist: string, album: string | null): ImportedProviderTrack | null {
  if (!['music.yandex.ru', 'music.yandex.com'].includes(url.hostname.toLowerCase())) return null;

  let trackId: string | null = null;
  let albumId: string | null = null;

  const iframeMatch = url.hash.match(/(?:^#|#)track\/(\d+)\/(\d+)/i);
  if (iframeMatch) {
    trackId = iframeMatch[1];
    albumId = iframeMatch[2];
  } else {
    // Page link: /album/{albumId}/track/{trackId}
    // Official embed: /iframe/album/{albumId}/track/{trackId}
    const pageMatch = url.pathname.match(/^\/(?:iframe\/)?album\/(\d+)\/track\/(\d+)\/?$/i);
    if (pageMatch) {
      albumId = pageMatch[1];
      trackId = pageMatch[2];
    }
  }

  if (!trackId || !albumId) return null;

  return {
    providerId: 'yandex-music',
    providerTrackId: `${albumId}:${trackId}`,
    title,
    artist,
    album,
    landingUrl: `https://music.yandex.ru/album/${albumId}/track/${trackId}`,
    embedUrl: `https://music.yandex.ru/iframe/album/${albumId}/track/${trackId}`,
    playbackKind: 'external-embed',
    playbackReason: null,
    sourceName: 'Яндекс Музыка',
  };
}

function parseVkUrl(url: URL, title: string, artist: string, album: string | null): ImportedProviderTrack | null {
  if (!['vk.com', 'vk.ru', 'm.vk.com'].includes(url.hostname.toLowerCase())) return null;

  const pathMatch = url.pathname.match(/^\/audio(-?\d+_\d+)\/?$/i);
  const queryMatch = (url.searchParams.get('z') ?? '').match(/audio(-?\d+_\d+)/i);
  const audioId = pathMatch?.[1] ?? queryMatch?.[1];
  if (!audioId) return null;

  const landingUrl = `https://vk.com/audio${audioId}`;
  return {
    providerId: 'vk-music',
    providerTrackId: audioId,
    title,
    artist,
    album,
    landingUrl,
    embedUrl: null,
    playbackKind: 'none',
    playbackReason: 'Для этой записи SoundSpace пока открывает официальный источник VK Музыки.',
    sourceName: 'VK Музыка',
  };
}

/**
 * Accepts an official Yandex Music track/share URL or its official iframe HTML,
 * and a VK Music audio share URL. It never extracts or constructs raw audio URLs.
 */
export function parseImportedProviderTrack(input: ImportInput): ImportedProviderTrack {
  const rawUrl = cleanText(input.url, 4000);
  const title = cleanText(input.title, 160);
  const artist = cleanText(input.artist, 160);
  const album = cleanText(input.album, 160);

  if (!rawUrl) throw new Error('Вставь ссылку на композицию или HTML-код официального плеера.');
  if (!title) throw new Error('Укажи название композиции.');
  if (!artist) throw new Error('Укажи исполнителя.');

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(extractUrl(rawUrl));
  } catch {
    throw new Error('Не удалось распознать ссылку. Для Яндекс Музыки скопируй ссылку трека или HTML-код через «Поделиться».');
  }

  if (parsedUrl.protocol !== 'https:') {
    throw new Error('Поддерживаются только защищённые HTTPS-ссылки.');
  }

  const yandex = parseYandexUrl(parsedUrl, title, artist, album);
  if (yandex) return yandex;

  const vk = parseVkUrl(parsedUrl, title, artist, album);
  if (vk) return vk;

  throw new Error('Поддерживаются ссылки на отдельный трек Яндекс Музыки или аудиозапись VK. Ссылки на плейлисты и произвольные сайты пока не поддерживаются.');
}
