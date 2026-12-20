'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ExternalLink,
  Headphones,
  Heart,
  LoaderCircle,
  ListPlus,
  X,
  Music2,
  Play,
  Plus,
  Search,
  RadioTower,
} from 'lucide-react';
import { usePlayer, type Track } from '@/components/player-provider';
import ProviderLinkImporter from '@/components/provider-link-importer';

type CatalogTrack = {
  id: string;
  providerId: string;
  providerTrackId: string;
  title: string;
  artist: string;
  album: string | null;
  durationMs: number | null;
  artworkUrl: string | null;
  playback:
    | { kind: 'html-audio'; url: string }
    | { kind: 'external-sdk'; providerTrackId: string }
    | { kind: 'none'; reason: string };
  landingUrl: string | null;
  creatorUrl: string | null;
  license: string | null;
  licenseVersion: string | null;
  licenseUrl: string | null;
  attribution: string | null;
  sourceName: string;
  filetype: string | null;
};

type ProviderStatus = {
  id: string;
  name: string;
  readiness: 'available' | 'needs_setup' | 'planned' | 'degraded';
  capability: string;
  description: string;
};

type UserPlaylist = { id: string; name: string; description: string | null };

type SearchResponse = {
  results?: CatalogTrack[];
  error?: string;
  page?: number;
  pageCount?: number;
  resultCount?: number;
  providers?: ProviderStatus[];
  providerResult?: { id: string; state: 'ok' | 'degraded'; message: string };
};

