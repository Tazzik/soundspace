import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { resolveCatalogTrack } from '@/lib/music/providers/resolve';
import { ProviderUnavailableError } from '@/lib/music/providers/types';

export const dynamic = 'force-dynamic';
type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { id: playlistId } = await context.params;
    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Войдите в SoundSpace, чтобы добавлять композиции.' }, { status: 401 });
    }

    const body = await request.json().catch(() => null) as { providerId?: unknown; providerTrackId?: unknown } | null;
    if (typeof body?.providerId !== 'string' || typeof body.providerTrackId !== 'string') {
      return NextResponse.json({ error: 'Не указана композиция.' }, { status: 400 });
    }

    const { data: playlist, error: playlistError } = await supabase
      .from('playlists').select('id').eq('id', playlistId).maybeSingle();
    if (playlistError || !playlist) {
      return NextResponse.json({ error: 'Плейлист не найден или у вас нет к нему доступа.' }, { status: 404 });
    }

    const resolved = await resolveCatalogTrack(body.providerId, body.providerTrackId);
    if (!resolved.ok) {
      return NextResponse.json({ error: resolved.error }, { status: resolved.status });
    }
    const track = resolved.track;

    const { data: lastItem, error: positionError } = await supabase
      .from('playlist_items')
      .select('position')
      .eq('playlist_id', playlistId)
      .order('position', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (positionError) {
      console.error('Playlist position query failed:', positionError);
      return NextResponse.json({ error: 'Не удалось определить позицию композиции.' }, { status: 500 });
    }

    const playbackKind = track.playback.kind;
    const playbackUrl = playbackKind === 'html-audio' ? track.playback.url : null;
    const playbackReason = playbackKind === 'none' ? track.playback.reason : null;

    const { data, error } = await supabase
      .from('playlist_items')
      .insert({
        playlist_id: playlistId,
        provider_id: track.providerId,
        provider_track_id: track.providerTrackId,
        title: track.title,
        artist: track.artist,
        album: track.album,
        duration_ms: track.durationMs,
        artwork_url: track.artworkUrl,
        playback_kind: playbackKind,
        playback_url: playbackUrl,
        playback_reason: playbackReason,
        landing_url: track.landingUrl,
        creator_url: track.creatorUrl,
        license: track.license,
        license_version: track.licenseVersion,
        license_url: track.licenseUrl,
        attribution: track.attribution,
        source_name: track.sourceName,
        filetype: track.filetype,
        position: (lastItem?.position ?? 0) + 1000,
        added_by: user.id,
      })
      .select('id, title, artist, playback_kind')
      .single();

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json({ error: 'Эта композиция уже есть в плейлисте.' }, { status: 409 });
      }
      console.error('Playlist item insert failed:', error);
      return NextResponse.json({ error: 'Не удалось добавить композицию в плейлист.' }, { status: 500 });
    }

    return NextResponse.json({ item: data }, { status: 201 });
  } catch (error) {
    if (error instanceof ProviderUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    console.error('Add playlist item route failed:', error);
    return NextResponse.json({ error: 'Не удалось добавить композицию. Попробуйте ещё раз.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const { id: playlistId } = await context.params;
    const itemId = request.nextUrl.searchParams.get('itemId');
    if (!itemId) return NextResponse.json({ error: 'Не указан элемент плейлиста.' }, { status: 400 });

    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: 'Войдите в SoundSpace.' }, { status: 401 });

    const { data, error } = await supabase
      .from('playlist_items')
      .delete()
      .eq('id', itemId)
      .eq('playlist_id', playlistId)
      .select('id')
      .maybeSingle();

    if (error) {
      console.error('Playlist item delete failed:', error);
      return NextResponse.json({ error: 'Не удалось удалить композицию.' }, { status: 500 });
    }
    if (!data) return NextResponse.json({ error: 'Композиция не найдена.' }, { status: 404 });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Playlist item delete route failed:', error);
    return NextResponse.json({ error: 'Не удалось удалить композицию.' }, { status: 500 });
  }
}
