import { lookupItunes, searchItunesSongs, type TrackInput } from "@/lib/itunes";

// Turns a music link (Spotify / Apple Music / SoundCloud / YouTube) into a list of playable tracks.
// Playable audio always comes from the iTunes catalog (30s previews); the source link provides metadata.

export type ImportResult = {
  source: "spotify" | "apple" | "soundcloud" | "youtube" | "unknown";
  name: string;
  tracks: TrackInput[];
  unmatched: string[];
};

const MAX_ITEMS = 60;

function detectSource(url: URL): ImportResult["source"] {
  const h = url.hostname.replace(/^www\./, "");
  if (h === "open.spotify.com" || h === "spotify.link") return "spotify";
  if (h === "music.apple.com" || h === "itunes.apple.com") return "apple";
  if (h === "soundcloud.com" || h === "m.soundcloud.com" || h === "on.soundcloud.com") return "soundcloud";
  if (h === "youtube.com" || h === "m.youtube.com" || h === "youtu.be" || h === "music.youtube.com") return "youtube";
  return "unknown";
}

async function getJson(url: string, init?: RequestInit): Promise<any> {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

async function oembedTitle(url: string, source: ImportResult["source"]): Promise<string | null> {
  try {
    if (source === "soundcloud") {
      const data = await getJson(`https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(url)}`);
      return data.title ?? null;
    }
    if (source === "youtube") {
      const data = await getJson(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`);
      return data.title ?? null;
    }
    if (source === "spotify") {
      const data = await getJson(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`);
      return data.title ?? null;
    }
  } catch {
    return null;
  }
  return null;
}

// "Artist - Title (Official Video)" -> { artist, title }
export function parseArtistTitle(raw: string): { artist: string; title: string } {
  const cleaned = raw
    .replace(/\s*[\(\[](official|lyrics?|audio|video|music video|prod\.?[^)\]]*)[^\)\]]*[\)\]]/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  const parts = cleaned.split(/\s[-–—]\s/);
  if (parts.length >= 2) return { artist: parts[0].trim(), title: parts.slice(1).join(" - ").trim() };
  return { artist: "", title: cleaned };
}

async function resolveQuery(artist: string, title: string): Promise<TrackInput | null> {
  const term = `${artist} ${title}`.trim();
  const results = await searchItunesSongs(term, 5);
  if (results.length === 0) return null;
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9а-яё]/gi, "");
  const t = norm(title);
  const a = norm(artist);
  const best =
    results.find((r) => norm(r.title).includes(t) && (!a || norm(r.artist).includes(a))) ??
    results.find((r) => norm(r.title).includes(t)) ??
    results[0];
  return best;
}

async function resolveMany(queries: { artist: string; title: string; raw: string }[], result: ImportResult) {
  const limited = queries.slice(0, MAX_ITEMS);
  const settled = await Promise.all(
    limited.map((q) => resolveQuery(q.artist, q.title).catch(() => null)),
  );
  settled.forEach((hit, i) => {
    if (hit) result.tracks.push(hit);
    else result.unmatched.push(limited[i].raw);
  });
  // de-duplicate
  const seen = new Set<string>();
  result.tracks = result.tracks.filter((t) => (seen.has(t.externalId) ? false : (seen.add(t.externalId), true)));
}

async function spotifyToken(): Promise<string | null> {
  const id = process.env.SPOTIFY_CLIENT_ID;
  const secret = process.env.SPOTIFY_CLIENT_SECRET;
  if (!id || !secret) return null;
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  if (!res.ok) return null;
  return (await res.json()).access_token ?? null;
}

