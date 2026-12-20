'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ExternalLink, ListMusic, LoaderCircle, Music2, Play, Plus, Trash2, X } from 'lucide-react';
import { usePlayer, type Track } from '@/components/player-provider';

type PlaylistItem = {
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
  position: number;
};
type Playlist = { id: string; name: string; description: string | null; created_at: string };

function formatDuration(ms: number | null) {
  if (!ms || !Number.isFinite(ms)) return '—';
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function toPlayerTrack(item: PlaylistItem): Track | null {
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

export default function PlaylistDetailPage() {
  const params = useParams<{ id: string }>();
  const playlistId = params.id;
  const { enqueue, playTrack, clearQueue } = usePlayer();
  const [playlist, setPlaylist] = useState<Playlist | null>(null);
  const [items, setItems] = useState<PlaylistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [activeEmbedItemId, setActiveEmbedItemId] = useState<string | null>(null);

  const loadPlaylist = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/playlists/${playlistId}`, { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Не удалось открыть плейлист.');
      setPlaylist(data.playlist);
      setItems(data.items ?? []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Ошибка загрузки плейлиста.');
    } finally {
      setLoading(false);
    }
  }, [playlistId]);

  useEffect(() => { if (playlistId) void loadPlaylist(); }, [playlistId, loadPlaylist]);

  async function removeItem(item: PlaylistItem) {
    setRemovingId(item.id);
    setError(null);
    try {
      const response = await fetch(`/api/playlists/${playlistId}/tracks?itemId=${encodeURIComponent(item.id)}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Не удалось удалить композицию.');
      setItems((current) => current.filter((track) => track.id !== item.id));
      if (activeEmbedItemId === item.id) setActiveEmbedItemId(null);
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : 'Ошибка удаления композиции.');
    } finally {
      setRemovingId(null);
    }
  }

  function playPlaylist() {
    const playable = items.map(toPlayerTrack).filter((track): track is Track => track !== null);
    if (playable.length === 0) {
      setNotice('В этом плейлисте нет прямых аудиофайлов. Композиции Яндекс Музыки открываются во встроенном плеере, а записи VK — на сайте VK.');
      return;
    }
    clearQueue();
    playTrack(playable[0]);
    playable.slice(1).forEach(enqueue);
    setNotice(`Запущен плейлист: ${playable.length} композиций, доступных в общем плеере.`);
  }

  return (
    <section className="mx-auto max-w-5xl">
      <Link href="/playlists" className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white"><ArrowLeft size={16}/> Все плейлисты</Link>
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-zinc-400"><LoaderCircle className="animate-spin" size={18}/> Загружаем плейлист…</div>
      ) : error && !playlist ? (
        <div role="alert" className="mt-6 rounded-xl border border-rose-400/20 bg-rose-400/5 p-4 text-sm text-rose-200">{error}</div>
      ) : playlist ? (
        <>
          <div className="mt-5 flex flex-col gap-4 rounded-3xl border border-white/10 bg-panel p-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[.25em] text-accent">Мой плейлист</p>
              <h1 className="mt-2 break-words text-3xl font-bold md:text-4xl">{playlist.name}</h1>
              <p className="mt-2 text-sm text-zinc-400">{playlist.description || 'Подборка музыки в SoundSpace'}</p>
              <p className="mt-3 text-xs text-zinc-500">{items.length} композиций</p>
            </div>
            <button type="button" onClick={playPlaylist} disabled={!items.length} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-black disabled:opacity-40"><Play size={16} fill="currentColor"/> Слушать доступные треки</button>
          </div>
          {error && <div role="alert" className="mt-4 rounded-xl border border-rose-400/20 bg-rose-400/5 p-3 text-sm text-rose-200">{error}</div>}
          {notice && <p role="status" className="mt-4 rounded-xl border border-white/10 bg-panel p-3 text-sm text-zinc-300">{notice}</p>}
          {items.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-white/15 p-10 text-center">
              <ListMusic className="mx-auto text-zinc-600" size={32}/>
              <h2 className="mt-4 font-semibold">В плейлисте пока пусто</h2>
              <p className="mt-2 text-sm text-zinc-500">Найди композиции и добавляй их сюда из поиска.</p>
              <Link href="/search" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-black"><Plus size={16}/> Найти музыку</Link>
            </div>
          ) : (
            <div className="mt-5 grid gap-3">
              {items.map((item, index) => {
                const playable = toPlayerTrack(item);
                return (
                  <article key={item.id} className="rounded-2xl border border-white/10 bg-panel p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <span className="w-5 shrink-0 text-xs tabular-nums text-zinc-600">{index + 1}</span>
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-violet-900 to-sky-900">
                          {item.artwork_url ? <img src={item.artwork_url} alt="" loading="lazy" className="h-full w-full object-cover"/> : <Music2 size={21}/>} 
                        </div>
                        <div className="min-w-0 flex-1">
                          <h2 className="truncate font-semibold">{item.title}</h2>
                          <p className="mt-1 truncate text-sm text-zinc-400">{item.artist}{item.album ? ` · ${item.album}` : ''}</p>
                          <p className="mt-1 text-[11px] text-zinc-500">{formatDuration(item.duration_ms)} · {item.source_name}</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {playable ? (
                          <>
                            <button type="button" onClick={() => playTrack(playable)} className="inline-flex items-center gap-2 rounded-xl bg-accent px-3 py-2.5 text-xs font-semibold text-black"><Play size={14} fill="currentColor"/> Слушать</button>
                            <button type="button" onClick={() => enqueue(playable)} className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2.5 text-xs text-zinc-200"><Plus size={14}/> В очередь</button>
                          </>
                        ) : item.embed_url ? (
                          <button type="button" onClick={() => setActiveEmbedItemId(activeEmbedItemId === item.id ? null : item.id)} className="inline-flex items-center gap-2 rounded-xl bg-accent px-3 py-2.5 text-xs font-semibold text-black"><Play size={14} fill="currentColor"/>{activeEmbedItemId === item.id ? 'Скрыть плеер' : 'Открыть плеер Яндекса'}</button>
                        ) : item.landing_url ? (
                          <a href={item.landing_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2.5 text-xs text-zinc-200">Открыть VK <ExternalLink size={13}/></a>
                        ) : null}
                        <button type="button" disabled={removingId === item.id} onClick={() => void removeItem(item)} title="Убрать из плейлиста" className="rounded-xl p-2 text-zinc-500 hover:bg-white/5 hover:text-rose-300 disabled:opacity-40"><Trash2 size={16}/></button>
                      </div>
                    </div>
                    {activeEmbedItemId === item.id && item.embed_url && (
                      <div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-black/20 p-2">
                        <div className="mb-2 flex items-center justify-between gap-2 text-xs text-zinc-400">
                          <span>Официальный плеер Яндекс Музыки</span>
                          <button type="button" onClick={() => setActiveEmbedItemId(null)} aria-label="Закрыть плеер" className="rounded p-1 hover:bg-white/10"><X size={14}/></button>
                        </div>
                        <iframe src={item.embed_url} title={`${item.title} — ${item.artist} в Яндекс Музыке`} className="h-[112px] w-full rounded-lg" allow="autoplay; encrypted-media; fullscreen" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />
                        <p className="mt-2 text-[11px] text-zinc-500">Воспроизведением управляет Яндекс Музыка. Этот трек не передаётся в общую HTML Audio очередь SoundSpace.</p>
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
        </>
      ) : null}
    </section>
  );
}
