'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ExternalLink, Heart, LoaderCircle, Music2, Play, Trash2, X } from 'lucide-react';
import { usePlayer, type Track } from '@/components/player-provider';

type SavedTrack = {
  id: string;
  provider_id: string;
  provider_track_id: string;
  title: string;
  artist: string;
  album: string | null;
  duration_ms: number | null;
  artwork_url: string | null;
  playback_kind: 'html-audio' | 'external-sdk' | 'external-embed' | 'none';
  playback_url: string | null;
  embed_url: string | null;
  playback_reason: string | null;
  landing_url: string | null;
  creator_url: string | null;
  license: string | null;
  license_version: string | null;
  license_url: string | null;
  attribution: string | null;
  source_name: string;
  filetype: string | null;
  saved_at: string;
};

function toPlayerTrack(item: SavedTrack): Track | null {
  if (item.playback_kind !== 'html-audio' || !item.playback_url) return null;
  return {
    id: `${item.provider_id}:${item.provider_track_id}`,
    title: item.title,
    artist: item.artist,
    src: item.playback_url,
    cover: item.artwork_url ?? undefined,
    duration: item.duration_ms ? item.duration_ms / 1000 : undefined,
    sourceLabel: `${item.provider_id} · ${item.source_name}`,
  };
}

export default function LibraryPage() {
  const [tracks, setTracks] = useState<SavedTrack[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [activeEmbedId, setActiveEmbedId] = useState<string | null>(null);
  const { playTrack } = usePlayer();

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/library', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Не удалось загрузить библиотеку.');
      setTracks(data.tracks ?? []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Ошибка загрузки библиотеки.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadLibrary(); }, [loadLibrary]);

  async function removeTrack(track: SavedTrack) {
    setRemovingId(track.id);
    setError(null);
    try {
      const response = await fetch(`/api/library/${track.id}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Не удалось удалить композицию.');
      setTracks((current) => current.filter((item) => item.id !== track.id));
      if (activeEmbedId === track.id) setActiveEmbedId(null);
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : 'Не удалось удалить композицию.');
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <section className="mx-auto max-w-5xl">
      <p className="text-xs font-semibold uppercase tracking-[.25em] text-accent">Твоя коллекция</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold md:text-4xl">Моя библиотека</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">Сохранённые композиции из локальной музыки и подключённых сервисов.</p>
        </div>
        <span className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-zinc-400">{tracks.length} треков</span>
      </div>
      {error && <div role="alert" className="mt-5 flex items-start gap-2 rounded-xl border border-rose-400/20 bg-rose-400/5 p-4 text-sm text-rose-200"><AlertCircle size={18} className="mt-0.5 shrink-0"/><span>{error}</span></div>}
      {loading ? (
        <div className="mt-10 flex items-center justify-center gap-2 py-12 text-sm text-zinc-400"><LoaderCircle className="animate-spin" size={18}/> Загружаем твою библиотеку…</div>
      ) : tracks.length === 0 ? (
        <div className="mt-7 rounded-2xl border border-dashed border-white/15 p-10 text-center">
          <Heart className="mx-auto text-zinc-600" size={34}/>
          <h2 className="mt-4 font-semibold">Библиотека пока пуста</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-zinc-500">Найди композицию, вставь официальную ссылку и сохрани её здесь.</p>
          <Link href="/search" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-black"><Music2 size={16}/> Найти музыку</Link>
        </div>
      ) : (
        <div className="mt-7 grid gap-3">
          {tracks.map((item) => {
            const playable = toPlayerTrack(item);
            return (
              <article key={item.id} className="rounded-2xl border border-white/10 bg-panel p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-violet-900 to-sky-900">{item.artwork_url ? <img src={item.artwork_url} alt="" loading="lazy" className="h-full w-full object-cover"/> : <Music2 size={22}/>}</div>
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate font-semibold">{item.title}</h2>
                      <p className="mt-1 truncate text-sm text-zinc-400">{item.artist}{item.album ? ` · ${item.album}` : ''}</p>
                      <p className="mt-1 text-[11px] text-zinc-500">{item.source_name}{item.license ? ` · ${item.license.toUpperCase()}` : ''}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {playable ? (
                      <button type="button" onClick={() => playTrack(playable)} className="inline-flex items-center gap-2 rounded-xl bg-accent px-3 py-2.5 text-xs font-semibold text-black"><Play size={14} fill="currentColor"/> Слушать</button>
                    ) : item.embed_url ? (
                      <button type="button" onClick={() => setActiveEmbedId(activeEmbedId === item.id ? null : item.id)} className="inline-flex items-center gap-2 rounded-xl bg-accent px-3 py-2.5 text-xs font-semibold text-black"><Play size={14} fill="currentColor"/>{activeEmbedId === item.id ? 'Скрыть плеер' : 'Открыть плеер Яндекса'}</button>
                    ) : item.landing_url ? (
                      <a href={item.landing_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2.5 text-xs text-zinc-200">Открыть источник <ExternalLink size={13}/></a>
                    ) : null}
                    <button type="button" disabled={removingId === item.id} onClick={() => void removeTrack(item)} title="Убрать из библиотеки" className="rounded-xl p-2 text-zinc-500 hover:bg-white/5 hover:text-rose-300 disabled:opacity-40"><Trash2 size={16}/></button>
                  </div>
                </div>
                {activeEmbedId === item.id && item.embed_url && (
                  <div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-black/20 p-2">
                    <div className="mb-2 flex items-center justify-between gap-2 text-xs text-zinc-400"><span>Официальный плеер Яндекс Музыки</span><button type="button" onClick={() => setActiveEmbedId(null)} aria-label="Закрыть плеер" className="rounded p-1 hover:bg-white/10"><X size={14}/></button></div>
                    <iframe src={item.embed_url} title={`${item.title} — ${item.artist} в Яндекс Музыке`} className="h-[112px] w-full rounded-lg" allow="autoplay; encrypted-media; fullscreen" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />
                    <p className="mt-2 text-[11px] text-zinc-500">Воспроизведением управляет Яндекс Музыка, не общий HTML Audio плеер SoundSpace.</p>
                  </div>
                )}
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 border-t border-white/5 pt-3 text-xs">
                  {item.license_url && <a href={item.license_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-violet-300">Лицензия <ExternalLink size={11}/></a>}
                  {item.landing_url && <a href={item.landing_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-violet-300">Источник <ExternalLink size={11}/></a>}
                  {item.creator_url && <a href={item.creator_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-zinc-400">Автор <ExternalLink size={11}/></a>}
                  {item.attribution && <p className="w-full text-[11px] leading-5 text-zinc-500">{item.attribution}</p>}
                  {item.playback_reason && <p className="w-full text-[11px] leading-5 text-amber-300">{item.playback_reason}</p>}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
