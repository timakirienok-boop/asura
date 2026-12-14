import { db } from "@/db";
import { tracks } from "@/db/schema";
import { sql } from "drizzle-orm";
import { searchItunesSongs, upsertTracks, toTrack } from "@/lib/itunes";

export const dynamic = "force-dynamic";

// Artist page: all known songs of the artist, topped up live from iTunes when the catalog is thin.
export async function GET(req: Request) {
  const name = (new URL(req.url).searchParams.get("name") ?? "").trim().slice(0, 100);
  if (!name) return Response.json({ error: "name required" }, { status: 400 });

  let rows = await db
    .select()
    .from(tracks)
    .where(sql`lower(${tracks.artist}) = lower(${name})`)
    .limit(200);

  if (rows.length < 10) {
    try {
      const inputs = await searchItunesSongs(name, 200, true);
      const match = inputs.filter((i) => i.artist.toLowerCase() === name.toLowerCase());
      await upsertTracks(match);
      rows = await db
        .select()
        .from(tracks)
        .where(sql`lower(${tracks.artist}) = lower(${name})`)
        .limit(200);
    } catch (e) {
      console.error("[artist] live lookup failed", e);
    }
  }

  const artwork = rows.find((r) => r.artworkUrl)?.artworkUrl ?? null;
  return Response.json({
    name: rows[0]?.artist ?? name,
    artwork,
    tracks: rows.map(toTrack),
  });
}
