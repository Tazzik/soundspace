-- SoundSpace: allow YouTube as a track source.
-- Run once in Supabase SQL Editor, after the earlier migrations.
-- YouTube tracks are stored as playback_kind = 'external-sdk' with the video id
-- in provider_track_id, so the existing playback_kind constraints already fit.

alter table public.playlist_items
  drop constraint if exists playlist_items_provider_id_check;
alter table public.playlist_items
  add constraint playlist_items_provider_id_check
  check (provider_id in ('openverse', 'apple-music', 'soundcloud', 'licensed-partner', 'local', 'yandex-music', 'vk-music', 'youtube'));

alter table public.user_library
  drop constraint if exists user_library_provider_id_check;
alter table public.user_library
  add constraint user_library_provider_id_check
  check (provider_id in ('openverse', 'apple-music', 'soundcloud', 'licensed-partner', 'local', 'yandex-music', 'vk-music', 'youtube'));
