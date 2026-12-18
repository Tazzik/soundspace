import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { signOutAction } from './actions';

export default async function AccountPage() {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    redirect('/login');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name')
    .eq('id', data.user.id)
    .maybeSingle();

  return (
    <section className="mx-auto max-w-2xl rounded-3xl border border-white/10 bg-panel p-6 md:p-8">
      <p className="text-sm font-medium text-accent">SoundSpace</p>
      <h1 className="mt-3 text-2xl font-bold">Мой аккаунт</h1>
      <p className="mt-2 text-sm text-zinc-400">Авторизация работает. Данные профиля загружаются из Supabase.</p>

      <div className="mt-6 space-y-4 rounded-2xl border border-white/10 bg-black/20 p-4">
        <div>
          <p className="text-xs uppercase tracking-wide text-zinc-500">Имя пользователя</p>
          <p className="mt-1 text-base font-medium">{profile?.display_name || 'Имя пока не указано'}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-zinc-500">Электронная почта</p>
          <p className="mt-1 break-all text-base font-medium">{data.user.email}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-zinc-500">ID пользователя</p>
          <p className="mt-1 break-all font-mono text-xs text-zinc-400">{data.user.id}</p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/" className="rounded-xl border border-white/10 px-4 py-3 text-sm hover:bg-white/5">
          На главную
        </Link>
        <form action={signOutAction}>
          <button type="submit" className="rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-black hover:opacity-90">
            Выйти из аккаунта
          </button>
        </form>
      </div>
    </section>
  );
}
