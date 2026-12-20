'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Heart,
  ListPlus,
  LoaderCircle,
  Music2,
  Play,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { usePlayer, type Track } from '@/components/player-provider';
import ProviderLinkImporter from '@/components/provider-link-importer';
import { rowToPlayerTrack } from '@/lib/music/player-track';

type CatalogTrack = {
  id: string;
  providerId: string;
  providerTrackId: string;
  title: string;
  artist: string;
  durationMs: number | null;
  artworkUrl: string | null;
  playback: { kind: string; url?: string };
  sourceName: string;
};

type UserPlaylist = { id: string; name: string; description: string | null };

function formatDuration(durationMs: number | null) {
  if (!durationMs || !Number.isFinite(durationMs)) return '';
  const totalSeconds = Math.floor(durationMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`
    : `${minutes}:${seconds}`;
}

function toPlayerTrack(track: CatalogTrack): Track | null {
  return rowToPlayerTrack({
    provider_id: track.providerId,
    provider_track_id: track.providerTrackId,
    title: track.title,
    artist: track.artist,
    duration_ms: track.durationMs,
    artwork_url: track.artworkUrl,
    playback_kind: track.playback.kind,
    playback_url: track.playback.kind === 'html-audio' ? track.playback.url ?? null : null,
    source_name: track.sourceName,
  });
}

export default function SearchPage() {
  const [query, setQuery] = useState('');
  const [musicOnly, setMusicOnly] = useState(true);
  const [results, setResults] = useState<CatalogTrack[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [playlistPickerTrack, setPlaylistPickerTrack] = useState<CatalogTrack | null>(null);
  const [userPlaylists, setUserPlaylists] = useState<UserPlaylist[]>([]);
  const [loadingPlaylists, setLoadingPlaylists] = useState(false);
  const [savingPlaylistId, setSavingPlaylistId] = useState<string | null>(null);
  const [playlistError, setPlaylistError] = useState<string | null>(null);
  const [savingLibraryTrackId, setSavingLibraryTrackId] = useState<string | null>(null);

  const { enqueue, playTrack } = usePlayer();

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedQuery = query.trim();
    if (normalizedQuery.length < 2) {
      setError('Введи хотя бы два символа.');
      return;
    }

    setLoading(true);
    setError(null);
    setNotice(null);
    setHasSearched(true);

    try {
      const params = new URLSearchParams({ q: normalizedQuery, music: musicOnly ? '1' : '0' });
      const response = await fetch(`/api/youtube/search?${params.toString()}`);
      const data = (await response.json()) as { results?: CatalogTrack[]; error?: string };
      if (!response.ok) throw new Error(data.error || 'Не удалось выполнить поиск.');

      setResults(data.results ?? []);
      if ((data.results ?? []).length === 0) {
        setNotice(musicOnly
          ? 'Ничего не нашлось. Попробуй другой запрос или сними галочку «Только музыка».'
          : 'Ничего не нашлось. Попробуй другой запрос.');
      }
    } catch (searchError) {
      setResults([]);
      setError(searchError instanceof Error ? searchError.message : 'Произошла неизвестная ошибка.');
    } finally {
      setLoading(false);
    }
  }

  async function saveToLibrary(track: CatalogTrack) {
    setSavingLibraryTrackId(track.id);
    setNotice(null);
    setError(null);
    try {
      const response = await fetch('/api/library', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ providerId: track.providerId, providerTrackId: track.providerTrackId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Не удалось сохранить композицию.');
      setNotice(data.alreadySaved
        ? `«${track.title}» уже есть в твоей библиотеке.`
        : `«${track.title}» добавлена в библиотеку.`);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Не удалось сохранить композицию.');
    } finally {
      setSavingLibraryTrackId(null);
    }
  }

  async function openPlaylistPicker(track: CatalogTrack) {
    setPlaylistPickerTrack(track);
    setPlaylistError(null);
    setLoadingPlaylists(true);
    try {
      const response = await fetch('/api/playlists', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Не удалось загрузить твои плейлисты.');
      setUserPlaylists(data.playlists ?? []);
    } catch (pickerError) {
      setPlaylistError(pickerError instanceof Error ? pickerError.message : 'Не удалось загрузить плейлисты.');
      setUserPlaylists([]);
    } finally {
      setLoadingPlaylists(false);
    }
  }

  async function addTrackToPlaylist(playlist: UserPlaylist) {
    if (!playlistPickerTrack) return;
    setSavingPlaylistId(playlist.id);
    setPlaylistError(null);
    try {
      const response = await fetch(`/api/playlists/${playlist.id}/tracks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId: playlistPickerTrack.providerId,
          providerTrackId: playlistPickerTrack.providerTrackId,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Не удалось добавить композицию.');
      setNotice(`«${playlistPickerTrack.title}» добавлена в «${playlist.name}».`);
      setPlaylistPickerTrack(null);
    } catch (saveError) {
      setPlaylistError(saveError instanceof Error ? saveError.message : 'Не удалось добавить композицию.');
    } finally {
      setSavingPlaylistId(null);
    }
  }

  return (
    <section className="mx-auto max-w-4xl">
      <h1 className="text-3xl font-bold md:text-4xl">Поиск музыки</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">
        Введи название трека или имя исполнителя. Звук идёт из встроенного плеера YouTube прямо в SoundSpace, поэтому музыка не прерывается, пока ты ходишь по страницам.
      </p>

      <form onSubmit={handleSearch} className="mt-6 flex flex-col gap-2 sm:flex-row">
        <div className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl border border-white/10 bg-panel px-4 py-4 focus-within:border-violet-400/60">
          <Search className="shrink-0 text-zinc-500" size={20} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Например: Miyagi Captain"
            maxLength={120}
            className="w-full bg-transparent text-sm outline-none placeholder:text-zinc-600"
            aria-label="Поисковый запрос"
          />
        </div>
        <button
          type="submit"
          disabled={loading || query.trim().length < 2}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-6 py-4 text-sm font-semibold text-black transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? <LoaderCircle className="animate-spin" size={18} /> : <Search size={18} />}
          Найти
        </button>
      </form>

      <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-400">
        <input
          type="checkbox"
          checked={musicOnly}
          onChange={(event) => setMusicOnly(event.target.checked)}
          className="h-4 w-4 accent-violet-400"
        />
        Только музыка (скрывает обзоры, интервью и реакции)
      </label>

      {error && (
        <div role="alert" className="mt-5 flex items-start gap-2 rounded-xl border border-rose-400/20 bg-rose-400/5 p-4 text-sm text-rose-200">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && !error && (
        <p role="status" className="mt-5 rounded-xl border border-white/10 bg-panel p-4 text-sm text-zinc-300">{notice}</p>
      )}

      {loading && (
        <div className="mt-8 flex items-center justify-center gap-3 py-12 text-sm text-zinc-400">
          <LoaderCircle className="animate-spin text-accent" size={20} /> Ищем на YouTube…
        </div>
      )}

      {!loading && results.length > 0 && (
        <ul className="mt-6 grid gap-3">
          {results.map((track) => {
            const playerTrack = toPlayerTrack(track);
            return (
              <li key={track.id} className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-panel p-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="flex h-14 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-violet-900 to-sky-900">
                    {track.artworkUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={track.artworkUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
                    ) : (
                      <Music2 size={22} className="text-violet-200" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="line-clamp-2 text-sm font-semibold leading-5">{track.title}</h2>
                    <p className="mt-1 truncate text-xs text-zinc-400">
                      {track.artist}{formatDuration(track.durationMs) ? ` — ${formatDuration(track.durationMs)}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!playerTrack}
                    onClick={() => playerTrack && playTrack(playerTrack)}
                    className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-black hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Play size={15} fill="currentColor" /> Слушать
                  </button>
                  <button
                    type="button"
                    disabled={!playerTrack}
                    onClick={() => {
                      if (!playerTrack) return;
                      enqueue(playerTrack);
                      setNotice(`«${track.title}» добавлен в очередь.`);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Plus size={15} /> В очередь
                  </button>
                  <button
                    type="button"
                    disabled={savingLibraryTrackId === track.id}
                    onClick={() => void saveToLibrary(track)}
                    className="inline-flex items-center gap-2 rounded-xl border border-rose-300/20 px-4 py-2.5 text-xs font-semibold text-rose-200 hover:bg-rose-300/10 disabled:cursor-wait disabled:opacity-50"
                  >
                    {savingLibraryTrackId === track.id ? <LoaderCircle size={15} className="animate-spin" /> : <Heart size={15} />}
                    В библиотеку
                  </button>
                  <button
                    type="button"
                    onClick={() => void openPlaylistPicker(track)}
                    className="inline-flex items-center gap-2 rounded-xl border border-violet-300/20 px-4 py-2.5 text-xs font-semibold text-violet-200 hover:bg-violet-300/10"
                  >
                    <ListPlus size={15} /> В плейлист
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {!loading && !hasSearched && (
        <div className="mt-10 rounded-3xl border border-dashed border-white/10 bg-panel/50 px-6 py-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-400/10 text-accent">
            <Search size={25} />
          </div>
          <h2 className="mt-4 text-lg font-semibold">Что хочешь послушать?</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-zinc-500">
            Впиши исполнителя и название. Нажми «Слушать», чтобы включить сразу, или «В очередь», чтобы собрать подборку.
          </p>
        </div>
      )}

      <details className="mt-10 rounded-2xl border border-white/10 bg-panel/40 p-4">
        <summary className="cursor-pointer text-sm font-medium text-zinc-300">Сохранить трек из Яндекс Музыки или VK по ссылке</summary>
        <p className="mt-3 text-xs leading-5 text-zinc-500">
          Запасной вариант. Яндекс Музыка играет в своём встроенном плеере отдельно от очереди, а записи VK открываются на сайте VK.
        </p>
        <ProviderLinkImporter />
      </details>

      <p className="mt-8 text-xs leading-5 text-zinc-600">
        SoundSpace не скачивает и не хранит аудио: воспроизведение идёт через официальный встроенный плеер YouTube. Видео остаётся на экране, пока играет трек, — этого требуют правила YouTube.
      </p>

      {playlistPickerTrack && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !savingPlaylistId) setPlaylistPickerTrack(null); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="playlist-picker-title" className="w-full max-w-md rounded-2xl border border-white/10 bg-[#202027] p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 id="playlist-picker-title" className="text-lg font-semibold">Добавить в плейлист</h2>
                <p className="mt-1 truncate text-sm text-zinc-400">{playlistPickerTrack.title}</p>
              </div>
              <button type="button" disabled={Boolean(savingPlaylistId)} onClick={() => setPlaylistPickerTrack(null)} aria-label="Закрыть" className="rounded-lg p-2 text-zinc-400 hover:bg-white/5 hover:text-white"><X size={18} /></button>
            </div>

            {playlistError && <p role="alert" className="mt-4 rounded-xl border border-rose-400/20 bg-rose-400/5 p-3 text-sm text-rose-200">{playlistError}</p>}
            {loadingPlaylists ? (
              <div className="flex items-center justify-center gap-2 py-8 text-sm text-zinc-400"><LoaderCircle size={18} className="animate-spin" /> Загружаем плейлисты…</div>
            ) : userPlaylists.length > 0 ? (
              <div className="mt-4 max-h-72 space-y-2 overflow-y-auto">
                {userPlaylists.map((playlist) => (
                  <button key={playlist.id} type="button" disabled={Boolean(savingPlaylistId)} onClick={() => void addTrackToPlaylist(playlist)} className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/[.03] p-3 text-left hover:bg-white/[.07] disabled:opacity-50">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-400/10 text-accent"><Music2 size={18} /></span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{playlist.name}</span><span className="mt-1 block truncate text-xs text-zinc-500">{playlist.description || 'Плейлист SoundSpace'}</span></span>
                    {savingPlaylistId === playlist.id ? <LoaderCircle size={17} className="animate-spin" /> : <Plus size={17} className="text-accent" />}
                  </button>
                ))}
              </div>
            ) : !playlistError ? (
              <div className="mt-5 rounded-xl border border-dashed border-white/10 p-5 text-center">
                <p className="text-sm text-zinc-300">У тебя пока нет плейлистов.</p>
                <Link href="/playlists" onClick={() => setPlaylistPickerTrack(null)} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-black"><Plus size={15} /> Создать плейлист</Link>
              </div>
            ) : null}

            <div className="mt-4 flex justify-end">
              <Link href="/playlists" onClick={() => setPlaylistPickerTrack(null)} className="text-xs text-violet-300 hover:text-violet-200">Управление плейлистами</Link>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
