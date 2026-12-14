import { db } from "@/db";
import { likes, tracks } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { toTrack } from "@/lib/itunes";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Нужна авторизация" }, { status: 401 });

  const rows = await db
    .select({ track: tracks })
    .from(likes)
    .innerJoin(tracks, eq(likes.trackId, tracks.id))
    .where(eq(likes.userId, user.id))
    .orderBy(desc(likes.createdAt));

  return Response.json({ tracks: rows.map((r) => toTrack(r.track)) });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Нужна авторизация" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const trackId = Number(body?.trackId);
  const liked = Boolean(body?.liked);
  if (!Number.isInteger(trackId)) return Response.json({ error: "trackId required" }, { status: 400 });

  if (liked) {
    await db.insert(likes).values({ userId: user.id, trackId }).onConflictDoNothing();
  } else {
    await db.delete(likes).where(and(eq(likes.userId, user.id), eq(likes.trackId, trackId)));
  }
  return Response.json({ ok: true, liked });
}
