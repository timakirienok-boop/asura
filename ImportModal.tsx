"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import gsap from "gsap";
import { X, Link2, LoaderCircle, CheckCircle2, AlertTriangle, Sparkles } from "lucide-react";
import { useApp } from "@/store/app";

type Props = { onOpenPlaylist: (id: number) => void };

const SOURCES = [
  { name: "Spotify", hint: "open.spotify.com/playlist/…", color: "from-emerald-500 to-green-600" },
  { name: "Apple Music", hint: "music.apple.com/…/album/…", color: "from-rose-500 to-pink-600" },
  { name: "SoundCloud", hint: "soundcloud.com/…", color: "from-orange-500 to-amber-500" },
  { name: "YouTube", hint: "youtube.com/watch?v=…", color: "from-red-600 to-red-500" },
];

type Result = { ok: true; playlistId: number; name: string; source: string; imported: number; unmatched: number };

export default function ImportModal({ onOpenPlaylist }: Props) {
  const { importOpen, closeImport, user, openAuth, refreshPlaylists, toast } = useApp();
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!importOpen) return;
    setError("");
    setResult(null);
    const ctx = gsap.context(() => {
      gsap.fromTo(overlay.current, { opacity: 0 }, { opacity: 1, duration: 0.3 });
      gsap.fromTo(card.current, { y: 50, scale: 0.94, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.6, ease: "back.out(1.3)" });
      gsap.fromTo(".src-card", { y: 20, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.07, duration: 0.5, delay: 0.15, ease: "power2.out" });
    }, overlay);
    return () => ctx.revert();
  }, [importOpen]);

  useEffect(() => {
    if (!loading || !bar.current) return;
    const tween = gsap.fromTo(bar.current, { xPercent: -100 }, { xPercent: 300, duration: 1.4, repeat: -1, ease: "power1.inOut" });
    return () => {
      tween.kill();
    };
  }, [loading]);

  if (!importOpen) return null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      openAuth("login");
      toast("Войдите, чтобы импортировать плейлисты", "info");
      return;
    }
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Ошибка импорта");
      setResult(data);
      await refreshPlaylists();
      gsap.fromTo(".result-item", { y: 16, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.12, duration: 0.5, ease: "back.out(1.4)" });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Ошибка импорта";
      setError(message);
      gsap.fromTo(card.current, { x: -10 }, { x: 0, duration: 0.7, ease: "elastic.out(1, 0.3)" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div ref={overlay} className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4 backdrop-blur-md" onMouseDown={(e) => e.target === e.currentTarget && closeImport()}>
      <div ref={card} className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-white/10 bg-[#121218] p-7 shadow-[0_30px_100px_rgba(0,0,0,0.6)]">
        <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-cyan-500/20 blur-3xl" />
        <button onClick={closeImport} className="absolute right-4 top-4 rounded-full p-2 text-zinc-400 hover:bg-white/10 hover:text-white" aria-label="Закрыть">
          <X size={18} />
        </button>

        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-400 text-black">
            <Link2 size={22} />
          </span>
          <div>
            <h2 className="text-xl font-bold">Импорт по ссылке</h2>
            <p className="text-sm text-zinc-400">Перенесите плейлист или альбом из другого сервиса</p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2">
          {SOURCES.map((s) => (
            <div key={s.name} className="src-card rounded-xl border border-white/10 bg-white/5 p-3">
              <div className={`mb-2 inline-block rounded-md bg-gradient-to-r ${s.color} px-2 py-0.5 text-xs font-bold`}>{s.name}</div>
              <p className="truncate text-[11px] text-zinc-500">{s.hint}</p>
            </div>
          ))}
        </div>

        <form onSubmit={submit} className="mt-5 flex gap-2">
          <input
            type="url"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Вставьте ссылку на плейлист, альбом или трек"
            className="min-w-0 flex-1 rounded-full border border-white/10 bg-white/5 px-5 py-3 text-sm outline-none transition focus:border-emerald-400/60"
          />
          <button disabled={loading} className="flex shrink-0 items-center gap-2 rounded-full bg-emerald-400 px-5 py-3 text-sm font-bold text-black transition hover:scale-[1.03] disabled:opacity-60">
            {loading ? <LoaderCircle size={16} className="animate-spin" /> : <Sparkles size={16} />}
            Импортировать
          </button>
        </form>

        {loading && (
          <div className="mt-5">
            <p className="mb-2 text-sm text-zinc-400">Ищем треки и готовим плейлист…</p>
            <div className="relative h-1.5 overflow-hidden rounded-full bg-white/10">
              <div ref={bar} className="absolute inset-y-0 left-0 w-1/3 rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300" />
            </div>
          </div>
        )}

        {error && (
          <div className="mt-5 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" /> {error}
          </div>
        )}

        {result && (
          <div className="mt-5 space-y-3">
            <div className="result-item flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
              <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-400" size={20} />
              <div>
                <p className="font-semibold">«{result.name}» перенесён</p>
                <p className="text-sm text-zinc-300">
                  Добавлено треков: {result.imported}
                  {result.unmatched > 0 && `, не найдено: ${result.unmatched}`}
                </p>
              </div>
            </div>
            <button
              onClick={() => {
                onOpenPlaylist(result.playlistId);
                closeImport();
              }}
              className="result-item w-full rounded-full bg-white py-3 font-bold text-black transition hover:scale-[1.01]"
            >
              Открыть плейлист
            </button>
          </div>
        )}

        <p className="mt-5 text-[11px] leading-relaxed text-zinc-500">
          Воспроизведение идёт из открытого каталога (30-секундные превью). Для Spotify полный список треков доступен при настройке SPOTIFY_CLIENT_ID и SPOTIFY_CLIENT_SECRET.
        </p>
      </div>
    </div>
  );
}
