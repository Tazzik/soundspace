-- SoundSpace beta: personal playlists and catalog-backed playlist items.
-- Run once in Supabase SQL Editor.

create table if not exists public.playlists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  description text null check (description is null or char_length(description) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.playlist_items (
  id uuid primary key default gen_random_uuid(),
  playlist_id uuid not null references public.playlists(id) on delete cascade,
  provider_id text not null check (provider_id in ('openverse', 'apple-music', 'soundcloud', 'licensed-partner', 'local')),
  provider_track_id text not null,
  title text not null,
  artist text not null default 'Неизвестный исполнитель',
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
  position bigint not null default 0,
  added_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint playlist_items_unique_track unique (playlist_id, provider_id, provider_track_id),
  constraint playlist_items_https_urls check (
    (artwork_url is null or artwork_url like 'https://%') and
    (playback_url is null or playback_url like 'https://%') and
    (landing_url is null or landing_url like 'https://%') and
    (creator_url is null or creator_url like 'https://%') and
    (license_url is null or license_url like 'https://%')
  ),
  constraint playlist_items_playback_consistency check (
    (playback_kind = 'html-audio' and playback_url is not null) or
    (playback_kind <> 'html-audio' and playback_url is null)
  )
);

create index if not exists playlists_owner_created_idx
  on public.playlists(owner_id, created_at desc);

create index if not exists playlist_items_playlist_position_idx
  on public.playlist_items(playlist_id, position, created_at);

alter table public.playlists enable row level security;
alter table public.playlist_items enable row level security;

revoke all on public.playlists from anon, authenticated;
revoke all on public.playlist_items from anon, authenticated;
grant select, insert, update, delete on public.playlists to authenticated;
grant select, insert, update, delete on public.playlist_items to authenticated;

drop policy if exists "Owners can view their playlists" on public.playlists;
create policy "Owners can view their playlists"
on public.playlists for select to authenticated
using (owner_id = (select auth.uid()));

drop policy if exists "Owners can create their playlists" on public.playlists;
create policy "Owners can create their playlists"
on public.playlists for insert to authenticated
with check (owner_id = (select auth.uid()));

drop policy if exists "Owners can update their playlists" on public.playlists;
create policy "Owners can update their playlists"
on public.playlists for update to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

drop policy if exists "Owners can delete their playlists" on public.playlists;
create policy "Owners can delete their playlists"
on public.playlists for delete to authenticated
using (owner_id = (select auth.uid()));

drop policy if exists "Owners can view playlist items" on public.playlist_items;
create policy "Owners can view playlist items"
on public.playlist_items for select to authenticated
using (
  exists (
    select 1 from public.playlists p
    where p.id = playlist_items.playlist_id
      and p.owner_id = (select auth.uid())
  )
);

drop policy if exists "Owners can add playlist items" on public.playlist_items;
create policy "Owners can add playlist items"
on public.playlist_items for insert to authenticated
with check (
  added_by = (select auth.uid()) and
  exists (
    select 1 from public.playlists p
    where p.id = playlist_items.playlist_id
      and p.owner_id = (select auth.uid())
  )
);

drop policy if exists "Owners can update playlist items" on public.playlist_items;
create policy "Owners can update playlist items"
on public.playlist_items for update to authenticated
using (
  exists (
    select 1 from public.playlists p
    where p.id = playlist_items.playlist_id
      and p.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.playlists p
    where p.id = playlist_items.playlist_id
      and p.owner_id = (select auth.uid())
  )
);

drop policy if exists "Owners can remove playlist items" on public.playlist_items;
create policy "Owners can remove playlist items"
on public.playlist_items for delete to authenticated
using (
  exists (
    select 1 from public.playlists p
    where p.id = playlist_items.playlist_id
      and p.owner_id = (select auth.uid())
  )
);
