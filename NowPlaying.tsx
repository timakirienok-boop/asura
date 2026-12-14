"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ChevronDown, Play, Pause, SkipBack, SkipForward, Video, Music2 } from "lucide-react";
import { usePlayer, getAnalyser } from "@/store/player";
import Cover from "@/components/Cover";
import { formatTime, gradientFor } from "@/lib/format";

// Full-screen "live" player: music video (muted, synced to play/pause) + audio-reactive visualiser.
export default function NowPlaying() {
  const expanded = usePlayer((s) => s.expanded);
  const current = usePlayer((s) => s.current);
  const isPlaying = usePlayer((s) => s.isPlaying);
  const currentTime = usePlayer((s) => s.currentTime);
  const duration = usePlayer((s) => s.duration);
  const queue = usePlayer((s) => s.queue);
  const index = usePlayer((s) => s.index);
  const { setExpanded, togglePlay, next, prev, seek, playTrack } = usePlayer.getState();

  const [videoId, setVideoId] = useState<string | null>(null);
  const [videoStatus, setVideoStatus] = useState<"idle" | "loading" | "ready" | "none">("idle");
  const [clipMode, setClipMode] = useState(true);

  const root = useRef<HTMLDivElement>(null);
  const bg = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const playingRef = useRef(isPlaying);

  useEffect(() => {
    playingRef.current = isPlaying;
  }, [isPlaying]);

  // Open animation: circular reveal from the player bar + staggered content
  useEffect(() => {
    if (!expanded) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(root.current, { clipPath: "circle(0% at 92% 96%)", opacity: 0.4 }, { clipPath: "circle(150% at 92% 96%)", opacity: 1, duration: 0.9, ease: "power4.inOut" });
      gsap.fromTo(".np-item", { y: 30, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.08, duration: 0.7, delay: 0.35, ease: "power3.out" });
      gsap.to(".np-float", { y: -14, duration: 3.2, repeat: -1, yoyo: true, ease: "sine.inOut" });
    }, root);
    return () => ctx.revert();
  }, [expanded]);

  // Escape closes
  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setExpanded(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded, setExpanded]);

  // Track change: fetch its music video
  useEffect(() => {
    if (!expanded || !current) return;
    let cancelled = false;
    setVideoId(null);
    setVideoStatus("loading");
    fetch(`/api/video?artist=${encodeURIComponent(current.artist)}&title=${encodeURIComponent(current.title)}`)
      .then((r) => r.json())
      .then((d: { videoId: string | null }) => {
        if (cancelled) return;
        setVideoId(d.videoId ?? null);
        setVideoStatus(d.videoId ? "ready" : "none");
      })
      .catch(() => !cancelled && setVideoStatus("none"));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id, expanded]);

  // Live visualiser: real frequency data from the Web Audio analyser, drawn every frame
  useEffect(() => {
    if (!expanded) return;
    const canvas = canvasRef.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c) return;

    const N = 72;
    const bins = new Uint8Array(128);
    let raf = 0;
    let t = 0;

    const draw = () => {
      raf = requestAnimationFrame(draw);
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, w, h);

      const analyser = getAnalyser();
      const live = Boolean(analyser) && playingRef.current;
      if (live && analyser) analyser.getByteFrequencyData(bins);
      t += 0.04;

      const grad = c.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, "#1ed760");
      grad.addColorStop(0.5, "#22d3ee");
      grad.addColorStop(1, "#e879f9");
      c.fillStyle = grad;

      const barW = w / N;
      let low = 0;
      for (let i = 0; i < N; i++) {
        let v: number;
        if (live) {
          const idx = Math.min(bins.length - 1, Math.floor(Math.pow(i / N, 1.8) * bins.length));
          v = bins[idx] / 255;
        } else {
          v = 0.08 + 0.05 * Math.sin(t * 1.5 + i * 0.35);
        }
        if (i < 10) low += v;
        const bh = Math.max(3, v * h * 0.95);
        const x = i * barW + barW * 0.2;
        c.globalAlpha = 0.45 + v * 0.55;
        c.fillRect(x, (h - bh) / 2, barW * 0.6, bh);
      }
      c.globalAlpha = 1;

      const level = low / 10;
      if (glowRef.current) {
        glowRef.current.style.opacity = String(0.35 + level * 0.9);
        glowRef.current.style.transform = `scale(${1 + level * 0.12})`;
      }
      if (bg.current) bg.current.style.transform = `scale(${1.1 + level * 0.06})`;
    };

    draw();
    return () => cancelAnimationFrame(raf);
  }, [expanded]);

  const embedSrc = useMemo(() => {
    if (!videoId) return null;
    const origin = typeof window !== "undefined" ? encodeURIComponent(window.location.origin) : "";
    return `https://www.youtube-nocookie.com/embed/${videoId}?enablejsapi=1&autoplay=1&mute=1&controls=0&playsinline=1&rel=0&modestbranding=1&loop=1&playlist=${videoId}&origin=${origin}`;
  }, [videoId]);

  const ytCommand = (func: string, args: unknown[] = []) => {
    iframeRef.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), "*");
  };

  // Keep the clip in sync with the audio: play/pause and restart on track change
  useEffect(() => {
    ytCommand(isPlaying ? "playVideo" : "pauseVideo");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, videoId]);

  useEffect(() => {
    ytCommand("seekTo", [0, true]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id]);

  if (!expanded || !current) return null;

  const pct = duration ? (currentTime / duration) * 100 : 0;
  const upcoming = queue.slice(index + 1, index + 25);

  return (
    <div ref={root} className="fixed inset-0 z-[70] overflow-hidden bg-black text-white">
      <div className="absolute inset-0 overflow-hidden">
        <div
          ref={bg}
          className="absolute -inset-16 bg-cover bg-center opacity-60 blur-3xl transition-transform duration-300"
          style={{
            backgroundImage: current.artworkUrl ? `url(${current.artworkUrl})` : undefined,
            background: current.artworkUrl ? undefined : gradientFor(current.title),
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/75 to-black" />
      </div>

      <header className="np-item relative z-10 flex items-center justify-between px-6 py-5">
        <button onClick={() => setExpanded(false)} className="rounded-full bg-white/10 p-2 transition hover:scale-110 hover:bg-white/20" aria-label="Свернуть">
          <ChevronDown size={22} />
        </button>
        <p className="text-xs uppercase tracking-[0.3em] text-zinc-300">Сейчас играет</p>
        <button
          onClick={() => setClipMode((v) => !v)}
          className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition hover:scale-105 ${clipMode ? "bg-white text-black" : "bg-white/10 text-white"}`}
        >
          <Video size={16} /> Клип
        </button>
      </header>

      <div className="relative z-10 grid h-[calc(100%-84px)] grid-cols-1 gap-8 overflow-y-auto px-6 pb-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:px-12">
        <section className="flex flex-col items-center justify-center">
          <div className="np-item w-full max-w-3xl">
            {clipMode && embedSrc ? (
              <div className="relative aspect-video w-full overflow-hidden rounded-3xl bg-black shadow-[0_30px_120px_rgba(0,0,0,0.7)] ring-1 ring-white/10">
                <iframe
                  key={videoId ?? "none"}
                  ref={iframeRef}
                  src={embedSrc}
                  title={`Клип: ${current.title}`}
                  allow="autoplay; encrypted-media; picture-in-picture"
                  onLoad={() => ytCommand(playingRef.current ? "playVideo" : "pauseVideo")}
                  className="pointer-events-none h-full w-full scale-[1.02] border-0"
                />
                <span className="absolute left-3 top-3 rounded-full bg-black/60 px-3 py-1 text-xs text-zinc-200 backdrop-blur">
                  Клип · звук из превью Waveline
                </span>
              </div>
            ) : (
              <div className="relative mx-auto aspect-square w-full max-w-[360px]">
                <div ref={glowRef} className="pointer-events-none absolute -inset-6 rounded-[2rem] bg-gradient-to-br from-emerald-400/50 via-cyan-400/30 to-fuchsia-500/40 blur-2xl transition-opacity duration-150" />
                <div className="np-float relative h-full w-full overflow-hidden rounded-3xl shadow-[0_30px_100px_rgba(0,0,0,0.8)] ring-1 ring-white/15">
                  <Cover src={current.artworkUrl} seed={current.title} className="h-full w-full" rounded="rounded-3xl" />
                </div>
              </div>
            )}
            {clipMode && !embedSrc && videoStatus !== "loading" && (
              <p className="mt-3 text-center text-xs text-zinc-400">
                Клип недоступен{videoStatus === "none" ? " (добавьте YOUTUBE_API_KEY для клипов)" : ""} — показываем обложку и визуализатор
              </p>
            )}
          </div>

          <div className="np-item mt-7 text-center">
            <h2 className="text-3xl font-black tracking-tight sm:text-4xl">{current.title}</h2>
            <p className="mt-1 text-lg text-zinc-300">{current.artist}</p>
            {current.album && <p className="text-sm text-zinc-500">{current.album}</p>}
          </div>

          <canvas ref={canvasRef} className="np-item mt-6 h-24 w-full max-w-3xl" />

          <div className="np-item mt-4 w-full max-w-3xl">
            <div className="flex items-center gap-3 text-xs tabular-nums text-zinc-400">
              <span className="w-10 text-right">{formatTime(currentTime)}</span>
              <div className="group relative flex h-4 flex-1 items-center">
                <div className="absolute inset-x-0 h-1.5 overflow-hidden rounded-full bg-white/15">
                  <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300" style={{ width: `${pct}%` }} />
                </div>
                <input type="range" min={0} max={duration || 30} step={0.1} value={currentTime} onChange={(e) => seek(Number(e.target.value))} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label="Перемотка" />
              </div>
              <span className="w-10">{formatTime(duration)}</span>
            </div>
            <div className="mt-5 flex items-center justify-center gap-8">
              <button onClick={prev} className="rounded-full p-2 text-zinc-200 transition hover:scale-110" aria-label="Назад"><SkipBack size={28} className="fill-current" /></button>
              <button onClick={togglePlay} className="grid h-16 w-16 place-items-center rounded-full bg-white text-black shadow-[0_0_40px_rgba(255,255,255,0.3)] transition hover:scale-105" aria-label={isPlaying ? "Пауза" : "Играть"}>
                {isPlaying ? <Pause size={28} className="fill-black" /> : <Play size={28} className="ml-1 fill-black" />}
              </button>
              <button onClick={next} className="rounded-full p-2 text-zinc-200 transition hover:scale-110" aria-label="Вперёд"><SkipForward size={28} className="fill-current" /></button>
            </div>
          </div>
        </section>

        <aside className="np-item flex min-h-0 flex-col rounded-3xl border border-white/10 bg-black/40 p-5 backdrop-blur-xl">
          <h3 className="mb-4 text-sm font-bold uppercase tracking-widest text-zinc-400">Далее в очереди</h3>
          <div className="scrollbar-thin -mr-2 flex-1 space-y-1 overflow-y-auto pr-2">
            {upcoming.length === 0 && (
              <p className="flex items-center gap-2 text-sm text-zinc-500"><Music2 size={16} /> Очередь пуста</p>
            )}
            {upcoming.map((t, i) => (
              <button
                key={`${t.id}-${i}`}
                onClick={() => playTrack(t, queue)}
                className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition hover:bg-white/10"
              >
                <Cover src={t.artworkUrl} seed={t.title} className="h-11 w-11" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{t.title}</span>
                  <span className="block truncate text-xs text-zinc-400">{t.artist}</span>
                </span>
              </button>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
