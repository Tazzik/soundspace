-- SoundSpace Personal Beta: saved tracks in the user's private library.
-- Run once in Supabase SQL Editor.

create table if not exists public.user_library (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider_id text not null check (provider_id in ('openverse', 'apple-music', 'soundcloud', 'licensed-partner', 'local')),
  provider_track_id text not null,
  title text not null,
  artist text not null default 'Неизвестный автор',
  album text,
  duration_ms integer check (duration_ms is null or duration_ms >= 0),
  artwork_url text,
  playback_kind text not null check (playback_kind in ('html-audio', 'external-sdk', 'none')),
  playback_url text,
  playback_reason text,
  landing_url text,
  creator_url text,
  license text,
  license_version text,
  license_url text,
  attribution text,
  source_name text not null default 'Unknown',
  filetype text,
  saved_at timestamptz not null default now(),
  constraint user_library_unique_track unique (user_id, provider_id, provider_track_id),
  constraint user_library_https_urls check (
    (artwork_url is null or artwork_url like 'https://%') and
    (playback_url is null or playback_url like 'https://%') and
    (landing_url is null or landing_url like 'https://%') and
    (creator_url is null or creator_url like 'https://%') and
    (license_url is null or license_url like 'https://%')
  ),
  constraint user_library_playback_consistency check (
    (playback_kind = 'html-audio' and playback_url is not null) or
    (playback_kind <> 'html-audio' and playback_url is null)
  )
);

create index if not exists user_library_user_saved_idx
  on public.user_library(user_id, saved_at desc);

alter table public.user_library enable row level security;
revoke all on public.user_library from anon, authenticated;
grant select, insert, delete on public.user_library to authenticated;

drop policy if exists "Users can view their saved tracks" on public.user_library;
create policy "Users can view their saved tracks"
on public.user_library for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "Users can save tracks to their library" on public.user_library;
create policy "Users can save tracks to their library"
on public.user_library for insert to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists "Users can remove tracks from their library" on public.user_library;
create policy "Users can remove tracks from their library"
on public.user_library for delete to authenticated
using (user_id = (select auth.uid()));
