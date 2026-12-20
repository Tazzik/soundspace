import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { searchYouTube } from '@/lib/music/providers/youtube';
import { ProviderUnavailableError } from '@/lib/music/providers/types';

export const dynamic = 'force-dynamic';

// Per-user guard so a runaway client cannot burn the shared daily YouTube quota.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_SEARCHES_PER_WINDOW = 30;
const recentSearches = new Map<string, number[]>();

function isRateLimited(userId: string): boolean {
  const now = Date.now();
  const recent = (recentSearches.get(userId) ?? []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= MAX_SEARCHES_PER_WINDOW) {
    recentSearches.set(userId, recent);
    return true;
  }
  recent.push(now);
  recentSearches.set(userId, recent);
  return false;
}

export async function GET(request: NextRequest) {
  const query = (request.nextUrl.searchParams.get('q') ?? '').trim();
  const musicOnly = request.nextUrl.searchParams.get('music') !== '0';

  if (query.length < 2) {
    return NextResponse.json({ error: 'Введи хотя бы два символа.' }, { status: 400 });
  }
  if (query.length > 120) {
    return NextResponse.json({ error: 'Поисковый запрос слишком длинный.' }, { status: 400 });
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Для поиска музыки сначала войди в SoundSpace.' }, { status: 401 });
    }

    if (isRateLimited(user.id)) {
      return NextResponse.json({ error: 'Слишком много поисков подряд. Подожди пару минут.' }, { status: 429 });
    }

    const results = await searchYouTube(query, { musicOnly });
    return NextResponse.json({ results });
  } catch (error) {
    if (error instanceof ProviderUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    console.error('YouTube search route failed:', error);
    return NextResponse.json({ error: 'Не удалось выполнить поиск. Попробуй ещё раз.' }, { status: 500 });
  }
}
