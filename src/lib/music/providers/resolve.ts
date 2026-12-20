import { getOpenverseTrack } from './openverse';
import { getYouTubeTrack, isYouTubeVideoId } from './youtube';
import type { CatalogTrack } from './types';

const COMMERCIAL_REUSE_LICENSES = new Set(['cc0', 'pdm', 'by', 'by-sa', 'by-nd']);

export type ResolvedTrack =
  | { ok: true; track: CatalogTrack }
  | { ok: false; status: number; error: string };

/**
 * Resolves track metadata on the server from the provider itself.
 * Never trust client-supplied titles, URLs, licenses or durations.
 */
export async function resolveCatalogTrack(
  providerId: unknown,
  providerTrackId: unknown,
): Promise<ResolvedTrack> {
  if (providerId === 'youtube') {
    if (!isYouTubeVideoId(providerTrackId)) {
      return { ok: false, status: 400, error: 'Некорректный идентификатор видео YouTube.' };
    }
    const track = await getYouTubeTrack(providerTrackId);
    if (!track) {
      return { ok: false, status: 404, error: 'Это видео удалено, скрыто или автор запретил его встраивание.' };
    }
    return { ok: true, track };
  }

  if (providerId === 'openverse') {
    if (typeof providerTrackId !== 'string' || !/^[0-9a-f-]{36}$/i.test(providerTrackId)) {
      return { ok: false, status: 400, error: 'Некорректный идентификатор композиции Openverse.' };
    }
    const track = await getOpenverseTrack(providerTrackId);
    if (!track) {
      return { ok: false, status: 404, error: 'Композиция больше не найдена в каталоге.' };
    }
    if (!track.license || !COMMERCIAL_REUSE_LICENSES.has(track.license.toLowerCase())) {
      return { ok: false, status: 422, error: 'Лицензия этой композиции не подходит для текущей версии каталога.' };
    }
    return { ok: true, track };
  }

  return { ok: false, status: 400, error: 'Этот музыкальный источник пока не поддерживает сохранение.' };
}
