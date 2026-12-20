# SoundSpace

Личный музыкальный веб-сервис для себя и друзей: поиск трека по названию, очередь, библиотека и плейлисты. Звук идёт из официального встроенного плеера YouTube, а плеер живёт в корневом layout и не прерывается при переходах между страницами.

## Стек

Next.js 15 (App Router), TypeScript, Tailwind CSS, Supabase (Auth + Postgres с RLS).

## Что работает

- Регистрация и вход (Supabase Auth)
- Поиск по названию через YouTube Data API
- Постоянный плеер: очередь, перемотка, громкость, shuffle, repeat, автопереход к следующему треку
- Локальные аудиофайлы (только на своём устройстве)
- Личная библиотека и личные плейлисты
- Запасной импорт ссылок Яндекс Музыки и VK

## Что в планах

- Совместные плейлисты по invite-ссылке с обновлениями в реальном времени
- Общая синхронизация воспроизведения

## Запуск

Нужен Node.js 20.9 или новее.

```bash
cp .env.example .env.local   # заполни значения
npm install
npm run dev
```

### Переменные окружения

| Переменная | Где взять |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | там же (publishable/anon key) |
| `YOUTUBE_API_KEY` | Google Cloud Console → включить YouTube Data API v3 → Credentials → API key |

`YOUTUBE_API_KEY` используется только на сервере. Не добавляй к нему префикс `NEXT_PUBLIC_`. Не кладите `service_role` key Supabase в клиентский код.

### Миграции базы

Выполни в Supabase → SQL Editor по порядку:

1. `supabase/migrations/202612180001_profiles.sql`
2. `supabase/migrations/202612190001_playlists.sql`
3. `supabase/migrations/202612200001_user_library.sql`
4. `supabase/migrations/202612200002_provider_links.sql`
5. `supabase/migrations/202612210001_youtube_provider.sql`

## Ограничения YouTube

- Бесплатная квота API по умолчанию — 10 000 единиц в сутки. Один поиск стоит около 101 единицы, то есть примерно 100 поисков в день на всех. Повторные запросы кэшируются на сервере на 10 минут.
- Некоторые видео запрещают встраивание: такие треки в поиске скрываются.
- Видео должно оставаться на экране, пока играет трек: так требуют правила YouTube.
- На телефоне звук обычно останавливается при блокировке экрана.
