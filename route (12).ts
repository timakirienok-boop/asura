import { db } from "@/db";
import { playlists, playlistTracks } from "@/db/schema";
import { and, eq, sql } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

async function ownsPlaylist(playlistId: number, userId: number) {
  const [pl] = await db
    .select({ id: playlists.id })
    .from(playlists)
    .where(and(eq(playlists.id, playlistId), eq(playlists.userId, userId)))
    .limit(1);
  return Boolean(pl);
}

export async function POST(req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Нужна авторизация" }, { status: 401 });
  const playlistId = Number((await params).id);
  if (!(await ownsPlaylist(playlistId, user.id))) return Response.json({ error: "Не найдено" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const trackId = Number(body?.trackId);
  if (!Number.isInteger(trackId)) return Response.json({ error: "trackId required" }, { status: 400 });

  const [{ max }] = await db
    .select({ max: sql<number>`coalesce(max(${playlistTracks.position}), -1)::int` })
    .from(playlistTracks)
    .where(eq(playlistTracks.playlistId, playlistId));

  await db.insert(playlistTracks).values({ playlistId, trackId, position: max + 1 });
  return Response.json({ ok: true }, { status: 201 });
}

export async function DELETE(req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Нужна авторизация" }, { status: 401 });
  const playlistId = Number((await params).id);
  if (!(await ownsPlaylist(playlistId, user.id))) return Response.json({ error: "Не найдено" }, { status: 404 });

  const trackId = Number(new URL(req.url).searchParams.get("trackId"));
  await db
    .delete(playlistTracks)
    .where(and(eq(playlistTracks.playlistId, playlistId), eq(playlistTracks.trackId, trackId)));
  return Response.json({ ok: true });
}
