'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  AudioLines,
  Home,
  Library,
  ListMusic,
  Pause,
  Play,
  Search,
  SkipBack,
  SkipForward,
  UserRound,
  Volume2,
  VolumeX,
  Shuffle,
  Repeat,
  X,
  Trash2,
} from 'lucide-react';
import { usePlayer } from './player-provider';

const links = [
  { href: '/', label: 'Главная', icon: Home },
  { href: '/search', label: 'Поиск', icon: Search },
  { href: '/library', label: 'Моя библиотека', icon: Library },
  { href: '/playlists', label: 'Плейлисты', icon: ListMusic },
];

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const minutes = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${rest}`;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [queueOpen, setQueueOpen] = useState(false);
  const {
    current,
    queue,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    shuffle,
    repeatMode,
    error,
    externalEmbed,
    closeExternalEmbed,
    toggle,
    nextTrack,
    previousTrack,
    playTrack,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeatMode,
    removeFromQueue,
    clearQueue,
  } = usePlayer();

  return (
    <div className="min-h-screen bg-ink text-white">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-white/10 bg-ink/90 px-4 backdrop-blur md:px-8">
        <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <span className="rounded-xl bg-accent/15 p-2 text-accent"><AudioLines size={21} /></span>
          SoundSpace
        </Link>
        <Link href="/account" className="flex items-center gap-2 rounded-full border border-white/10 px-3 py-2 text-sm text-zinc-300 hover:bg-white/5">
          <UserRound size={16} /> Аккаунт
        </Link>
      </header>

      <div className="mx-auto flex max-w-[1500px]">
        <aside className="sticky top-16 hidden h-[calc(100vh-7rem)] w-60 shrink-0 border-r border-white/10 p-5 md:block">
          <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-widest text-zinc-500">Меню</p>
          <nav className="space-y-1">
            {links.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition ${pathname === href ? 'bg-white/10 text-white' : 'text-zinc-400 hover:bg-white/5 hover:text-white'}`}>
                <Icon size={18} />{label}
              </Link>
            ))}
          </nav>
          <div className="mt-8 rounded-2xl border border-white/10 bg-panel p-4">
            <p className="text-sm font-semibold">Твоя музыка — вместе</p>
            <p className="mt-2 text-xs leading-5 text-zinc-400">Сейчас проверяем плеер на локальных аудиофайлах. Совместные плейлисты появятся следующим этапом.</p>
          </div>
        </aside>

        <main className={`min-w-0 flex-1 px-4 pt-7 md:px-8 ${externalEmbed ? 'pb-[320px]' : 'pb-48 md:pb-36'}`}>{children}</main>
      </div>

      {!externalEmbed && <nav className="fixed inset-x-0 bottom-[112px] z-30 grid grid-cols-4 border-t border-white/10 bg-[#15151b]/95 px-2 py-2 backdrop-blur md:hidden">
        {links.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className={`flex flex-col items-center gap-1 py-1 text-[10px] ${pathname === href ? 'text-accent' : 'text-zinc-500'}`}>
            <Icon size={19} />{label}
          </Link>
        ))}
      </nav>}

      {queueOpen && !externalEmbed && (
        <section className="fixed bottom-[190px] right-4 z-50 w-[min(420px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-white/10 bg-[#202027] shadow-2xl md:bottom-28 md:right-8" aria-label="Очередь воспроизведения">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <div>
              <h2 className="font-semibold">Очередь воспроизведения</h2>
              <p className="text-xs text-zinc-500">{queue.length} {queue.length === 1 ? 'трек' : 'треков'}</p>
            </div>
            <div className="flex items-center gap-2">
              {queue.length > 0 && <button onClick={clearQueue} className="rounded-lg p-2 text-xs text-zinc-400 hover:bg-white/5 hover:text-white">Очистить</button>}
              <button onClick={() => setQueueOpen(false)} aria-label="Закрыть очередь" className="rounded-lg p-2 text-zinc-400 hover:bg-white/5 hover:text-white"><X size={18} /></button>
            </div>
          </div>
          <div className="max-h-72 overflow-y-auto p-2">
            {current && (
              <div className="mb-2 flex items-center gap-3 rounded-xl bg-violet-400/10 p-3">
                <div className="h-9 w-9 shrink-0 rounded-lg" style={{ background: current.cover || 'linear-gradient(135deg,#7c3aed,#0ea5e9)' }} />
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{current.title}</p><p className="truncate text-xs text-zinc-400">Сейчас играет · {current.artist}</p></div>
              </div>
            )}
            {queue.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-zinc-500">Следующих треков пока нет. Добавь несколько файлов на главной странице.</p>
            ) : queue.map((track, index) => (
              <div key={track.id} className="flex items-center gap-2 rounded-xl px-2 py-2 hover:bg-white/5">
                <span className="w-4 text-xs text-zinc-600">{index + 1}</span>
                <button type="button" onClick={() => playTrack(track)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <div className="h-9 w-9 shrink-0 rounded-lg" style={{ background: track.cover || 'linear-gradient(135deg,#7c3aed,#0ea5e9)' }} />
                  <div className="min-w-0 flex-1"><p className="truncate text-sm">{track.title}</p><p className="truncate text-xs text-zinc-500">{track.artist}</p></div>
                </button>
                <button onClick={() => removeFromQueue(track.id)} aria-label={`Убрать ${track.title} из очереди`} className="rounded-lg p-2 text-zinc-500 hover:bg-white/10 hover:text-white"><Trash2 size={15} /></button>
              </div>
            ))}
          </div>
        </section>
      )}

      <footer className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#19191f]/98 px-3 py-3 shadow-[0_-8px_30px_rgba(0,0,0,.2)] backdrop-blur md:px-6">
        {externalEmbed ? (
          <div className="mx-auto max-w-[980px]">
            <div className="mb-2 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{externalEmbed.title}</p>
                <p className="truncate text-xs text-zinc-400">{externalEmbed.artist} · {externalEmbed.sourceLabel || 'Яндекс Музыка'}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {externalEmbed.landingUrl && (
                  <a href={externalEmbed.landingUrl} target="_blank" rel="noreferrer" className="rounded-lg border border-white/10 px-3 py-2 text-xs text-zinc-300 hover:bg-white/5">Источник</a>
                )}
                <button type="button" onClick={closeExternalEmbed} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-zinc-300 hover:bg-white/5">Закрыть</button>
              </div>
            </div>
            <iframe
              key={externalEmbed.id}
              src={externalEmbed.embedUrl}
              title={`${externalEmbed.title} — ${externalEmbed.artist} в Яндекс Музыке`}
              className="h-[180px] w-full rounded-xl border border-white/10 bg-black"
              allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
              allowFullScreen
              loading="eager"
              referrerPolicy="strict-origin-when-cross-origin"
            />
            <p className="mt-1 text-[10px] text-zinc-500">Официальный встроенный плеер Яндекс Музыки. Управление воспроизведением и доступность трека определяются Яндексом.</p>
          </div>
        ) : (

        <>
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-4 gap-y-2">
          <div className="flex min-w-0 flex-1 basis-[42%] items-center gap-3 md:basis-1/4">
            <div className="h-11 w-11 shrink-0 rounded-lg" style={{ background: current?.cover || 'linear-gradient(135deg,#272033,#16334b)' }} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{current?.title ?? 'Ничего не воспроизводится'}</p>
              <p className="truncate text-xs text-zinc-500">{current?.artist ?? 'Добавь аудиофайл на главной'}</p>
            </div>
          </div>

          <div className="order-3 flex w-full items-center gap-3 md:order-2 md:w-auto md:flex-1 md:flex-col md:gap-1">
            <div className="flex items-center justify-center gap-4 md:gap-5">
              <button onClick={toggleShuffle} aria-label="Перемешать очередь" aria-pressed={shuffle} className={`hidden rounded-lg p-1 md:block ${shuffle ? 'text-accent' : 'text-zinc-500 hover:text-white'}`}><Shuffle size={17} /></button>
              <button onClick={previousTrack} aria-label="Предыдущий трек" className="text-zinc-300 hover:text-white"><SkipBack size={20} fill="currentColor" /></button>
              <button onClick={toggle} aria-label={isPlaying ? 'Пауза' : 'Воспроизвести'} className="rounded-full bg-white p-2.5 text-black transition hover:scale-105">
                {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
              </button>
              <button onClick={nextTrack} aria-label="Следующий трек" className="text-zinc-300 hover:text-white"><SkipForward size={20} fill="currentColor" /></button>
              <button onClick={cycleRepeatMode} aria-label={`Повтор: ${repeatMode}`} aria-pressed={repeatMode !== 'off'} className={`hidden rounded-lg p-1 md:block ${repeatMode !== 'off' ? 'text-accent' : 'text-zinc-500 hover:text-white'}`}><Repeat size={17} /><span className="sr-only">{repeatMode === 'one' ? 'Повтор одного трека' : repeatMode === 'all' ? 'Повтор очереди' : 'Повтор выключен'}</span></button>
            </div>
            <div className="flex min-w-0 flex-1 items-center gap-2 md:w-full md:max-w-[560px] md:flex-none">
              <span className="w-9 text-right text-[10px] tabular-nums text-zinc-500">{formatTime(currentTime)}</span>
              <input
                aria-label="Позиция воспроизведения"
                type="range"
                min={0}
                max={duration > 0 ? duration : 1}
                step={0.1}
                value={Math.min(currentTime, duration || 1)}
                onChange={(event) => seek(Number(event.target.value))}
                disabled={!current || duration <= 0}
                className="h-1 min-w-0 flex-1 cursor-pointer accent-violet-400 disabled:cursor-not-allowed disabled:opacity-40"
              />
              <span className="w-9 text-[10px] tabular-nums text-zinc-500">{formatTime(duration)}</span>
            </div>
          </div>

          <div className="order-2 ml-auto flex items-center gap-2 md:order-3 md:w-1/4 md:justify-end">
            <button onClick={() => setQueueOpen((open) => !open)} aria-label="Открыть очередь" aria-pressed={queueOpen} className={`rounded-lg p-2 ${queueOpen ? 'text-accent' : 'text-zinc-400 hover:text-white'}`}><ListMusic size={19} /></button>
            <button onClick={toggleMute} aria-label={isMuted || volume === 0 ? 'Включить звук' : 'Выключить звук'} className="rounded-lg p-2 text-zinc-400 hover:text-white">
              {isMuted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <input aria-label="Громкость" type="range" min={0} max={1} step={0.01} value={volume} onChange={(event) => setVolume(Number(event.target.value))} className="hidden w-20 accent-violet-400 md:block" />
          </div>
        </div>
        {error && <div role="alert" className="mx-auto mt-2 max-w-[1500px] text-xs text-rose-300">{error}</div>}
        {current?.sourceLabel && <div className="mx-auto mt-1 max-w-[1500px] text-[10px] text-zinc-600">Источник: {current.sourceLabel}</div>}
        </>
        )}
      </footer>
    </div>
  );
}
