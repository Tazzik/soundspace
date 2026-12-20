import type { Track } from '@/components/player-provider';

/** The subset of columns shared by `user_library` and `playlist_items`. */
export type StoredTrackRow = {
  provider_id: string;
  provider_track_id: string;
  title: string;
  artist: string;
  duration_ms: number | null;
  artwork_url: string | null;
  playback_kind: string;
  playback_url: string | null;
  source_name: string;
};

/** Converts a stored row (or a search result mapped to it) into a player track. */
export function rowToPlayerTrack(row: StoredTrackRow): Track | null {
  const base = {
    id: `${row.provider_id}:${row.provider_track_id}`,
    title: row.title,
    artist: row.artist,
    cover: row.artwork_url ?? undefined,
    duration: row.duration_ms ? row.duration_ms / 1000 : undefined,
  };

  if (row.provider_id === 'youtube' && row.playback_kind === 'external-sdk') {
    return { ...base, src: '', kind: 'youtube', videoId: row.provider_track_id, sourceLabel: 'YouTube' };
  }

  if (row.playback_kind === 'html-audio' && row.playback_url) {
    return { ...base, src: row.playback_url, kind: 'audio', sourceLabel: `${row.provider_id} · ${row.source_name}` };
  }

  return null;
}
