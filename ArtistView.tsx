"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { Play, Shuffle } from "lucide-react";
import TrackList from "@/components/TrackList";
import Cover from "@/components/Cover";
import { playFrom } from "@/components/Cards";
import { usePlayer } from "@/store/player";
import type { Track } from "@/lib/types";

type ArtistData = { name: string; artwork: string | null; tracks: Track[] };

export default function ArtistView({ name, onArtist }: { name: string; onArtist: (n: string) => void }) {
  const [data, setData] = useState<ArtistData | null>(null);
  const [loading, setLoading] = useState(true);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/artist?name=${encodeURIComponent(name)}`)
      .then((r) => r.json())
      .then((d: ArtistData) => {
        if (!cancelled) {
          setData(d);
          setLoading(false);
        }
      })
      .catch(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [name]);

  useEffect(() => {
    if (!data) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(".artist-hero > *", { y: 30, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.1, duration: 0.7, ease: "power3.out" });
      gsap.fromTo(".artist-cover", { scale: 0.85, rotate: -3, opacity: 0 }, { scale: 1, rotate: 0, opacity: 1, duration: 0.9, ease: "back.out(1.2)" });
    }, root);
    return () => ctx.revert();
  }, [data]);

  if (loading) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-64 rounded-3xl bg-white/10" />
        <div className="h-4 w-1/3 rounded bg-white/10" />
      </div>
    );
  }
  if (!data || data.tracks.length === 0) {
    return <p className="py-20 text-center text-zinc-500">Исполнитель «{name}» пока не найден в каталоге</p>;
  }

  const shuffle = () => {
    const i = Math.floor(Math.random() * data.tracks.length);
    usePlayer.getState().playTrack(data.tracks[i], data.tracks);
    if (!usePlayer.getState().shuffle) usePlayer.getState().toggleShuffle();
  };

  return (
    <div ref={root}>
      <div className="artist-hero relative mb-8 flex flex-col items-start gap-6 overflow-hidden rounded-3xl bg-gradient-to-br from-zinc-800 to-zinc-950 p-8 sm:flex-row sm:items-end">
        {data.artwork && (
          <div className="pointer-events-none absolute inset-0 -z-0 scale-125 bg-cover bg-center opacity-30 blur-3xl" style={{ backgroundImage: `url(${data.artwork})` }} />
        )}
        <div className="artist-cover relative h-52 w-52 shrink-0 overflow-hidden rounded-full shadow-[0_30px_80px_rgba(0,0,0,0.7)]">
          <Cover src={data.artwork} seed={data.name} className="h-full w-full" rounded="rounded-full" />
        </div>
        <div className="relative">
          <p className="text-sm font-bold uppercase tracking-widest text-zinc-300">Исполнитель</p>
          <h1 className="mt-1 text-5xl font-black tracking-tight sm:text-7xl">{data.name}</h1>
          <p className="mt-3 text-sm text-zinc-300">{data.tracks.length} треков в каталоге</p>
          <div className="mt-6 flex gap-3">
            <button onClick={() => playFrom(data.tracks, 0)} className="flex items-center gap-2 rounded-full bg-emerald-400 px-6 py-3 font-bold text-black transition hover:scale-105">
              <Play size={18} className="fill-black" /> Слушать
            </button>
            <button onClick={shuffle} className="flex items-center gap-2 rounded-full border border-white/30 px-5 py-3 font-semibold transition hover:scale-105 hover:bg-white/10">
              <Shuffle size={18} /> Перемешать
            </button>
          </div>
        </div>
      </div>

      <TrackList tracks={data.tracks} onPlay={(i) => playFrom(data.tracks, i)} onArtist={onArtist} />
    </div>
  );
}