function formatDuration(durationMs: number | null) {
  if (!durationMs || !Number.isFinite(durationMs)) return '—';
  const seconds = Math.floor(durationMs / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function formatLicense(license: string | null, version: string | null) {
  if (!license) return 'Не указана';
  const labels: Record<string, string> = {
    cc0: 'CC0',
    pdm: 'Public Domain Mark',
    by: 'CC BY',
    'by-sa': 'CC BY-SA',
    'by-nd': 'CC BY-ND',
  };
  const label = labels[license.toLowerCase()] ?? license.toUpperCase();
  return version ? `${label} ${version}` : label;
}

function readinessLabel(readiness: ProviderStatus['readiness']) {
  switch (readiness) {
    case 'available': return 'Подключён';
    case 'needs_setup': return 'Нужна настройка';
    case 'degraded': return 'Временно недоступен';
    default: return 'Запланирован';
  }
}

export default function SearchPage() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CatalogTrack[]>([]);
  const [providers, setProviders] = useState<ProviderStatus[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [playlistPickerTrack, setPlaylistPickerTrack] = useState<CatalogTrack | null>(null);
  const [userPlaylists, setUserPlaylists] = useState<UserPlaylist[]>([]);
  const [loadingPlaylists, setLoadingPlaylists] = useState(false);
  const [savingPlaylistId, setSavingPlaylistId] = useState<string | null>(null);
  const [playlistError, setPlaylistError] = useState<string | null>(null);
  const [savingLibraryTrackId, setSavingLibraryTrackId] = useState<string | null>(null);
  const { enqueue, playTrack } = usePlayer();

  useEffect(() => {
    let cancelled = false;

    fetch('/api/catalog/providers')
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Не удалось получить список источников.');
        return data as { providers?: ProviderStatus[] };
      })
      .then((data) => {
        if (!cancelled) setProviders(data.providers ?? []);
      })
      .catch((providerError) => {
        if (!cancelled) {
          setProviders([]);
          console.warn('Provider status unavailable:', providerError);
        }
      });

    return () => { cancelled = true; };
  }, []);

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedQuery = query.trim();

    if (normalizedQuery.length < 2) {
      setError('Введите хотя бы два символа.');
      setResults([]);
      return;
    }

    setLoading(true);
    setError(null);
    setNotice(null);
    setHasSearched(true);

    try {
      const response = await fetch(`/api/catalog/search?q=${encodeURIComponent(normalizedQuery)}`);
      const data = (await response.json()) as SearchResponse;

      if (!response.ok) throw new Error(data.error || 'Не удалось выполнить поиск.');

      setResults(data.results ?? []);
      if (data.providers) setProviders(data.providers);

      if (data.providerResult?.state === 'degraded') {
        setError(data.providerResult.message);
      } else if ((data.results ?? []).length === 0) {
        setNotice('По этому запросу нет результатов с выбранными условиями лицензии. Попробуйте другое название или имя автора.');
      }
    } catch (searchError) {
      setResults([]);
      setError(searchError instanceof Error ? searchError.message : 'Произошла неизвестная ошибка.');
    } finally {
      setLoading(false);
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

  async function saveToLibrary(track: CatalogTrack) {
    setSavingLibraryTrackId(track.id);
    setNotice(null);
    setError(null);
    try {
      const response = await fetch('/api/library', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId: track.providerId,
          providerTrackId: track.providerTrackId,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Не удалось сохранить композицию.');
      setNotice(data.alreadySaved
        ? `«${track.title}» уже есть в твоей библиотеке.`
        : `«${track.title}» добавлена в твою библиотеку.`);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Не удалось сохранить композицию.');
    } finally {
      setSavingLibraryTrackId(null);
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

  function toPlayerTrack(track: CatalogTrack): Track | null {
    if (track.playback.kind !== 'html-audio') return null;
    return {
      id: `${track.providerId}:${track.providerTrackId}`,
      title: track.title,
      artist: track.artist,
      src: track.playback.url,
      cover: track.artworkUrl ?? undefined,
      duration: track.durationMs ? track.durationMs / 1000 : undefined,
      sourceLabel: `${track.providerId} · ${track.sourceName}`,
    };
  }

  return (
    <section className="mx-auto max-w-5xl">
      <p className="text-xs font-semibold uppercase tracking-[.25em] text-accent">Гибридный музыкальный каталог</p>
      <h1 className="mt-2 text-3xl font-bold md:text-4xl">Поиск музыки</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">
        Ищи привычные композиции в Яндекс Музыке и VK, сохраняй официальные ссылки и встраиваемые плееры в свою библиотеку SoundSpace.
      </p>

      <ProviderLinkImporter />

      {providers.length > 0 && (
        <div className="mt-5 rounded-2xl border border-white/10 bg-panel p-4">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <RadioTower size={17} className="text-accent" /> Музыкальные источники
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {providers.map((provider) => (
              <div key={provider.id} className="rounded-xl border border-white/10 bg-black/10 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{provider.name}</span>
                  <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] ${provider.readiness === 'available' ? 'bg-emerald-400/10 text-emerald-300' : provider.readiness === 'needs_setup' ? 'bg-amber-400/10 text-amber-300' : 'bg-white/5 text-zinc-400'}`}>
                    {readinessLabel(provider.readiness)}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-5 text-zinc-500">{provider.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-8 border-t border-white/10 pt-6">
        <h2 className="text-lg font-semibold">Дополнительный каталог открытой музыки</h2>
        <p className="mt-1 text-xs text-zinc-500">Ниже остаётся поиск Openverse для независимой музыки с открытыми лицензиями.</p>
      </div>
      <form onSubmit={handleSearch} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <div className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl border border-white/10 bg-panel px-4 py-4 focus-within:border-violet-400/60">
          <Search className="shrink-0 text-zinc-500" size={20} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Название трека или имя автора"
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

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-sky-300/15 bg-sky-300/5 p-3 text-xs leading-5 text-zinc-300">
        <Headphones className="mt-0.5 shrink-0 text-sky-300" size={16} />
        <p>
          Openverse — дополнительный источник независимой музыки. Яндекс Музыка и VK открываются через официальные страницы и ссылки, а для Яндекс Музыки можно сохранить официальный встраиваемый плеер. SoundSpace не извлекает закрытые аудиоссылки и не обходит ограничения сервисов.
        </p>
      </div>

      {error && (
        <div role="alert" className="mt-5 flex items-start gap-2 rounded-xl border border-rose-400/20 bg-rose-400/5 p-4 text-sm text-rose-200">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && !error && (
        <p className="mt-6 rounded-xl border border-white/10 bg-panel p-4 text-sm text-zinc-400">{notice}</p>
      )}

      {loading && (
        <div className="mt-8 flex items-center justify-center gap-3 py-12 text-sm text-zinc-400">
          <LoaderCircle className="animate-spin text-accent" size={20} /> Ищем композиции…
        </div>
      )}

      {!loading && results.length > 0 && (
        <div className="mt-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Результаты поиска</h2>
            <span className="text-xs text-zinc-500">Найдено: {results.length}</span>
          </div>
          <div className="grid gap-3">
            {results.map((track) => {
              const playerTrack = toPlayerTrack(track);
              return (
                <article key={track.id} className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-panel p-4 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-violet-900 to-sky-900">
                      {track.artworkUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={track.artworkUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
                      ) : (
                        <Music2 size={23} className="text-violet-200" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-semibold">{track.title}</h3>
                      <p className="mt-1 truncate text-sm text-zinc-400">{track.artist}{track.album ? ` · ${track.album}` : ''}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-500">
                        <span>{formatDuration(track.durationMs)}</span>
                        <span>{track.filetype ? track.filetype.toUpperCase() : 'Аудио'}</span>
                        <span>Источник: {track.sourceName}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!playerTrack}
                      title={track.playback.kind === 'none' ? track.playback.reason : track.playback.kind === 'external-sdk' ? 'Для этого источника нужен отдельный плеер провайдера.' : undefined}
                      onClick={() => playerTrack && playTrack(playerTrack)}
                      className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-black hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Play size={15} fill="currentColor" /> Слушать
                    </button>
                    <button
                      type="button"
                      disabled={!playerTrack}
                      title={track.playback.kind === 'none' ? track.playback.reason : track.playback.kind === 'external-sdk' ? 'Для этого источника нужен отдельный плеер провайдера.' : undefined}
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
                      title="Сохранить композицию в личную библиотеку"
                      onClick={() => void saveToLibrary(track)}
                      className="inline-flex items-center gap-2 rounded-xl border border-rose-300/20 px-4 py-2.5 text-xs font-semibold text-rose-200 hover:bg-rose-300/10 disabled:cursor-wait disabled:opacity-50"
                    >
                      {savingLibraryTrackId === track.id ? <LoaderCircle size={15} className="animate-spin" /> : <Heart size={15} />}
                      В библиотеку
                    </button>
                    <button
                      type="button"
                      title="Добавить композицию в один из твоих плейлистов"
                      onClick={() => void openPlaylistPicker(track)}
                      className="inline-flex items-center gap-2 rounded-xl border border-violet-300/20 px-4 py-2.5 text-xs font-semibold text-violet-200 hover:bg-violet-300/10"
                    >
                      <ListPlus size={15} /> В плейлист
                    </button>
                  </div>

                  <div className="w-full border-t border-white/10 pt-3 text-xs leading-5 text-zinc-500 sm:w-56 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
                    <p className="font-medium text-zinc-300">Лицензия: {formatLicense(track.license, track.licenseVersion)}</p>
                    {track.playback.kind === 'html-audio' ? (
                      <p className="mt-1 text-emerald-300">HTML Audio · прямая ссылка источника</p>
                    ) : track.playback.kind === 'external-sdk' ? (
                      <p className="mt-1 text-amber-300">Нужен SDK внешнего сервиса</p>
                    ) : (
                      <p className="mt-1 text-amber-300">Только метаданные: {track.playback.reason}</p>
                    )}
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                      {track.licenseUrl && <a href={track.licenseUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-violet-300 hover:text-violet-200">Условия лицензии <ExternalLink size={11} /></a>}
                      {track.landingUrl && <a href={track.landingUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-violet-300 hover:text-violet-200">Страница оригинала <ExternalLink size={11} /></a>}
                    </div>
                    {track.creatorUrl && <a href={track.creatorUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-zinc-400 hover:text-white">Автор: {track.artist} <ExternalLink size={11} /></a>}
                    {track.attribution && <p className="mt-2 line-clamp-3" title={track.attribution}>{track.attribution}</p>}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {!loading && !hasSearched && (
        <div className="mt-10 rounded-3xl border border-dashed border-white/10 bg-panel/50 px-6 py-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-400/10 text-accent">
            <Search size={25} />
          </div>
          <h2 className="mt-4 text-lg font-semibold">Найди свою музыку</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-zinc-500">Локальные файлы доступны сразу. Внешние каталоги подключаются отдельными адаптерами; сейчас тестируется Openverse, а Apple Music и SoundCloud остаются следующими кандидатами.</p>
        </div>
      )}

      <div className="mt-10 border-t border-white/10 pt-5 text-xs leading-5 text-zinc-600">
        SoundSpace не загружает и не хранит аудиофайлы Openverse. Воспроизведение идёт с исходного HTTPS-адреса поставщика. Информация о лицензии берётся из метаданных внешнего каталога и должна проверяться на оригинальной странице.
      </div>

      {playlistPickerTrack && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !savingPlaylistId) setPlaylistPickerTrack(null); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="playlist-picker-title" className="w-full max-w-md rounded-2xl border border-white/10 bg-[#202027] p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 id="playlist-picker-title" className="text-lg font-semibold">Добавить в плейлист</h2>
                <p className="mt-1 truncate text-sm text-zinc-400">{playlistPickerTrack.title} · {playlistPickerTrack.artist}</p>
              </div>
              <button type="button" disabled={Boolean(savingPlaylistId)} onClick={() => setPlaylistPickerTrack(null)} aria-label="Закрыть" className="rounded-lg p-2 text-zinc-400 hover:bg-white/5 hover:text-white"><X size={18}/></button>
            </div>

            {playlistError && <p role="alert" className="mt-4 rounded-xl border border-rose-400/20 bg-rose-400/5 p-3 text-sm text-rose-200">{playlistError}</p>}
            {loadingPlaylists ? (
              <div className="flex items-center justify-center gap-2 py-8 text-sm text-zinc-400"><LoaderCircle size={18} className="animate-spin"/> Загружаем плейлисты…</div>
            ) : userPlaylists.length > 0 ? (
              <div className="mt-4 max-h-72 space-y-2 overflow-y-auto">
                {userPlaylists.map((playlist) => (
                  <button key={playlist.id} type="button" disabled={Boolean(savingPlaylistId)} onClick={() => void addTrackToPlaylist(playlist)} className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/[.03] p-3 text-left hover:bg-white/[.07] disabled:opacity-50">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-400/10 text-accent"><Music2 size={18}/></span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{playlist.name}</span><span className="mt-1 block truncate text-xs text-zinc-500">{playlist.description || 'Плейлист SoundSpace'}</span></span>
                    {savingPlaylistId === playlist.id ? <LoaderCircle size={17} className="animate-spin"/> : <Plus size={17} className="text-accent"/>}
                  </button>
                ))}
              </div>
            ) : !playlistError ? (
              <div className="mt-5 rounded-xl border border-dashed border-white/10 p-5 text-center">
                <p className="text-sm text-zinc-300">У тебя пока нет плейлистов.</p>
                <Link href="/playlists" onClick={() => setPlaylistPickerTrack(null)} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-black"><Plus size={15}/> Создать плейлист</Link>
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
