import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Войдите в SoundSpace, чтобы открыть плейлист.' }, { status: 401 });
    }

    const { data: playlist, error: playlistError } = await supabase
      .from('playlists')
      .select('id, name, description, created_at, updated_at')
      .eq('id', id)
      .maybeSingle();

    if (playlistError) {
      console.error('Playlist detail query failed:', playlistError);
      return NextResponse.json({ error: 'Не удалось загрузить плейлист.' }, { status: 500 });
    }
    if (!playlist) return NextResponse.json({ error: 'Плейлист не найден.' }, { status: 404 });

    const { data: items, error: itemsError } = await supabase
      .from('playlist_items')
      .select('id, provider_id, provider_track_id, title, artist, album, duration_ms, artwork_url, playback_kind, playback_url, embed_url, playback_reason, landing_url, creator_url, license, license_version, license_url, attribution, source_name, filetype, position, created_at')
      .eq('playlist_id', id)
      .order('position', { ascending: true })
      .order('created_at', { ascending: true });

    if (itemsError) {
      console.error('Playlist items query failed:', itemsError);
      return NextResponse.json({ error: 'Не удалось загрузить композиции плейлиста.' }, { status: 500 });
    }

    return NextResponse.json({ playlist, items: items ?? [] });
  } catch (error) {
    console.error('Playlist detail route failed:', error);
    return NextResponse.json({ error: 'Не удалось загрузить плейлист.' }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Войдите в SoundSpace.' }, { status: 401 });
    }

    const { error } = await supabase.from('playlists').delete().eq('id', id);
    if (error) {
      console.error('Playlist delete failed:', error);
      return NextResponse.json({ error: 'Не удалось удалить плейлист.' }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Playlist delete route failed:', error);
    return NextResponse.json({ error: 'Не удалось удалить плейлист.' }, { status: 500 });
  }
}
