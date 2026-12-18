'use client';

import { useRef, useState, type ChangeEvent } from 'react';
import { FileAudio, Upload } from 'lucide-react';
import { usePlayer } from './player-provider';

export function LocalAudioImporter() {
  const inputRef = useRef<HTMLInputElement>(null);
  const { importLocalFiles } = usePlayer();
  const [message, setMessage] = useState('');

  function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = event.currentTarget.files;
    if (!files || files.length === 0) return;
    const count = importLocalFiles(files);
    setMessage(count > 0
      ? count === 1
        ? 'Файл добавлен. Воспроизведение начнётся в плеере внизу страницы.'
        : `Добавлено файлов: ${count}. Первый уже отправлен в плеер, остальные — в очередь.`
      : 'Не удалось добавить файлы. Проверь формат аудио.');
    event.currentTarget.value = '';
  }

  return (
    <div className="rounded-2xl border border-violet-400/20 bg-violet-400/5 p-5">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-violet-400/10 p-3 text-violet-300"><FileAudio size={22} /></div>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold">Проверить настоящий плеер</h3>
          <p className="mt-1 text-sm leading-5 text-zinc-400">
            Выбери один или несколько аудиофайлов со своего компьютера. Они будут воспроизводиться прямо в браузере.
          </p>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-black transition hover:opacity-90"
          >
            <Upload size={17} /> Выбрать аудиофайлы
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.ogg,.oga,.m4a,.aac,.flac,.opus,.webm"
            multiple
            onChange={handleFiles}
            className="hidden"
          />
          {message && <p role="status" className="mt-3 text-sm text-emerald-300">{message}</p>}
        </div>
      </div>
      <p className="mt-4 border-t border-white/10 pt-3 text-xs leading-5 text-zinc-500">
        Важно: это локальный тест. Файлы не загружаются в SoundSpace, не сохраняются в облаке и не будут доступны друзьям. После закрытия вкладки их нужно выбрать снова.
      </p>
    </div>
  );
}