async function importSpotify(url: URL): Promise<ImportResult> {
  const result: ImportResult = { source: "spotify", name: "Spotify import", tracks: [], unmatched: [] };
  const m = url.pathname.match(/\/(track|album|playlist)\/([A-Za-z0-9]+)/);
  if (!m) throw new Error("Не удалось распознать ссылку Spotify");
  const [, kind, id] = m;

  const token = await spotifyToken();
  if (!token) {
    // No API credentials: fall back to oEmbed title (single track / playlist name).
    const title = await oembedTitle(url.toString(), "spotify");
    if (!title) throw new Error("Spotify не отдал информацию по ссылке");
    result.name = title;
    const { artist, title: t } = parseArtistTitle(title);
    await resolveMany([{ artist, title: t, raw: title }], result);
    return result;
  }

  const auth = { Authorization: `Bearer ${token}` };
  const queries: { artist: string; title: string; raw: string }[] = [];
  const pushTrack = (t: any) => {
    if (!t?.name) return;
    const artist = t.artists?.[0]?.name ?? "";
    queries.push({ artist, title: t.name, raw: `${artist} — ${t.name}` });
  };

  if (kind === "track") {
    const t = await getJson(`https://api.spotify.com/v1/tracks/${id}`, { headers: auth });
    result.name = t.name;
    pushTrack(t);
  } else if (kind === "album") {
    const a = await getJson(`https://api.spotify.com/v1/albums/${id}`, { headers: auth });
    result.name = a.name;
    (a.tracks?.items ?? []).forEach(pushTrack);
  } else {
    const p = await getJson(`https://api.spotify.com/v1/playlists/${id}`, { headers: auth }).catch(() => null);
    result.name = p?.name ?? "Spotify playlist";
    let items: any[] = [];
    try {
      const data = await getJson(`https://api.spotify.com/v1/playlists/${id}/items?limit=100`, { headers: auth });
      items = data.items ?? [];
    } catch {
      const data = await getJson(`https://api.spotify.com/v1/playlists/${id}/tracks?limit=100`, { headers: auth });
      items = data.items ?? [];
    }
    items.forEach((it) => pushTrack(it.track ?? it.item));
  }

  await resolveMany(queries, result);
  return result;
}

async function importApple(url: URL): Promise<ImportResult> {
  const result: ImportResult = { source: "apple", name: "Apple Music import", tracks: [], unmatched: [] };
  const songId = url.searchParams.get("i");
  const albumMatch = url.pathname.match(/\/album\/[^/]+\/(\d+)/) ?? url.pathname.match(/\/album\/(\d+)/);
  const songOnly = url.pathname.match(/\/song\/[^/]+\/(\d+)/);

  if (songId) {
    const { songs } = await lookupItunes(songId, "song");
    result.tracks = songs.slice(0, 1);
    result.name = songs[0]?.title ?? "Трек";
    return result;
  }
  if (songOnly) {
    const { songs } = await lookupItunes(songOnly[1], "song");
    result.tracks = songs.slice(0, 1);
    result.name = songs[0]?.title ?? "Трек";
    return result;
  }
  if (albumMatch) {
    const { collection, songs } = await lookupItunes(albumMatch[1], "song");
    result.name = collection?.collectionName ?? "Альбом Apple Music";
    result.tracks = songs.slice(0, MAX_ITEMS);
    return result;
  }
  throw new Error("Для Apple Music поддерживаются ссылки на альбом и трек");
}

async function importSoundcloudOrYoutube(url: URL, source: "soundcloud" | "youtube"): Promise<ImportResult> {
  const result: ImportResult = { source, name: source === "soundcloud" ? "SoundCloud" : "YouTube", tracks: [], unmatched: [] };
  const title = await oembedTitle(url.toString(), source);
  if (!title) throw new Error("Не удалось получить информацию по ссылке");
  result.name = title;
  const { artist, title: t } = parseArtistTitle(title);
  await resolveMany([{ artist, title: t, raw: title }], result);
  return result;
}

export async function importFromUrl(rawUrl: string): Promise<ImportResult> {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    throw new Error("Вставьте корректную ссылку");
  }
  const source = detectSource(url);
  switch (source) {
    case "spotify":
      return importSpotify(url);
    case "apple":
      return importApple(url);
    case "soundcloud":
    case "youtube":
      return importSoundcloudOrYoutube(url, source);
    default:
      throw new Error("Поддерживаются ссылки Spotify, Apple Music, SoundCloud и YouTube");
  }
}
