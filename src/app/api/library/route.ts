import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { resolveCatalogTrack } from '@/lib/music/providers/resolve';
import { ProviderUnavailableError } from '@/lib/music/providers/types';

export const dynamic = 'force-dynamic';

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

    // Resolve metadata on the server. Never trust a client-supplied audio URL,
    // license, attribution, or provider metadata.
    const resolved = await resolveCatalogTrack(body?.providerId, body?.providerTrackId);
    if (!resolved.ok) {
      return NextResponse.json({ error: resolved.error }, { status: resolved.status });
    }
    const track = resolved.track;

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
