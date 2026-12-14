import { db } from "@/db";
import { playlists, playlistTracks, tracks } from "@/db/schema";
import { and, asc, eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { toTrack } from "@/lib/itunes";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

async function getOwned(id: number, userId: number) {
  const [pl] = await db
    .select()
    .from(playlists)
    .where(and(eq(playlists.id, id), eq(playlists.userId, userId)))
    .limit(1);
  return pl ?? null;
}

export async function GET(_req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Нужна авторизация" }, { status: 401 });
  const id = Number((await params).id);
  const pl = await getOwned(id, user.id);
  if (!pl) return Response.json({ error: "Не найдено" }, { status: 404 });

  const rows = await db
    .select({ track: tracks })
    .from(playlistTracks)
    .innerJoin(tracks, eq(playlistTracks.trackId, tracks.id))
    .where(eq(playlistTracks.playlistId, id))
    .orderBy(asc(playlistTracks.position), asc(playlistTracks.id));

  return Response.json({
    playlist: { ...pl, trackCount: rows.length },
    tracks: rows.map((r) => toTrack(r.track)),
  });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Нужна авторизация" }, { status: 401 });
  const id = Number((await params).id);
  await db.delete(playlists).where(and(eq(playlists.id, id), eq(playlists.userId, user.id)));
  return Response.json({ ok: true });
}
