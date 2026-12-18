'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AudioLines, Compass, Home, Library, ListMusic, LogIn, Pause, Play, Search, SkipBack, SkipForward, UserRound } from 'lucide-react';
import { usePlayer } from './player-provider';

const links = [
  { href: '/', label: 'Главная', icon: Home },
  { href: '/search', label: 'Поиск', icon: Search },
  { href: '/library', label: 'Моя библиотека', icon: Library },
  { href: '/playlists', label: 'Плейлисты', icon: ListMusic },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { current, isPlaying, toggle } = usePlayer();
  return <div className="min-h-screen bg-ink text-white">
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-white/10 bg-ink/90 px-4 backdrop-blur md:px-8">
      <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight"><span className="rounded-xl bg-accent/15 p-2 text-accent"><AudioLines size={21}/></span>SoundSpace</Link>
      <Link href="/login" className="flex items-center gap-2 rounded-full border border-white/10 px-3 py-2 text-sm text-zinc-300 hover:bg-white/5"><UserRound size={16}/> Войти</Link>
    </header>
    <div className="mx-auto flex max-w-[1500px]">
      <aside className="sticky top-16 hidden h-[calc(100vh-8rem)] w-60 shrink-0 border-r border-white/10 p-5 md:block">
        <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-widest text-zinc-500">Меню</p>
        <nav className="space-y-1">{links.map(({href,label,icon:Icon}) => <Link key={href} href={href} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition ${pathname===href?'bg-white/10 text-white':'text-zinc-400 hover:bg-white/5 hover:text-white'}`}><Icon size={18}/>{label}</Link>)}</nav>
        <div className="mt-8 rounded-2xl border border-white/10 bg-panel p-4"><p className="text-sm font-semibold">Твоя музыка — вместе</p><p className="mt-2 text-xs leading-5 text-zinc-400">Создавай плейлисты и приглашай друзей по ссылке.</p></div>
      </aside>
      <main className="min-w-0 flex-1 px-4 pb-36 pt-7 md:px-8">{children}</main>
    </div>
    <nav className="fixed inset-x-0 bottom-[76px] z-30 grid grid-cols-4 border-t border-white/10 bg-[#15151b]/95 px-2 py-2 backdrop-blur md:hidden">{links.map(({href,label,icon:Icon})=><Link key={href} href={href} className={`flex flex-col items-center gap-1 py-1 text-[10px] ${pathname===href?'text-accent':'text-zinc-500'}`}><Icon size={19}/>{label}</Link>)}</nav>
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#19191f] px-3 py-3 md:px-6">
      <div className="mx-auto flex max-w-[1500px] items-center gap-3">
        <div className="h-11 w-11 shrink-0 rounded-lg bg-gradient-to-br from-violet-600 to-sky-500"/>
        <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{current?.title ?? 'Ничего не воспроизводится'}</p><p className="truncate text-xs text-zinc-500">{current?.artist ?? 'Выбери музыку в каталоге'}</p></div>
        <div className="flex items-center gap-4"><button aria-label="Предыдущий трек" className="hidden text-zinc-500 md:block"><SkipBack size={18}/></button><button onClick={toggle} aria-label={isPlaying?'Пауза':'Воспроизвести'} className="rounded-full bg-white p-2 text-black">{isPlaying?<Pause size={17} fill="currentColor"/>:<Play size={17} fill="currentColor"/>}</button><button aria-label="Следующий трек" className="text-zinc-500"><SkipForward size={18}/></button></div>
        <div className="hidden w-1/4 text-right text-xs text-zinc-500 md:block">Beta · SoundSpace</div>
      </div>
    </div>
  </div>;
}
