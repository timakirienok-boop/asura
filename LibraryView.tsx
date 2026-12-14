"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import gsap from "gsap";
import { Play, Heart, Trash2, LogIn } from "lucide-react";
import TrackList from "@/components/TrackList";
import Cover from "@/components/Cover";
import { playFrom } from "@/components/Cards";
import { useApp } from "@/store/app";
import type { PlaylistSummary, Track } from "@/lib/types";
import type { View } from "@/lib/view";

type Props = {
  view: Extract<View, { kind: "liked" } | { kind: "playlist" }>;
  onArtist: (name: string) => void;
  onDeleted: () => void;
};

export default function LibraryView({ view, onArtist, onDeleted }: Props) {
  const { user, openAuth, toast, refreshPlaylists, likedIds } = useApp();
  const [tracks, setTracks] = useState<Track[]>([]);
  const [meta, setMeta] = useState<{ title: string; subtitle: string; cover: string | null; playlistId?: number; source?: string | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const root = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (view.kind === "liked") {
        const res = await fetch("/api/likes", { cache: "no-store" });
        if (!res.ok) throw new Error();
        const data = (await res.json()) as { tracks: Track[] };
        setTracks(data.tracks);
        setMeta({ title: "Любимые треки", subtitle: `${data.tracks.length} треков`, cover: data.tracks[0]?.artworkUrl ?? null });
      } else {
        const res = await fetch(`/api/playlists/${view.id}`, { cache: "no-store" });
        if (!res.ok) throw new Error();
        const data = (await res.json()) as { playlist: PlaylistSummary; tracks: Track[] };
        setTracks(data.tracks);
        setMeta({
          title: data.playlist.name,
          subtitle: data.playlist.description ?? "Плейлист",
          cover: data.playlist.coverUrl ?? data.tracks[0]?.artworkUrl ?? null,
          playlistId: data.playlist.id,
          source: data.playlist.sourceUrl,
        });
      }
    } catch {
      setTracks([]);
      setMeta(null);
    } finally {
      setLoading(false);
    }
  }, [view]);

  useEffect(() => {
    if (user) void load();
    else setLoading(false);
  }, [user, load]);

  useEffect(() => {
    if (!loading) {
      const ctx = gsap.context(() => {
        gsap.fromTo(".lib-head > *", { y: 24, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.08, duration: 0.6, ease: "power3.out" });
      }, root);
      return () => ctx.revert();
    }
  }, [loading, view]);

  // In "Liked songs" the list follows the live like state (unliked tracks disappear instantly)
  const shown = view.kind === "liked" ? tracks.filter((t) => likedIds.has(t.id)) : tracks;

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center gap-5 py-24 text-center">
        <span className="grid h-20 w-20 place-items-center rounded-3xl bg-gradient-to-br from-indigo-500 via-fuchsia-500 to-rose-400">
          <Heart size={36} className="fill-white text-white" />
        </span>
        <h2 className="text-3xl font-black">Ваша медиатека</h2>
        <p className="max-w-md text-zinc-400">Войдите или зарегистрируйтесь, чтобы сохранять треки, создавать плейлисты и импортировать их из других сервисов.</p>
        <button onClick={() => openAuth("register")} className="rounded-full bg-emerald-400 px-6 py-3 font-bold text-black transition hover:scale-105">
          <LogIn className="mr-2 inline" size={18} /> Создать аккаунт
        </button>
      </div>
    );
  }

  if (loading) {
    return <div className="h-48 animate-pulse rounded-3xl bg-white/10" />;
  }

  if (!meta) {
    return <p className="py-20 text-center text-zinc-500">Плейлист не найден</p>;
  }

  const removeTrack = async (t: Track) => {
    if (view.kind !== "playlist") return;
    await fetch(`/api/playlists/${view.id}/tracks?trackId=${t.id}`, { method: "DELETE" });
    setTracks((prev) => prev.filter((x) => x.id !== t.id));
    void refreshPlaylists();
    toast("Трек удалён из плейлиста");
  };

  const deletePlaylist = async () => {
    if (view.kind !== "playlist" || !window.confirm("Удалить плейлист?")) return;
    await fetch(`/api/playlists/${view.id}`, { method: "DELETE" });
    await refreshPlaylists();
    toast("Плейлист удалён");
    onDeleted();
  };

  return (
    <div ref={root}>
      <div className="lib-head relative mb-8 flex flex-col gap-6 overflow-hidden rounded-3xl p-8 sm:flex-row sm:items-end"
        style={{ background: view.kind === "liked" ? "linear-gradient(135deg,#4f46e5 0%,#c026d3 50%,#f43f5e 100%)" : "linear-gradient(135deg,#065f46 0%,#0f172a 100%)" }}>
        <div className="h-44 w-44 shrink-0 overflow-hidden rounded-2xl shadow-[0_25px_60px_rgba(0,0,0,0.6)]">
          {view.kind === "liked" && !meta.cover ? (
            <div className="grid h-full w-full place-items-center bg-white/10"><Heart size={64} className="fill-white" /></div>
          ) : (
            <Cover src={meta.cover} seed={meta.title} className="h-full w-full" rounded="rounded-2xl" />
          )}
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-widest text-white/80">{view.kind === "liked" ? "Медиатека" : "Плейлист"}</p>
          <h1 className="mt-1 truncate text-4xl font-black sm:text-6xl">{meta.title}</h1>
          <p className="mt-2 line-clamp-2 text-sm text-white/75">{meta.subtitle}</p>
          {meta.source && <p className="mt-1 truncate text-xs text-white/50">Импортировано из: {meta.source}</p>}
          <div className="mt-5 flex flex-wrap gap-3">
            <button onClick={() => playFrom(tracks, 0)} disabled={!tracks.length} className="flex items-center gap-2 rounded-full bg-emerald-400 px-6 py-3 font-bold text-black transition hover:scale-105 disabled:opacity-40">
              <Play size={18} className="fill-black" /> Слушать
            </button>
            {view.kind === "playlist" && (
              <button onClick={deletePlaylist} className="flex items-center gap-2 rounded-full border border-white/30 px-5 py-3 font-semibold transition hover:scale-105 hover:bg-rose-500/20">
                <Trash2 size={16} /> Удалить
              </button>
            )}
          </div>
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="py-16 text-center text-zinc-500">
          {view.kind === "liked" ? "Нажмите ♥ у любого трека, чтобы он появился здесь" : "В плейлисте пока нет треков. Добавляйте их кнопкой «+» у трека."}
        </p>
      ) : (
        <TrackList
          tracks={shown}
          onPlay={(i) => playFrom(shown, i)}
          onArtist={onArtist}
          onRemove={view.kind === "playlist" ? removeTrack : undefined}
        />
      )}
    </div>
  );
}
