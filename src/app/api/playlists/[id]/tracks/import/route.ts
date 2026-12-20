import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { parseImportedProviderTrack } from '@/lib/music/providers/user-link-import';

export const dynamic = 'force-dynamic';
type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { id: playlistId } = await context.params;
    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Войди в SoundSpace, чтобы добавлять композиции.' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    let track;
    try {
      track = parseImportedProviderTrack(body ?? {});
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : 'Некорректная ссылка.' }, { status: 400 });
    }

    const { data: playlist, error: playlistError } = await supabase
      .from('playlists')
      .select('id')
      .eq('id', playlistId)
      .maybeSingle();

    if (playlistError || !playlist) {
      return NextResponse.json({ error: 'Плейлист не найден или у тебя нет доступа.' }, { status: 404 });
    }

    const { data: lastItem, error: positionError } = await supabase
      .from('playlist_items')
      .select('position')
      .eq('playlist_id', playlistId)
      .order('position', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (positionError) {
      return NextResponse.json({ error: 'Не удалось определить позицию композиции.' }, { status: 500 });
    }

    const { data, error } = await supabase
      .from('playlist_items')
      .insert({
        playlist_id: playlistId,
        provider_id: track.providerId,
        provider_track_id: track.providerTrackId,
        title: track.title,
        artist: track.artist,
        album: track.album,
        duration_ms: null,
        artwork_url: null,
        playback_kind: track.playbackKind,
        playback_url: null,
        embed_url: track.embedUrl,
        playback_reason: track.playbackReason,
        landing_url: track.landingUrl,
        creator_url: null,
        license: null,
        license_version: null,
        license_url: null,
        attribution: null,
        source_name: track.sourceName,
        filetype: null,
        position: (lastItem?.position ?? 0) + 1000,
        added_by: user.id,
      })
      .select('id, title, artist, provider_id, playback_kind')
      .single();

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json({ error: 'Эта композиция уже есть в плейлисте.' }, { status: 409 });
      }
      console.error('External provider playlist import failed:', error);
      return NextResponse.json({ error: 'Не удалось добавить композицию. Проверь, что миграция provider links выполнена.' }, { status: 500 });
    }

    return NextResponse.json({ item: data }, { status: 201 });
  } catch (error) {
    console.error('Playlist provider import failed:', error);
    return NextResponse.json({ error: 'Не удалось добавить композицию в плейлист.' }, { status: 500 });
  }
}
