export const dynamic = "force-dynamic";

// Same-origin proxy for preview audio. Lets the Web Audio analyser visualise the real waveform
// (needs same-origin / CORS-safe media) and keeps the browser away from third-party hosts.
const ALLOWED = [/\.apple\.com$/, /\.mzstatic\.com$/];

export async function GET(req: Request) {
  const src = new URL(req.url).searchParams.get("src");
  if (!src) return new Response("src required", { status: 400 });

  let target: URL;
  try {
    target = new URL(src);
  } catch {
    return new Response("bad src", { status: 400 });
  }
  if (target.protocol !== "https:" || !ALLOWED.some((re) => re.test(target.hostname))) {
    return new Response("host not allowed", { status: 403 });
  }

  const range = req.headers.get("range");
  const upstream = await fetch(target.toString(), {
    headers: range ? { Range: range } : {},
  });
  if (!upstream.ok && upstream.status !== 206) {
    return new Response("upstream error", { status: 502 });
  }

  const headers = new Headers({
    // iTunes serves previews as audio/x-m4p (DRM container); the AAC/M4A payload plays as audio/mp4 everywhere.
    "Content-Type": "audio/mp4",
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=3600",
  });
  const len = upstream.headers.get("content-length");
  if (len) headers.set("Content-Length", len);
  const cr = upstream.headers.get("content-range");
  if (cr) headers.set("Content-Range", cr);

  return new Response(upstream.body, { status: upstream.status, headers });
}
