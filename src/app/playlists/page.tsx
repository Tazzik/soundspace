'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, ListMusic, LoaderCircle, Plus, Trash2 } from 'lucide-react';

type Playlist = {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
};

export default function PlaylistsPage() {
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadPlaylists = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/playlists', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Не удалось загрузить плейлисты.');
      setPlaylists(data.playlists ?? []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Ошибка загрузки плейлистов.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadPlaylists(); }, [loadPlaylists]);

  async function createPlaylist(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch('/api/playlists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, description }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Не удалось создать плейлист.');
      setPlaylists((current) => [data.playlist, ...current]);
      setName('');
      setDescription('');
      setNotice(`Плейлист «${data.playlist.name}» создан.`);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Ошибка создания плейлиста.');
    } finally {
      setSaving(false);
    }
  }

  async function deletePlaylist(playlist: Playlist) {
    if (!window.confirm(`Удалить плейлист «${playlist.name}» вместе с его содержимым?`)) return;
    setError(null);
    try {
      const response = await fetch(`/api/playlists/${playlist.id}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Не удалось удалить плейлист.');
      setPlaylists((current) => current.filter((item) => item.id !== playlist.id));
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Ошибка удаления плейлиста.');
    }
  }

  return (
    <section className="mx-auto max-w-5xl">
      <p className="text-xs font-semibold uppercase tracking-[.25em] text-accent">Твоя коллекция</p>
      <h1 className="mt-2 text-3xl font-bold md:text-4xl">Плейлисты</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">Создавай подборки и добавляй в них композиции из музыкального каталога SoundSpace.</p>

      <form onSubmit={createPlaylist} className="mt-6 rounded-2xl border border-white/10 bg-panel p-4">
        <div className="mb-3 flex items-center gap-2 font-semibold"><Plus size={18} className="text-accent"/> Создать плейлист</div>
        <label className="mb-1 block text-xs text-zinc-400" htmlFor="playlist-name">Название</label>
        <input id="playlist-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} required placeholder="Например, Музыка для вечера" className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm outline-none focus:border-violet-400/60" />
        <label className="mb-1 mt-3 block text-xs text-zinc-400" htmlFor="playlist-description">Описание (необязательно)</label>
        <input id="playlist-description" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} placeholder="Коротко о подборке" className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm outline-none focus:border-violet-400/60" />
        <button disabled={saving || !name.trim()} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-black disabled:opacity-50">
          {saving ? <LoaderCircle size={16} className="animate-spin"/> : <Plus size={16}/>} Создать
        </button>
      </form>

      {error && <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-rose-400/20 bg-rose-400/5 p-4 text-sm text-rose-200"><AlertCircle size={17} className="mt-0.5 shrink-0"/>{error}</div>}
      {notice && <p role="status" className="mt-4 rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-3 text-sm text-emerald-200">{notice}</p>}

      <div className="mt-8 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Мои подборки</h2>
        <span className="text-xs text-zinc-500">{playlists.length}</span>
      </div>
      {loading ? (
        <div className="mt-6 flex items-center justify-center gap-2 py-10 text-sm text-zinc-400"><LoaderCircle className="animate-spin" size={18}/> Загружаем плейлисты…</div>
      ) : playlists.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-white/15 p-8 text-center">
          <ListMusic className="mx-auto text-zinc-600" size={32}/>
          <h3 className="mt-4 font-semibold">Пока нет плейлистов</h3>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-5 text-zinc-500">Создай первую подборку здесь или добавь композицию в новый плейлист из поиска.</p>
        </div>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {playlists.map((playlist) => (
            <article key={playlist.id} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-panel p-4">
              <Link href={`/playlists/${playlist.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-violet-400/10 text-accent"><ListMusic size={22}/></div>
                <div className="min-w-0"><h3 className="truncate font-semibold">{playlist.name}</h3><p className="mt-1 truncate text-xs text-zinc-500">{playlist.description || 'Плейлист SoundSpace'}</p></div>
              </Link>
              <button type="button" onClick={() => void deletePlaylist(playlist)} title="Удалить плейлист" aria-label={`Удалить ${playlist.name}`} className="rounded-lg p-2 text-zinc-500 hover:bg-white/5 hover:text-rose-300"><Trash2 size={17}/></button>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
