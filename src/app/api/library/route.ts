import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { getOpenverseTrack } from '@/lib/music/providers/openverse';
import { ProviderUnavailableError } from '@/lib/music/providers/types';

export const dynamic = 'force-dynamic';

const COMMERCIAL_REUSE_LICENSES = new Set(['cc0', 'pdm', 'by', 'by-sa', 'by-nd']);

const LIBRARY_COLUMNS = [
  'id', 'provider_id', 'provider_track_id', 'title', 'artist', 'album',
  'duration_ms', 'artwork_url', 'playback_kind', 'playback_url', 'embed_url',
  'playback_reason', 'landing_url', 'creator_url', 'license',
  'license_version', 'license_url', 'attribution', 'source_name',
  'filetype', 'saved_at',
].join(', ');

export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Войдите в SoundSpace, чтобы открыть библиотеку.' }, { status: 401 });
    }

    const { data, error } = await supabase
      .from('user_library')
      .select(LIBRARY_COLUMNS)
      .order('saved_at', { ascending: false });

    if (error) {
      console.error('Personal library query failed:', error);
      return NextResponse.json({ error: 'Не удалось загрузить библиотеку. Проверьте, что SQL-миграция user_library выполнена.' }, { status: 500 });
    }

    return NextResponse.json({ tracks: data ?? [] });
  } catch (error) {
    console.error('Personal library GET failed:', error);
    return NextResponse.json({ error: 'Не удалось загрузить библиотеку.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Войдите в SoundSpace, чтобы сохранять композиции.' }, { status: 401 });
    }

    const body = await request.json().catch(() => null) as {
      providerId?: unknown;
      providerTrackId?: unknown;
    } | null;

    if (body?.providerId !== 'openverse' || typeof body.providerTrackId !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.providerTrackId)) {
      return NextResponse.json({ error: 'Этот музыкальный источник пока не поддерживает сохранение в библиотеку.' }, { status: 400 });
    }

    // Resolve metadata on the server. Never trust a client-supplied audio URL,
    // license, attribution, or provider metadata.
    const track = await getOpenverseTrack(body.providerTrackId);
    if (!track) {
      return NextResponse.json({ error: 'Композиция больше не найдена в каталоге.' }, { status: 404 });
    }
    if (!track.license || !COMMERCIAL_REUSE_LICENSES.has(track.license.toLowerCase())) {
      return NextResponse.json({ error: 'Лицензия этой композиции не подходит для текущей версии каталога.' }, { status: 422 });
    }

    const playbackKind = track.playback.kind;
    const playbackUrl = playbackKind === 'html-audio' ? track.playback.url : null;
    const playbackReason = playbackKind === 'none' ? track.playback.reason : null;

    const { data, error } = await supabase
      .from('user_library')
      .insert({
        user_id: user.id,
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
      })
      .select('id, title, provider_id, provider_track_id')
      .single();

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json({ ok: true, alreadySaved: true, message: 'Эта композиция уже есть в библиотеке.' });
      }
      console.error('Personal library insert failed:', error);
      return NextResponse.json({ error: 'Не удалось сохранить композицию.' }, { status: 500 });
    }

    return NextResponse.json({ ok: true, track: data }, { status: 201 });
  } catch (error) {
    if (error instanceof ProviderUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    console.error('Personal library POST failed:', error);
    return NextResponse.json({ error: 'Не удалось сохранить композицию. Попробуйте ещё раз.' }, { status: 500 });
  }
}
