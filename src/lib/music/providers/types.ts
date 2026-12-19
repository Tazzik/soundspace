export type MusicProviderId =
  | 'local'
  | 'openverse'
  | 'apple-music'
  | 'soundcloud'
  | 'licensed-partner';

export type ProviderReadiness =
  | 'available'
  | 'needs_setup'
  | 'planned'
  | 'degraded';

export type ProviderStatus = {
  id: MusicProviderId;
  name: string;
  readiness: ProviderReadiness;
  capability: 'local-playback' | 'catalog-and-playback' | 'catalog-only' | 'external-sdk';
  description: string;
};

export type CatalogPlayback =
  | { kind: 'html-audio'; url: string }
  | { kind: 'external-sdk'; providerTrackId: string }
  | { kind: 'none'; reason: string };

export type CatalogTrack = {
  id: string;
  providerId: MusicProviderId;
  providerTrackId: string;
  title: string;
  artist: string;
  album: string | null;
  durationMs: number | null;
  artworkUrl: string | null;
  playback: CatalogPlayback;
  landingUrl: string | null;
  creatorUrl: string | null;
  license: string | null;
  licenseVersion: string | null;
  licenseUrl: string | null;
  attribution: string | null;
  sourceName: string;
  filetype: string | null;
};

export type ProviderSearchResult = {
  providerId: MusicProviderId;
  results: CatalogTrack[];
  resultCount: number;
  page: number;
  pageCount: number;
};

export interface MusicCatalogProvider {
  readonly id: MusicProviderId;
  search(query: string, page?: number): Promise<ProviderSearchResult>;
}

export class ProviderUnavailableError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly providerId: MusicProviderId,
  ) {
    super(message);
    this.name = 'ProviderUnavailableError';
  }
}
