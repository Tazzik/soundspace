'use client';

import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Link2, LoaderCircle, Music2, Plus, Search } from 'lucide-react';

type Playlist = { id: string; name: string; description: string | null };

type ImportPayload = {
  url: string;
  title: string;
  artist: string;
  album?: string;
};

export default function ProviderLinkImporter() {
  const [query, setQuery] = useState('');
  const [sourceInput, setSourceInput] = useState('');
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [album, setAlbum] = useState('');
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [playlistId, setPlaylistId] = useState('');
  const [loadingPlaylists, setLoadingPlaylists] = useState(true);
  const [savingTo, setSavingTo] = useState<'library' | 'playlist' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/playlists', { cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Не удалось загрузить плейлисты.');
        if (!cancelled) setPlaylists(data.playlists ?? []);
      })
      .catch((loadError) => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'Не удалось загрузить плейлисты.');
      })
      .finally(() => { if (!cancelled) setLoadingPlaylists(false); });
    return () => { cancelled = true; };
  }, []);

  const yandexSearchUrl = useMemo(() => {
    const value = query.trim();
    return value ? `https://music.yandex.ru/search?text=${encodeURIComponent(value)}` : 'https://music.yandex.ru/';
  }, [query]);

  const vkSearchUrl = 'https://vk.com/audio';

  function buildPayload(): ImportPayload | null {
    if (!sourceInput.trim()) {
      setError('Вставь ссылку на трек или HTML-код плеера.');
      return null;
    }
    if (!title.trim() || !artist.trim()) {
      setError('Укажи название композиции и исполнителя.');
      return null;
    }
    return { url: sourceInput.trim(), title: title.trim(), artist: artist.trim(), album: album.trim() || undefined };
  }

  async function saveToLibrary() {
    const payload = buildPayload();
    if (!payload) return;
    setSavingTo('library');
    setError(null);
    setNotice(null);
    try {
      const response = await fetch('/api/library/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Не удалось сохранить композицию.');
      setNotice(data.alreadySaved ? 'Эта композиция уже есть в библиотеке.' : `«${title.trim()}» сохранена в библиотеке.`);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Не удалось сохранить композицию.');
    } finally {
      setSavingTo(null);
    }
  }

  async function addToPlaylist() {
    const payload = buildPayload();
    if (!payload) return;
    if (!playlistId) {
      setError('Сначала выбери плейлист.');
      return;
    }
    setSavingTo('playlist');
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/playlists/${playlistId}/tracks/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Не удалось добавить композицию в плейлист.');
      const selected = playlists.find((playlist) => playlist.id === playlistId);
      setNotice(`«${title.trim()}» добавлена в «${selected?.name ?? 'плейлист'}».`);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Не удалось добавить композицию.');
    } finally {
      setSavingTo(null);
    }
  }

  return (
    <section className="mt-6 rounded-3xl border border-violet-300/15 bg-panel p-5 sm:p-6">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.2em] text-accent">
        <Music2 size={16}/> Поиск в твоих музыкальных сервисах
      </div>
      <h2 className="mt-2 text-xl font-bold">Найди любую знакомую композицию</h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-400">
        Введи название и открой поиск Яндекс Музыки или VK. После выбора трека скопируй ссылку: в Яндекс Музыке лучше выбрать «Поделиться → HTML-код», а во VK — «Скопировать ссылку».
      </p>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <div className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-white/10 bg-black/10 px-3 py-3">
          <Search size={17} className="shrink-0 text-zinc-500"/>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Например: Miyagi — Captain" className="w-full bg-transparent text-sm outline-none placeholder:text-zinc-600" />
        </div>
        <a href={yandexSearchUrl} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-black">
          Яндекс Музыка <ExternalLink size={15}/>
        </a>
        <a href={vkSearchUrl} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm font-semibold text-zinc-100 hover:bg-white/5">
          VK Музыка <ExternalLink size={15}/>
        </a>
      </div>

      <div className="mt-5 border-t border-white/10 pt-5">
        <div className="flex items-center gap-2 text-sm font-semibold"><Link2 size={16} className="text-accent"/> Добавить выбранную композицию в SoundSpace</div>
        <p className="mt-2 text-xs leading-5 text-zinc-500">
          Вставь ссылку на отдельный трек или HTML-код официального плеера Яндекс Музыки. Для VK вставь ссылку на аудиозапись. Название и исполнитель указываются вручную, потому что SoundSpace не извлекает чужие аудиофайлы или закрытые данные аккаунта.
        </p>

        <label className="mt-4 block text-xs font-medium text-zinc-300">Ссылка или HTML-код</label>
        <textarea value={sourceInput} onChange={(event) => setSourceInput(event.target.value)} rows={3} maxLength={4000} placeholder="https://music.yandex.ru/album/.../track/... или вставь HTML-код iframe" className="mt-2 w-full resize-y rounded-xl border border-white/10 bg-black/10 px-3 py-3 text-sm outline-none placeholder:text-zinc-600 focus:border-violet-400/50" />

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-zinc-300">Название композиции</label>
            <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} placeholder="Например, Captain" className="mt-2 w-full rounded-xl border border-white/10 bg-black/10 px-3 py-3 text-sm outline-none placeholder:text-zinc-600 focus:border-violet-400/50" />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-300">Исполнитель</label>
            <input value={artist} onChange={(event) => setArtist(event.target.value)} maxLength={160} placeholder="Например, Miyagi" className="mt-2 w-full rounded-xl border border-white/10 bg-black/10 px-3 py-3 text-sm outline-none placeholder:text-zinc-600 focus:border-violet-400/50" />
          </div>
        </div>
        <div className="mt-3">
          <label className="block text-xs font-medium text-zinc-300">Альбом (необязательно)</label>
          <input value={album} onChange={(event) => setAlbum(event.target.value)} maxLength={160} placeholder="Название альбома" className="mt-2 w-full rounded-xl border border-white/10 bg-black/10 px-3 py-3 text-sm outline-none placeholder:text-zinc-600 focus:border-violet-400/50" />
        </div>
        <div className="mt-3">
          <label className="block text-xs font-medium text-zinc-300">Плейлист</label>
          <select value={playlistId} onChange={(event) => setPlaylistId(event.target.value)} disabled={loadingPlaylists} className="mt-2 w-full rounded-xl border border-white/10 bg-[#18181f] px-3 py-3 text-sm text-zinc-100 outline-none">
            <option value="">Выбери плейлист для добавления</option>
            {playlists.map((playlist) => <option key={playlist.id} value={playlist.id}>{playlist.name}</option>)}
          </select>
          {!loadingPlaylists && playlists.length === 0 && <p className="mt-2 text-xs text-zinc-500">Сначала создай плейлист в разделе «Плейлисты».</p>}
        </div>

        {error && <p role="alert" className="mt-4 rounded-xl border border-rose-400/20 bg-rose-400/5 p-3 text-sm text-rose-200">{error}</p>}
        {notice && <p role="status" className="mt-4 rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-3 text-sm text-emerald-200">{notice}</p>}

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <button type="button" onClick={() => void addToPlaylist()} disabled={savingTo !== null || loadingPlaylists || !playlists.length} className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-black disabled:opacity-50">
            {savingTo === 'playlist' ? <LoaderCircle size={16} className="animate-spin"/> : <Plus size={16}/>} Добавить в плейлист
          </button>
          <button type="button" onClick={() => void saveToLibrary()} disabled={savingTo !== null} className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm font-medium text-zinc-100 hover:bg-white/5 disabled:opacity-50">
            {savingTo === 'library' ? <LoaderCircle size={16} className="animate-spin"/> : <Music2 size={16}/>} Сохранить в библиотеку
          </button>
        </div>
      </div>
    </section>
  );
}
