import { db } from "@/db";
import { tracks } from "@/db/schema";
import { sql, desc, inArray } from "drizzle-orm";
import { ensureCatalog } from "@/lib/catalog";
import { toTrack } from "@/lib/itunes";
import type { ArtistSummary } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Home data: artists, latest releases and a random "featured" selection.
export async function GET() {
  await ensureCatalog();

  const artistRows = await db.execute<{ artist: string; count: number; artwork: string | null }>(sql`
    select artist, count(*)::int as count, min(artwork_url) as artwork
    from tracks
    group by artist
    order by count(*) desc, artist asc
    limit 30
  `);
  const artists: ArtistSummary[] = artistRows.rows.map((r) => ({
    name: r.artist,
    count: Number(r.count),
    artwork: r.artwork,
  }));

  const latest = await db.select().from(tracks).orderBy(desc(tracks.releaseDate), desc(tracks.id)).limit(20);

  const featuredRows = await db.execute<{ id: number }>(sql`
    select id from tracks order by random() limit 30
  `);
  const featuredIds = featuredRows.rows.map((r) => Number(r.id));
  const featured = featuredIds.length
    ? await db.select().from(tracks).where(inArray(tracks.id, featuredIds))
    : [];

  const total = await db.execute<{ count: number }>(sql`select count(*)::int as count from tracks`);

  return Response.json({
    artists,
    latest: latest.map(toTrack),
    featured: featured.map(toTrack),
    total: Number(total.rows[0]?.count ?? 0),
  });
}
