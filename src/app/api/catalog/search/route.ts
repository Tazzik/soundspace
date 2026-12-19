import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { getMusicProviderStatuses } from '@/lib/music/providers/registry';
import { openverseProvider } from '@/lib/music/providers/openverse';
import { ProviderUnavailableError } from '@/lib/music/providers/types';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const query = (request.nextUrl.searchParams.get('q') ?? '').trim();
  const pageRaw = Number(request.nextUrl.searchParams.get('page') ?? '1');
  const page = Number.isInteger(pageRaw) ? Math.min(Math.max(pageRaw, 1), 5) : 1;

  if (query.length < 2) {
    return NextResponse.json({ error: 'Введите не менее двух символов.' }, { status: 400 });
  }

  if (query.length > 120) {
    return NextResponse.json({ error: 'Поисковый запрос слишком длинный.' }, { status: 400 });
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Для поиска музыки сначала войдите в SoundSpace.' },
        { status: 401 },
      );
    }

    const providers = getMusicProviderStatuses();

    try {
      const result = await openverseProvider.search(query, page);
      return NextResponse.json({
        results: result.results,
        page: result.page,
        pageCount: result.pageCount,
        resultCount: result.resultCount,
        activeProvider: 'openverse',
        providers,
        providerResult: {
          id: 'openverse',
          state: 'ok',
          message: result.results.length > 0
            ? `Openverse вернул ${result.results.length} записей.`
            : 'По этому запросу в Openverse ничего не найдено с выбранными условиями лицензии.',
        },
      });
    } catch (providerError) {
      const message = providerError instanceof ProviderUnavailableError
        ? providerError.message
        : 'Неожиданная ошибка при обращении к Openverse.';
      const degradedProviders = providers.map((provider) =>
        provider.id === 'openverse' ? { ...provider, readiness: 'degraded' as const } : provider,
      );

      console.error('Openverse provider failed:', providerError);
      return NextResponse.json({
        results: [],
        page,
        pageCount: 0,
        resultCount: 0,
        activeProvider: 'openverse',
        providers: degradedProviders,
        providerResult: {
          id: 'openverse',
          state: 'degraded',
          message,
        },
        error: message,
      });
    }
  } catch (error) {
    console.error('Catalog search route failed:', error);
    return NextResponse.json(
      { error: 'Не удалось выполнить поиск. Проверьте авторизацию и настройки Supabase.' },
      { status: 500 },
    );
  }
}
