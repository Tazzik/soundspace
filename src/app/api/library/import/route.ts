import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { parseImportedProviderTrack } from '@/lib/music/providers/user-link-import';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Войди в SoundSpace, чтобы сохранить композицию.' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    let track;
    try {
      track = parseImportedProviderTrack(body ?? {});
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : 'Некорректная ссылка.' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('user_library')
      .insert({
        user_id: user.id,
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
      })
      .select('id, title, artist, provider_id, provider_track_id')
      .single();

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json({ ok: true, alreadySaved: true, message: 'Эта композиция уже есть в библиотеке.' });
      }
      console.error('External provider library import failed:', error);
      return NextResponse.json({ error: 'Не удалось сохранить композицию. Проверь, что миграция provider links выполнена.' }, { status: 500 });
    }

    return NextResponse.json({ ok: true, track: data }, { status: 201 });
  } catch (error) {
    console.error('Library provider import failed:', error);
    return NextResponse.json({ error: 'Не удалось сохранить композицию.' }, { status: 500 });
  }
}
