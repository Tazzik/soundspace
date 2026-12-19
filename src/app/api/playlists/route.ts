import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Войдите в SoundSpace, чтобы открыть плейлисты.' }, { status: 401 });
    }

    const { data, error } = await supabase
      .from('playlists')
      .select('id, name, description, created_at, updated_at')
      .order('updated_at', { ascending: false });

    if (error) {
      console.error('Playlist list query failed:', error);
      return NextResponse.json({ error: 'Не удалось загрузить плейлисты. Проверьте, что SQL-миграция выполнена.' }, { status: 500 });
    }

    return NextResponse.json({ playlists: data ?? [] });
  } catch (error) {
    console.error('Playlist list route failed:', error);
    return NextResponse.json({ error: 'Не удалось загрузить плейлисты.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Войдите в SoundSpace, чтобы создать плейлист.' }, { status: 401 });
    }

    const body = await request.json().catch(() => null) as { name?: unknown; description?: unknown } | null;
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const description = typeof body?.description === 'string' ? body.description.trim() : '';

    if (name.length < 1 || name.length > 80) {
      return NextResponse.json({ error: 'Название должно содержать от 1 до 80 символов.' }, { status: 400 });
    }
    if (description.length > 500) {
      return NextResponse.json({ error: 'Описание не должно превышать 500 символов.' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('playlists')
      .insert({ owner_id: user.id, name, description: description || null })
      .select('id, name, description, created_at, updated_at')
      .single();

    if (error) {
      console.error('Playlist create failed:', error);
      return NextResponse.json({ error: 'Не удалось создать плейлист.' }, { status: 500 });
    }

    return NextResponse.json({ playlist: data }, { status: 201 });
  } catch (error) {
    console.error('Playlist create route failed:', error);
    return NextResponse.json({ error: 'Не удалось создать плейлист.' }, { status: 500 });
  }
}
