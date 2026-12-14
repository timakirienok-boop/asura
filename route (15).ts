export const dynamic = "force-dynamic";

// Finds a music video for the track on YouTube (needs YOUTUBE_API_KEY on the server).
// Without the key the player falls back to a live audio-reactive visual.
const cache = new Map<string, { at: number; videoId: string | null }>();
const TTL = 24 * 60 * 60 * 1000;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const artist = (url.searchParams.get("artist") ?? "").trim();
  const title = (url.searchParams.get("title") ?? "").trim();
  const key = process.env.YOUTUBE_API_KEY;
  if (!artist || !title) return Response.json({ videoId: null });
  if (!key) return Response.json({ videoId: null, reason: "no_key" });

  const q = `${artist} ${title} official music video`;
  const hit = cache.get(q);
  if (hit && Date.now() - hit.at < TTL) return Response.json({ videoId: hit.videoId });

  const params = new URLSearchParams({
    part: "snippet",
    type: "video",
    videoEmbeddable: "true",
    maxResults: "3",
    q,
    key,
  });
  try {
    const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${params.toString()}`);
    if (!res.ok) return Response.json({ videoId: null, reason: "api_error" });
    const data = await res.json();
    const videoId: string | null = data.items?.[0]?.id?.videoId ?? null;
    cache.set(q, { at: Date.now(), videoId });
    return Response.json({ videoId });
  } catch {
    return Response.json({ videoId: null, reason: "network" });
  }
}
