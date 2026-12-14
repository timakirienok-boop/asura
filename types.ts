// Shared client/server types (no server-only imports here).

export type Track = {
  id: number;
  externalId: string;
  title: string;
  artist: string;
  album: string | null;
  artworkUrl: string | null;
  previewUrl: string;
  durationMs: number | null;
  genre: string | null;
  sourceUrl: string | null;
};

export type ArtistSummary = {
  name: string;
  artwork: string | null;
  count: number;
};

export type PublicUser = {
  id: number;
  email: string;
  name: string | null;
};

export type PlaylistSummary = {
  id: number;
  name: string;
  description: string | null;
  coverUrl: string | null;
  sourceUrl: string | null;
  trackCount: number;
};
