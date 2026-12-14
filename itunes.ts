import { db } from "@/db";
import { tracks } from "@/db/schema";
import { inArray } from "drizzle-orm";
import type { Track } from "@/lib/types";

// Apple iTunes Search API: free, no key required. Returns 30s previews (real audio).
type ItunesResult = {
  wrapperType?: string;
  kind?: string;
  artistName?: string;
  collectionName?: string;
  trackName?: string;
  trackId?: number;
  trackViewUrl?: string;
  artworkUrl100?: string;
  previewUrl?: string;
  trackTimeMillis?: number;
  primaryGenreName?: string;
  releaseDate?: string;
};

export type TrackInput = {
  externalId: string;
  title: string;
  artist: string;
  album: string | null;
  artworkUrl: string | null;
  previewUrl: string;
  durationMs: number | null;
  genre: string | null;
  releaseDate: string | null;
  sourceUrl: string | null;
  source: string;
};

const cache = new Map<string, { at: number; data: unknown }>();
const TTL = 10 * 60 * 1000;

async function cachedJson(url: string): Promise<any> {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  const res = await fetch(url, { headers: { "User-Agent": "Waveline/1.0" } });
  if (!res.ok) throw new Error(`iTunes API ${res.status}`);
  const data = await res.json();
  cache.set(url, { at: Date.now(), data });
  return data;
}

function hiRes(url?: string | null) {
  if (!url) return null;
  return url.replace(/\/\d+x\d+bb\./, "/600x600bb.");
}

function toInput(r: ItunesResult): TrackInput | null {
  if (!r.previewUrl || !r.trackId || !r.trackName || !r.artistName) return null;
  return {
    externalId: `itunes:${r.trackId}`,
    title: r.trackName,
    artist: r.artistName,
    album: r.collectionName ?? null,
    artworkUrl: hiRes(r.artworkUrl100),
    previewUrl: r.previewUrl,
    durationMs: r.trackTimeMillis ?? null,
    genre: r.primaryGenreName ?? null,
    releaseDate: r.releaseDate ?? null,
    sourceUrl: r.trackViewUrl ?? null,
    source: "itunes",
  };
}

export async function searchItunesSongs(term: string, limit = 50, byArtist = false): Promise<TrackInput[]> {
  const params = new URLSearchParams({
    term,
    entity: "song",
    limit: String(limit),
    country: "US",
  });
  if (byArtist) params.set("attribute", "artistTerm");
  const data = await cachedJson(`https://itunes.apple.com/search?${params.toString()}`);
  return (data.results as ItunesResult[])
    .map(toInput)
    .filter((x): x is TrackInput => Boolean(x));
}

export async function lookupItunes(id: string, entity: "song" | "album" = "song"): Promise<{ collection: ItunesResult | null; songs: TrackInput[] }> {
  const data = await cachedJson(`https://itunes.apple.com/lookup?id=${encodeURIComponent(id)}&entity=${entity}&limit=200&country=US`);
  const results = data.results as ItunesResult[];
  const collection = results.find((r) => r.wrapperType === "collection") ?? null;
  const songs = results
    .filter((r) => r.wrapperType === "track" && r.kind === "song")
    .map(toInput)
    .filter((x): x is TrackInput => Boolean(x));
  return { collection, songs };
}

// Inserts tracks (ignoring duplicates) and returns DB rows in the order of inputs.
export async function upsertTracks(inputs: TrackInput[]): Promise<Track[]> {
  if (inputs.length === 0) return [];
  const unique = Array.from(new Map(inputs.map((i) => [i.externalId, i])).values());
  for (let i = 0; i < unique.length; i += 200) {
    await db.insert(tracks).values(unique.slice(i, i + 200)).onConflictDoNothing({ target: tracks.externalId });
  }
  const rows = await db
    .select()
    .from(tracks)
    .where(inArray(tracks.externalId, unique.map((u) => u.externalId)));
  const byExt = new Map(rows.map((r) => [r.externalId, r]));
  return inputs
    .map((i) => byExt.get(i.externalId))
    .filter((r): r is NonNullable<typeof r> => Boolean(r))
    .map(toTrack);
}

type DbTrack = typeof tracks.$inferSelect;

export function toTrack(r: DbTrack): Track {
  return {
    id: r.id,
    externalId: r.externalId,
    title: r.title,
    artist: r.artist,
    album: r.album,
    artworkUrl: r.artworkUrl,
    previewUrl: r.previewUrl,
    durationMs: r.durationMs,
    genre: r.genre,
    sourceUrl: r.sourceUrl,
  };
}
