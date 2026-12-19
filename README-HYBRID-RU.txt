SoundSpace — Hybrid Music Providers 0.4

Назначение
- Вводит единые типы музыкальных источников и результатов поиска.
- Выносит Openverse в отдельный адаптер.
- Добавляет endpoint GET /api/catalog/providers со статусами интеграций.
- Улучшает диагностику Openverse: timeout, 429, 5xx и пустая выдача различаются.
- Отделяет наличие метаданных от возможности воспроизведения.
- Не меняет PlayerProvider, авторизацию или схему Supabase.

Установка
1. Сохранить текущие изменения Git:
   git add .
   git commit -m "Save working SoundSpace player"
   git push origin main
2. Загрузить ZIP в корень проекта рядом с package.json.
3. Остановить dev-сервер: Ctrl+C.
4. Выполнить: unzip -o soundspace-hybrid-patch.zip
5. Запустить: npm run dev
6. Открыть /search.

Новые файлы
- src/lib/music/providers/types.ts
- src/lib/music/providers/registry.ts
- src/lib/music/providers/openverse.ts
- src/app/api/catalog/providers/route.ts

Заменяемые файлы
- src/app/api/catalog/search/route.ts
- src/app/search/page.tsx

Переменные окружения
- Новые переменные пока не нужны.
- Не добавляйте Apple Music или SoundCloud секреты в NEXT_PUBLIC_*.
- Будущие серверные переменные: APPLE_MUSIC_DEVELOPER_TOKEN, SOUNDCLOUD_CLIENT_ID, SOUNDCLOUD_CLIENT_SECRET. Их наличие само по себе не означает, что интеграция уже разрешена или работает.

Важные ограничения
- Apple MusicKit требует developer token, MusicKit JS и пользовательскую авторизацию; аудио должно воспроизводиться средствами Apple MusicKit, а не как прямой MP3 URL.
- SoundCloud API требует зарегистрированного приложения и соблюдения API Terms/атрибуции. Этот патч не реализует SoundCloud и не делает вид, что он подключён.
- Openverse поиск и исходные аудиохостинги могут временно не работать. Ошибка провайдера больше не должна отображаться как «ничего не найдено».
- Результаты Openverse могут отображаться как metadata-only, если нет валидного прямого HTTPS URL, страницы оригинала, ссылки на лицензию или подходящей лицензии.
- Наличие записи в Openverse не является самостоятельной юридической проверкой лицензии.
- Плеер и его очередь остаются основанными на HTMLAudioElement. Будущий Apple MusicKit потребует отдельного playback adapter, потому что он управляет воспроизведением через собственный SDK.
