import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { getMusicProviderStatuses } from '@/lib/music/providers/registry';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user }, error } = await supabase.auth.getUser();

    if (error || !user) {
      return NextResponse.json(
        { error: 'Для просмотра музыкальных источников войдите в SoundSpace.' },
        { status: 401 },
      );
    }

    return NextResponse.json({ providers: getMusicProviderStatuses() });
  } catch (error) {
    console.error('Catalog providers route failed:', error);
    return NextResponse.json(
      { error: 'Не удалось получить список музыкальных источников.' },
      { status: 500 },
    );
  }
}
