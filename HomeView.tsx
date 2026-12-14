"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { Play, Shuffle } from "lucide-react";
import { usePlayer } from "@/store/player";
import { Shelf, HorizontalRow, TrackCard, ArtistBubble, playFrom } from "@/components/Cards";
import TrackList from "@/components/TrackList";
import type { ArtistSummary, Track } from "@/lib/types";

export type CatalogData = {
  artists: ArtistSummary[];
  latest: Track[];
  featured: Track[];
  total: number;
};

export default function HomeView({ data, onArtist }: { data: CatalogData; onArtist: (name: string) => void }) {
  const root = useRef<HTMLDivElement>(null);
  const hour = new Date().getHours();
  const greeting = hour < 5 ? "Доброй ночи" : hour < 12 ? "Доброе утро" : hour < 18 ? "Добрый день" : "Добрый вечер";

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from(".hero-in", { y: 30, opacity: 0, stagger: 0.12, duration: 0.8, ease: "power3.out" });
      gsap.to(".hero-blob", {
        x: (i) => (i % 2 ? 60 : -60),
        y: (i) => (i % 2 ? -40 : 40),
        duration: 6,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
        stagger: 0.8,
      });
    }, root);
    return () => ctx.revert();
  }, []);

  const shuffleAll = () => {
    const pool = data.featured.length ? data.featured : data.latest;
    if (!pool.length) return;
    const idx = Math.floor(Math.random() * pool.length);
    usePlayer.getState().playTrack(pool[idx], pool);
    if (!usePlayer.getState().shuffle) usePlayer.getState().toggleShuffle();
  };

  return (
    <div ref={root}>
      <div className="relative mb-12 overflow-hidden rounded-3xl p-8 sm:p-12" style={{ background: "linear-gradient(120deg,#064e3b 0%,#1e3a8a 50%,#6b21a8 100%)" }}>
        <div className="hero-blob pointer-events-none absolute -right-10 -top-10 h-64 w-64 rounded-full bg-emerald-400/30 blur-3xl" />
        <div className="hero-blob pointer-events-none absolute bottom-0 left-1/3 h-56 w-56 rounded-full bg-fuchsia-500/30 blur-3xl" />
        <p className="hero-in relative text-sm font-semibold uppercase tracking-[0.3em] text-white/70">{greeting}</p>
        <h1 className="hero-in relative mt-2 text-4xl font-black leading-[1.05] sm:text-6xl">
          {data.total.toLocaleString("ru-RU")}+ треков<br />
          <span className="bg-gradient-to-r from-emerald-300 to-cyan-200 bg-clip-text text-transparent">в одном плеере</span>
        </h1>
        <p className="hero-in relative mt-4 max-w-xl text-sm text-white/75 sm:text-base">
          Yeat, Juice WRLD, Estekid, Kodak Black, Ken Carson, Playboi Carti и десятки других исполнителей. Перенесите любимый плейлист из Spotify, SoundCloud или YouTube по ссылке.
        </p>
        <div className="hero-in relative mt-7 flex flex-wrap gap-3">
          <button onClick={() => playFrom(data.featured.length ? data.featured : data.latest, 0)} className="flex items-center gap-2 rounded-full bg-emerald-400 px-6 py-3 font-bold text-black transition hover:scale-105 hover:bg-emerald-300">
            <Play size={18} className="fill-black" /> Слушать
          </button>
          <button onClick={shuffleAll} className="flex items-center gap-2 rounded-full border border-white/30 bg-white/5 px-6 py-3 font-semibold backdrop-blur transition hover:scale-105 hover:bg-white/15">
            <Shuffle size={18} /> Случайный микс
          </button>
        </div>
      </div>

      {data.artists.length > 0 && (
        <Shelf title="Исполнители">
          <HorizontalRow>
            {data.artists.map((a) => (
              <ArtistBubble key={a.name} artist={a} onClick={() => onArtist(a.name)} />
            ))}
          </HorizontalRow>
        </Shelf>
      )}

      {data.latest.length > 0 && (
        <Shelf title="Новые релизы">
          <HorizontalRow>
            {data.latest.map((t, i) => (
              <TrackCard key={t.id} track={t} onPlay={() => playFrom(data.latest, i)} />
            ))}
          </HorizontalRow>
        </Shelf>
      )}

      {data.featured.length > 0 && (
        <Shelf title="Рекомендации для вас">
          <TrackList tracks={data.featured.slice(0, 30)} onPlay={(i) => playFrom(data.featured.slice(0, 30), i)} onArtist={onArtist} />
        </Shelf>
      )}
    </div>
  );
}
