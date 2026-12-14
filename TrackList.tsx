"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { Play, Heart, Plus, X, Clock } from "lucide-react";
import { useApp } from "@/store/app";
import { usePlayer } from "@/store/player";
import Cover from "@/components/Cover";
import { formatDuration } from "@/lib/format";
import type { Track } from "@/lib/types";

type Props = {
  tracks: Track[];
  onPlay: (index: number) => void;
  onRemove?: (track: Track) => void;
  onArtist?: (name: string) => void;
  showAlbum?: boolean;
};

export default function TrackList({ tracks, onPlay, onRemove, onArtist, showAlbum = true }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [menuFor, setMenuFor] = useState<number | null>(null);
  const currentId = usePlayer((s) => s.current?.id);
  const isPlaying = usePlayer((s) => s.isPlaying);
  const likedIds = useApp((s) => s.likedIds);
  const toggleLike = useApp((s) => s.toggleLike);

  useEffect(() => {
    const rows = ref.current?.querySelectorAll(".track-row");
    if (!rows?.length) return;
    gsap.fromTo(
      Array.from(rows).slice(0, 40),
      { y: 14, opacity: 0 },
      { y: 0, opacity: 1, stagger: 0.025, duration: 0.45, ease: "power2.out", clearProps: "transform" },
    );
  }, [tracks]);

  useEffect(() => {
    if (menuFor === null) return;
    const close = () => setMenuFor(null);
    // defer so the click that opened the menu does not immediately close it
    const timer = window.setTimeout(() => window.addEventListener("click", close), 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("click", close);
    };
  }, [menuFor]);

  if (tracks.length === 0) {
    return <p className="py-10 text-center text-zinc-500">Пока ничего нет</p>;
  }

  return (
    <div ref={ref} className="w-full">
      <div className="hidden grid-cols-[40px_minmax(0,2.4fr)_minmax(0,1.2fr)_90px_120px] gap-4 border-b border-white/5 px-4 pb-2 text-xs uppercase tracking-widest text-zinc-500 md:grid">
        <span>#</span>
        <span>Трек</span>
        <span>{showAlbum ? "Альбом" : ""}</span>
        <span className="flex justify-center"><Clock size={14} /></span>
        <span />
      </div>

      <div className="mt-2 space-y-1">
        {tracks.map((t, i) => {
          const active = currentId === t.id;
          const liked = likedIds.has(t.id);
          return (
            <div
              key={`${t.id}-${i}`}
              className={`track-row group grid cursor-pointer grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-3 py-2 transition hover:bg-white/10 md:grid-cols-[40px_minmax(0,2.4fr)_minmax(0,1.2fr)_90px_120px] md:gap-4 ${active ? "bg-white/10" : ""}`}
              onClick={() => onPlay(i)}
            >
              <div className="flex items-center justify-center text-sm tabular-nums text-zinc-400">
                {active && isPlaying ? (
                  <span className="flex h-4 items-end gap-[2px]" aria-label="Играет">
                    <span className="eq-bar h-full w-[3px] rounded bg-emerald-400" />
                    <span className="eq-bar h-2/3 w-[3px] rounded bg-emerald-400 [animation-delay:0.2s]" />
                    <span className="eq-bar h-1/2 w-[3px] rounded bg-emerald-400 [animation-delay:0.4s]" />
                  </span>
                ) : (
                  <>
                    <span className="group-hover:hidden">{i + 1}</span>
                    <Play size={14} className="hidden fill-white text-white group-hover:block" />
                  </>
                )}
              </div>

              <div className="flex min-w-0 items-center gap-3">
                <Cover src={t.artworkUrl} seed={t.title} className="h-10 w-10" />
                <div className="min-w-0">
                  <p className={`truncate text-sm font-semibold ${active ? "text-emerald-400" : "text-white"}`}>{t.title}</p>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onArtist?.(t.artist);
                    }}
                    className="truncate text-xs text-zinc-400 hover:text-white hover:underline"
                  >
                    {t.artist}
                  </button>
                </div>
              </div>

              <div className="hidden min-w-0 truncate text-sm text-zinc-400 md:block">{showAlbum ? t.album : ""}</div>

              <div className="hidden text-center text-sm tabular-nums text-zinc-400 md:block">{formatDuration(t.durationMs)}</div>

              <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                <button
                  onClick={() => toggleLike(t.id)}
                  className={`rounded-full p-1.5 transition hover:scale-110 ${liked ? "" : "opacity-0 group-hover:opacity-100"}`}
                  aria-label="Нравится"
                >
                  <Heart size={16} className={liked ? "fill-emerald-400 text-emerald-400" : "text-zinc-400"} />
                </button>
                <div className="relative">
                  <button
                    onClick={() => setMenuFor(menuFor === t.id ? null : t.id)}
                    className="rounded-full p-1.5 text-zinc-400 opacity-0 transition hover:text-white group-hover:opacity-100"
                    aria-label="Добавить в плейлист"
                    title="Добавить в плейлист"
                  >
                    <Plus size={16} />
                  </button>
                  {menuFor === t.id && <PlaylistMenu track={t} onClose={() => setMenuFor(null)} />}
                </div>
                {onRemove && (
                  <button onClick={() => onRemove(t)} className="rounded-full p-1.5 text-zinc-400 opacity-0 transition hover:text-rose-400 group-hover:opacity-100" aria-label="Убрать из плейлиста">
                    <X size={16} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PlaylistMenu({ track, onClose }: { track: Track; onClose: () => void }) {
  const { playlists, user, openAuth, toast, refreshPlaylists } = useApp();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    gsap.fromTo(ref.current, { y: -6, opacity: 0, scale: 0.97 }, { y: 0, opacity: 1, scale: 1, duration: 0.25, ease: "power2.out" });
  }, []);

  const add = async (playlistId: number, name: string) => {
    const res = await fetch(`/api/playlists/${playlistId}/tracks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trackId: track.id }),
    });
    if (res.ok) {
      toast(`Добавлено в «${name}»`, "success");
      void refreshPlaylists();
    } else {
      toast("Не удалось добавить трек", "error");
    }
    onClose();
  };

  return (
    <div
      ref={ref}
      onClick={(e) => e.stopPropagation()}
      className="absolute right-0 top-8 z-30 w-56 overflow-hidden rounded-xl border border-white/10 bg-[#1a1a22] py-1 shadow-2xl"
    >
      {!user ? (
        <button onClick={() => { openAuth("login"); onClose(); }} className="block w-full px-4 py-2 text-left text-sm hover:bg-white/10">
          Войдите, чтобы создавать плейлисты
        </button>
      ) : playlists.length === 0 ? (
        <p className="px-4 py-2 text-sm text-zinc-400">Плейлистов пока нет — создайте в боковом меню</p>
      ) : (
        <div className="max-h-64 overflow-y-auto">
          {playlists.map((p) => (
            <button key={p.id} onClick={() => add(p.id, p.name)} className="block w-full truncate px-4 py-2 text-left text-sm hover:bg-white/10">
              {p.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
