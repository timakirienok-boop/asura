import { db } from "@/db";
import { playlists, playlistTracks } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { importFromUrl } from "@/lib/importers";
import { upsertTracks } from "@/lib/itunes";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Imports a playlist / album / track from another music service into a new playlist in the user's library.
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Войдите, чтобы импортировать плейлисты" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const url = String(body?.url ?? "");
  if (!url) return Response.json({ error: "Вставьте ссылку" }, { status: 400 });

  try {
    const result = await importFromUrl(url);
    if (result.tracks.length === 0) {
      return Response.json({ error: "Ни один трек не найден в каталоге для воспроизведения" }, { status: 404 });
    }

    const rows = await upsertTracks(result.tracks);
    const [playlist] = await db
      .insert(playlists)
      .values({
        userId: user.id,
        name: result.name.slice(0, 120),
        description: `Импортировано из ${result.source}`,
        coverUrl: rows[0]?.artworkUrl ?? null,
        sourceUrl: url,
      })
      .returning();

    await db.insert(playlistTracks).values(
      rows.map((t, i) => ({ playlistId: playlist.id, trackId: t.id, position: i })),
    );

    return Response.json({
      ok: true,
      playlistId: playlist.id,
      name: playlist.name,
      source: result.source,
      imported: rows.length,
      unmatched: result.unmatched.length,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Ошибка импорта";
    return Response.json({ error: message }, { status: 400 });
  }
}
