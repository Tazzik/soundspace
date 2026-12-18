import Link from 'next/link';
import { ArrowRight, Headphones, ListMusic, Users } from 'lucide-react';
import { LocalAudioImporter } from '@/components/local-audio-importer';

export default function HomePage() {
  return (
    <div className="mx-auto max-w-5xl">
      <div className="overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-violet-950 via-[#211936] to-sky-950 p-6 md:p-12">
        <p className="text-xs font-semibold uppercase tracking-[.25em] text-violet-300">Твоя музыка. Твои люди.</p>
        <h1 className="mt-4 max-w-2xl text-4xl font-bold leading-tight md:text-6xl">Слушайте музыку <span className="text-violet-300">вместе.</span></h1>
        <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-300 md:text-base">Создавай плейлисты, делись ими с друзьями и собирайте общий саундтрек.</p>
        <Link href="/playlists" className="mt-7 inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-black">Открыть плейлисты <ArrowRight size={16} /></Link>
      </div>

      <div className="mt-8">
        <LocalAudioImporter />
      </div>

      <h2 className="mt-10 text-xl font-bold">Добро пожаловать в SoundSpace</h2>
      <p className="mt-2 text-sm text-zinc-400">Плеер уже умеет воспроизводить аудиофайлы, управлять очередью и сохранять состояние при переходе между страницами.</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {[
          { icon: Headphones, title: 'Единый плеер', desc: 'Плеер остаётся на экране при переходах.' },
          { icon: ListMusic, title: 'Очередь', desc: 'Добавляй несколько файлов и меняй порядок прослушивания.' },
          { icon: Users, title: 'Вместе с друзьями', desc: 'Совместные плейлисты подключим следующим этапом.' },
        ].map(({ icon: Icon, title, desc }) => (
          <div key={title} className="rounded-2xl border border-white/10 bg-panel p-5">
            <Icon className="text-accent" size={22} />
            <h3 className="mt-4 font-semibold">{title}</h3>
            <p className="mt-2 text-sm leading-5 text-zinc-400">{desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
