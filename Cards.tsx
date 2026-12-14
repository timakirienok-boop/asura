"use client";

import { useEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Play, Pause } from "lucide-react";
import Cover from "@/components/Cover";
import { usePlayer } from "@/store/player";
import type { ArtistSummary, Track } from "@/lib/types";

gsap.registerPlugin(ScrollTrigger);

// Starts playback of tracks[index] with the whole list as the queue.
export function playFrom(tracks: Track[], index: number) {
  const track = tracks[index];
  if (track) usePlayer.getState().playTrack(track, tracks);
}

export function Shelf({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from(".shelf-head", {
        y: 24,
        opacity: 0,
        duration: 0.7,
        ease: "power3.out",
        scrollTrigger: { trigger: ref.current, start: "top 88%", toggleActions: "play none none none" },
      });
    }, ref);
    return () => ctx.revert();
  }, []);

  return (
    <section ref={ref} className="mb-12">
      <div className="shelf-head mb-5 flex items-end justify-between gap-4">
        <h2 className="text-2xl font-black tracking-tight">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function HorizontalRow({ children }: { children: ReactNode }) {
  return <div className="scrollbar-thin -mx-2 flex gap-2 overflow-x-auto px-2 pb-4">{children}</div>;
}

export function TrackCard({ track, onPlay, className = "w-44" }: { track: Track; onPlay: () => void; className?: string }) {
  const playing = usePlayer((s) => s.current?.id === track.id && s.isPlaying);
  return (
    <div
      className={`card-item group ${className} shrink-0 cursor-pointer rounded-xl bg-white/[0.03] p-3 transition duration-300 hover:-translate-y-1 hover:bg-white/10`}
      onClick={onPlay}
    >
      <div className="relative mb-3 aspect-square overflow-hidden rounded-lg shadow-[0_10px_30px_rgba(0,0,0,0.5)]">
        <Cover src={track.artworkUrl} seed={track.title} className="h-full w-full" rounded="rounded-lg" />
        <button
          onClick={(e) => {
            e.stopPropagation();
            onPlay();
          }}
          className="absolute bottom-2 right-2 grid h-12 w-12 translate-y-3 place-items-center rounded-full bg-emerald-400 text-black opacity-0 shadow-[0_8px_24px_rgba(30,215,96,0.5)] transition duration-300 hover:scale-110 group-hover:translate-y-0 group-hover:opacity-100"
          aria-label={playing ? "Пауза" : "Играть"}
        >
          {playing ? <Pause size={20} className="fill-black" /> : <Play size={20} className="ml-0.5 fill-black" />}
        </button>
      </div>
      <p className="truncate text-sm font-semibold">{track.title}</p>
      <p className="truncate text-xs text-zinc-400">{track.artist}</p>
    </div>
  );
}

export function ArtistBubble({ artist, onClick }: { artist: ArtistSummary; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="artist-item group flex w-40 shrink-0 flex-col items-center gap-3 rounded-xl p-3 transition duration-300 hover:-translate-y-1 hover:bg-white/10"
    >
      <div className="relative h-32 w-32 overflow-hidden rounded-full shadow-[0_10px_30px_rgba(0,0,0,0.5)] transition group-hover:shadow-[0_0_40px_rgba(30,215,96,0.35)]">
        <Cover src={artist.artwork} seed={artist.name} className="h-full w-full" rounded="rounded-full" />
      </div>
      <span className="w-full truncate text-center text-sm font-semibold">{artist.name}</span>
      <span className="text-xs text-zinc-400">Исполнитель</span>
    </button>
  );
}
