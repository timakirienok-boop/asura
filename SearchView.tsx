"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { Search, Play } from "lucide-react";
import { Shelf, HorizontalRow, ArtistBubble, playFrom } from "@/components/Cards";
import TrackList from "@/components/TrackList";
import Cover from "@/components/Cover";
import type { ArtistSummary, Track } from "@/lib/types";

const GENRES = [
  { name: "Emo rap", color: "from-indigo-600 to-violet-800" },
  { name: "Trap", color: "from-emerald-600 to-teal-800" },
  { name: "Drill", color: "from-rose-600 to-red-900" },
  { name: "Hip-Hop", color: "from-amber-500 to-orange-800" },
  { name: "Rage", color: "from-fuchsia-600 to-purple-900" },
  { name: "Pop", color: "from-sky-500 to-blue-800" },
  { name: "R&B", color: "from-cyan-600 to-slate-800" },
  { name: "Alternative", color: "from-lime-500 to-green-900" },
];

type SearchData = { tracks: Track[]; artists: ArtistSummary[] };

export default function SearchView({ query, onQuery, onArtist }: { query: string; onQuery: (q: string) => void; onArtist: (name: string) => void }) {
  const [data, setData] = useState<SearchData | null>(null);
  const [loading, setLoading] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const q = query.trim();

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from(".genre-tile", { scale: 0.8, opacity: 0, stagger: 0.04, duration: 0.5, ease: "back.out(1.6)" });
    }, root);
    return () => ctx.revert();
  }, []);

  useEffect(() => {
    if (q.length < 2) {
      setData(null);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((d: SearchData) => {
        setData(d);
        setLoading(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [q]);

  useEffect(() => {
    if (!data) return;
    gsap.fromTo(".search-result", { y: 18, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.05, duration: 0.5, ease: "power2.out" });
  }, [data]);

  return (
    <div ref={root}>
      {q.length < 2 && (
        <>
          <h1 className="mb-6 text-4xl font-black">Поиск</h1>
          <p className="mb-6 max-w-2xl text-zinc-400">
            Ищите треки, исполнителей и альбомы. Результаты объединяют каталог Waveline и живой поиск по музыкальной базе.
          </p>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {GENRES.map((g) => (
              <button
                key={g.name}
                onClick={() => onQuery(g.name)}
                className={`genre-tile relative h-32 overflow-hidden rounded-xl bg-gradient-to-br ${g.color} p-4 text-left text-lg font-black transition duration-300 hover:scale-[1.03] hover:shadow-2xl`}
              >
                {g.name}
                <span className="absolute -bottom-3 -right-3 h-20 w-20 rotate-12 rounded-lg bg-white/15" />
              </button>
            ))}
          </div>
        </>
      )}

      {q.length >= 2 && loading && (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex animate-pulse items-center gap-4 rounded-lg p-2">
              <div className="h-10 w-10 rounded-md bg-white/10" />
              <div className="h-3 w-1/3 rounded bg-white/10" />
            </div>
          ))}
          <p className="pt-2 text-sm text-zinc-500">Ищем «{q}»…</p>
        </div>
      )}

      {q.length >= 2 && !loading && data && (
        <>
          <h1 className="search-result mb-8 text-3xl font-black">
            Результаты по запросу <span className="text-emerald-400">«{q}»</span>
          </h1>

          {data.tracks[0] && (
            <div className="search-result mb-10 flex flex-col gap-6 md:flex-row">
              <button
                onClick={() => playFrom(data.tracks, 0)}
                className="group relative w-full overflow-hidden rounded-2xl bg-white/5 p-6 text-left transition hover:bg-white/10 md:w-96"
              >
                <p className="mb-4 text-sm font-bold text-zinc-300">Лучший результат</p>
                <div className="relative mb-4 aspect-square w-full overflow-hidden rounded-xl shadow-2xl">
                  <Cover src={data.tracks[0].artworkUrl} seed={data.tracks[0].title} className="h-full w-full" rounded="rounded-xl" />
                  <span className="absolute bottom-3 right-3 grid h-14 w-14 place-items-center rounded-full bg-emerald-400 text-black opacity-0 shadow-xl transition duration-300 group-hover:opacity-100">
                    <Play size={24} className="ml-1 fill-black" />
                  </span>
                </div>
                <p className="truncate text-2xl font-black">{data.tracks[0].title}</p>
                <p className="truncate text-sm text-zinc-400">{data.tracks[0].artist}</p>
              </button>

              <div className="min-w-0 flex-1">
                {data.artists.length > 0 && (
                  <Shelf title="Исполнители">
                    <HorizontalRow>
                      {data.artists.map((a) => (
                        <ArtistBubble key={a.name} artist={a} onClick={() => onArtist(a.name)} />
                      ))}
                    </HorizontalRow>
                  </Shelf>
                )}
              </div>
            </div>
          )}

          <Shelf title="Треки">
            {data.tracks.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-16 text-zinc-500">
                <Search size={40} />
                <p>Ничего не найдено. Попробуйте другой запрос.</p>
              </div>
            ) : (
              <TrackList tracks={data.tracks} onPlay={(i) => playFrom(data.tracks, i)} onArtist={onArtist} />
            )}
          </Shelf>
        </>
      )}
    </div>
  );
}
