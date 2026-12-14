import { db } from "@/db";
import { tracks } from "@/db/schema";
import { ilike, or, desc } from "drizzle-orm";
import { searchItunesSongs, upsertTracks, toTrack } from "@/lib/itunes";
import type { ArtistSummary, Track } from "@/lib/types";

export const dynamic = "force-dynamic";

// Combined search: local catalog (PostgreSQL) + live Apple catalog (iTunes) merged and stored.
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 100);
  if (q.length < 2) return Response.json({ tracks: [], artists: [] });

  const pattern = `%${q.replace(/[%_]/g, "\\$&")}%`;
  const local = await db
    .select()
    .from(tracks)
    .where(or(ilike(tracks.title, pattern), ilike(tracks.artist, pattern), ilike(tracks.album, pattern)))
    .orderBy(desc(tracks.id))
    .limit(30);

  let live: Track[] = [];
  try {
    const inputs = await searchItunesSongs(q, 30);
    live = await upsertTracks(inputs);
  } catch (e) {
    console.error("[search] live search failed", e);
  }

  const seen = new Set<number>();
  const merged: Track[] = [];
  for (const t of [...live, ...local.map(toTrack)]) {
    if (!seen.has(t.id)) {
      seen.add(t.id);
      merged.push(t);
    }
  }

  const artistMap = new Map<string, ArtistSummary>();
  for (const t of merged) {
    const existing = artistMap.get(t.artist);
    if (existing) existing.count += 1;
    else artistMap.set(t.artist, { name: t.artist, artwork: t.artworkUrl, count: 1 });
  }
  const artists = Array.from(artistMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  return Response.json({ tracks: merged.slice(0, 40), artists });
}
