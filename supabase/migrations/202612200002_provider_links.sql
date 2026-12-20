-- SoundSpace Personal Beta: provider link imports.
-- Run after 202612190001_playlists.sql and 202612200001_user_library.sql.

alter table public.playlist_items
  add column if not exists embed_url text;

alter table public.user_library
  add column if not exists embed_url text;

-- Permit provider references without allowing arbitrary providers.
alter table public.playlist_items
  drop constraint if exists playlist_items_provider_id_check;
alter table public.playlist_items
  add constraint playlist_items_provider_id_check
  check (provider_id in ('openverse', 'apple-music', 'soundcloud', 'licensed-partner', 'local', 'yandex-music', 'vk-music'));

alter table public.user_library
  drop constraint if exists user_library_provider_id_check;
alter table public.user_library
  add constraint user_library_provider_id_check
  check (provider_id in ('openverse', 'apple-music', 'soundcloud', 'licensed-partner', 'local', 'yandex-music', 'vk-music'));

-- External embeds are distinct from direct HTML audio and SDK playback.
alter table public.playlist_items
  drop constraint if exists playlist_items_playback_kind_check;
alter table public.playlist_items
  add constraint playlist_items_playback_kind_check
  check (playback_kind in ('html-audio', 'external-sdk', 'external-embed', 'none'));

alter table public.user_library
  drop constraint if exists user_library_playback_kind_check;
alter table public.user_library
  add constraint user_library_playback_kind_check
  check (playback_kind in ('html-audio', 'external-sdk', 'external-embed', 'none'));

alter table public.playlist_items
  drop constraint if exists playlist_items_playback_consistency;
alter table public.playlist_items
  add constraint playlist_items_playback_consistency
  check (
    (playback_kind = 'html-audio' and playback_url is not null and embed_url is null)
    or (playback_kind = 'external-embed' and playback_url is null and embed_url is not null)
    or (playback_kind in ('external-sdk', 'none') and playback_url is null and embed_url is null)
  );

alter table public.user_library
  drop constraint if exists user_library_playback_consistency;
alter table public.user_library
  add constraint user_library_playback_consistency
  check (
    (playback_kind = 'html-audio' and playback_url is not null and embed_url is null)
    or (playback_kind = 'external-embed' and playback_url is null and embed_url is not null)
    or (playback_kind in ('external-sdk', 'none') and playback_url is null and embed_url is null)
  );

alter table public.playlist_items
  drop constraint if exists playlist_items_https_urls;
alter table public.playlist_items
  add constraint playlist_items_https_urls
  check (
    (artwork_url is null or artwork_url like 'https://%') and
    (playback_url is null or playback_url like 'https://%') and
    (embed_url is null or embed_url like 'https://%') and
    (landing_url is null or landing_url like 'https://%') and
    (creator_url is null or creator_url like 'https://%') and
    (license_url is null or license_url like 'https://%')
  );

alter table public.user_library
  drop constraint if exists user_library_https_urls;
alter table public.user_library
  add constraint user_library_https_urls
  check (
    (artwork_url is null or artwork_url like 'https://%') and
    (playback_url is null or playback_url like 'https://%') and
    (embed_url is null or embed_url like 'https://%') and
    (landing_url is null or landing_url like 'https://%') and
    (creator_url is null or creator_url like 'https://%') and
    (license_url is null or license_url like 'https://%')
  );
