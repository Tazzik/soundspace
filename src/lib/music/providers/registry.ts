import type { ProviderStatus } from './types';

/**
 * Registry of providers known to SoundSpace.
 * Credentials are checked only on the server and are never returned to clients.
 */
export function getMusicProviderStatuses(): ProviderStatus[] {
  const appleConfigured = Boolean(process.env.APPLE_MUSIC_DEVELOPER_TOKEN);
  const soundCloudConfigured = Boolean(
    process.env.SOUNDCLOUD_CLIENT_ID && process.env.SOUNDCLOUD_CLIENT_SECRET,
  );

  return [
    {
      id: 'local',
      name: 'Локальные файлы',
      readiness: 'available',
      capability: 'local-playback',
      description: 'Воспроизведение файлов, выбранных на этом устройстве. Они не загружаются на сервер и не видны другим пользователям.',
    },
    {
      id: 'openverse',
      name: 'Openverse',
      readiness: 'available',
      capability: 'catalog-and-playback',
      description: 'Поиск открыто лицензированных аудиозаписей. Доступность каталога зависит от внешнего API и исходного хостинга аудио.',
    },
    {
      id: 'apple-music',
      name: 'Apple Music',
      readiness: appleConfigured ? 'needs_setup' : 'planned',
      capability: 'external-sdk',
      description: appleConfigured
        ? 'Developer token задан. Для реального подключения ещё нужны MusicKit JS и авторизация каждого слушателя.'
        : 'Запланирован. Потребуются Apple Developer credentials, MusicKit JS и подписка Apple Music у каждого слушателя.',
    },
    {
      id: 'soundcloud',
      name: 'SoundCloud',
      readiness: soundCloudConfigured ? 'needs_setup' : 'planned',
      capability: 'catalog-and-playback',
      description: soundCloudConfigured
        ? 'Ключи заданы. Перед включением нужно проверить доступ приложения и требования SoundCloud к атрибуции и использованию API.'
        : 'Запланирован. Нужны одобренный API-доступ и проверка разрешённого сценария использования.',
    },
    {
      id: 'licensed-partner',
      name: 'Лицензированный партнёр',
      readiness: 'planned',
      capability: 'catalog-and-playback',
      description: 'Будущий источник популярного коммерческого каталога по договору с поставщиком или правообладателями.',
    },
  ];
}
