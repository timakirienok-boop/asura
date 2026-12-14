import { db } from "@/db";
import { tracks } from "@/db/schema";
import { sql } from "drizzle-orm";
import { searchItunesSongs, upsertTracks, type TrackInput } from "@/lib/itunes";

// Artists that are pre-loaded into the catalog on first launch.
// Note: "Estekid" is listed on Apple Music as "EsDeeKid".
export const SEED_ARTISTS = [
  "Yeat",
  "Juice WRLD",
  "EsDeeKid",
  "Kodak Black",
  "Ken Carson",
  "Playboi Carti",
  "Lil Uzi Vert",
  "Travis Scott",
  "Destroy Lonely",
  "Lil Peep",
  "Gunna",
  "Don Toliver",
  "Future",
  "Metro Boomin",
  "Drake",
  "Lil Yachty",
  "Trippie Redd",
  "XXXTENTACION",
  "Post Malone",
  "The Weeknd",
  "Ghostemane",
  "Lil Tecca",
  "Central Cee",
];

let syncPromise: Promise<number> | null = null;

// Pulls songs for every seed artist from iTunes and stores them in PostgreSQL.
export function syncCatalog(): Promise<number> {
  if (!syncPromise) {
    syncPromise = (async () => {
      const artists = Array.from(new Set(SEED_ARTISTS));
      const batches = await Promise.all(
        artists.map(async (name) => {
          try {
            const songs = await searchItunesSongs(name, 200, true);
            const target = name.toLowerCase();
            return songs.filter((s: TrackInput) => s.artist.toLowerCase().includes(target));
          } catch {
            return [] as TrackInput[];
          }
        }),
      );
      const all = batches.flat();
      await upsertTracks(all);
      return all.length;
    })().finally(() => {
      // allow re-sync later if needed
      setTimeout(() => (syncPromise = null), 60_000);
    });
  }
  return syncPromise;
}

export async function ensureCatalog() {
  const [row] = await db.select({ count: sql<number>`count(*)::int` }).from(tracks);
  if (!row || row.count < 200) {
    await syncCatalog();
  }
}
