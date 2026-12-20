import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';
type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Войдите в SoundSpace.' }, { status: 401 });
    }

    const { data, error } = await supabase
      .from('user_library')
      .delete()
      .eq('id', id)
      .select('id')
      .maybeSingle();

    if (error) {
      console.error('Remove saved track failed:', error);
      return NextResponse.json({ error: 'Не удалось удалить композицию из библиотеки.' }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: 'Композиция не найдена в вашей библиотеке.' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Personal library DELETE failed:', error);
    return NextResponse.json({ error: 'Не удалось удалить композицию.' }, { status: 500 });
  }
}
