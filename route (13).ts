import { db } from "@/db";
import { playlists, playlistTracks } from "@/db/schema";
import { desc, eq, sql } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ playlists: [] });

  const rows = await db
    .select({
      id: playlists.id,
      name: playlists.name,
      description: playlists.description,
      coverUrl: playlists.coverUrl,
      sourceUrl: playlists.sourceUrl,
      trackCount: sql<number>`(select count(*)::int from ${playlistTracks} where ${playlistTracks.playlistId} = ${playlists.id})`,
    })
    .from(playlists)
    .where(eq(playlists.userId, user.id))
    .orderBy(desc(playlists.createdAt));

  return Response.json({ playlists: rows });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Нужна авторизация" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const name = String(body?.name ?? "").trim().slice(0, 80) || "Новый плейлист";
  const [created] = await db
    .insert(playlists)
    .values({ userId: user.id, name, description: body?.description ? String(body.description).slice(0, 300) : null })
    .returning();
  return Response.json({ playlist: created }, { status: 201 });
}
