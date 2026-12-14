"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { Home, Search, Library, Heart, Plus, Link2, LogIn, LogOut } from "lucide-react";
import { useApp } from "@/store/app";
import { usePlayer } from "@/store/player";
import Cover from "@/components/Cover";
import type { View } from "@/lib/view";

type Props = {
  view: View;
  onNavigate: (v: View) => void;
};

export default function Sidebar({ view, onNavigate }: Props) {
  const { user, playlists, openAuth, openImport, toast, refreshPlaylists, likedIds } = useApp();
  const root = useRef<HTMLElement>(null);
  const isPlaying = usePlayer((s) => s.isPlaying);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from(".side-item", { x: -24, opacity: 0, stagger: 0.06, duration: 0.6, ease: "power3.out", delay: 0.1 });
    }, root);
    return () => ctx.revert();
  }, []);

  useEffect(() => {
    gsap.fromTo(".pl-item", { x: -16, opacity: 0 }, { x: 0, opacity: 1, stagger: 0.04, duration: 0.45, ease: "power2.out" });
  }, [playlists.length]);

  const createPlaylist = async () => {
    if (!user) {
      openAuth("login");
      return;
    }
    const name = window.prompt("Название плейлиста", `Мой плейлист #${playlists.length + 1}`);
    if (!name) return;
    const res = await fetch("/api/playlists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    if (!res.ok) return toast(data.error ?? "Ошибка", "error");
    await refreshPlaylists();
    onNavigate({ kind: "playlist", id: data.playlist.id });
    toast("Плейлист создан", "success");
  };

  const navItem = (active: boolean) =>
    `side-item group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition ${
      active ? "bg-white/10 text-white" : "text-zinc-400 hover:bg-white/5 hover:text-white"
    }`;

  return (
    <aside ref={root} className="hidden h-full w-64 shrink-0 flex-col gap-2 bg-black p-2 md:flex">
      <div className="rounded-xl bg-[#0d0d12] p-2">
        <div className="side-item flex items-center gap-2 px-3 py-3">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-400 shadow-[0_0_24px_rgba(30,215,96,0.45)]">
            <span className="flex items-end gap-[2px]">
              <span className="h-3 w-[3px] rounded bg-black" />
              <span className="h-5 w-[3px] rounded bg-black" />
              <span className="h-2.5 w-[3px] rounded bg-black" />
            </span>
          </span>
          <span className="text-xl font-black tracking-tight">Waveline</span>
        </div>
        <nav className="mt-1 flex flex-col gap-1">
          <button className={navItem(view.kind === "home")} onClick={() => onNavigate({ kind: "home" })}>
            <Home size={20} /> Главная
          </button>
          <button className={navItem(view.kind === "search")} onClick={() => onNavigate({ kind: "search" })}>
            <Search size={20} /> Поиск
          </button>
          <button className={navItem(view.kind === "liked")} onClick={() => (user ? onNavigate({ kind: "liked" }) : openAuth("login"))}>
            <Library size={20} /> Медиатека
          </button>
          <button className={navItem(false)} onClick={openImport}>
            <Link2 size={20} /> Импорт по ссылке
          </button>
        </nav>
      </div>

      <div className="flex min-h-0 flex-1 flex-col rounded-xl bg-[#0d0d12] p-2">
        <div className="side-item flex items-center justify-between px-3 py-2">
          <span className="text-xs font-bold uppercase tracking-widest text-zinc-500">Плейлисты</span>
          <button onClick={createPlaylist} className="rounded-full p-1 text-zinc-400 transition hover:bg-white/10 hover:text-white" aria-label="Создать плейлист" title="Создать плейлист">
            <Plus size={18} />
          </button>
        </div>

        <button
          onClick={() => (user ? onNavigate({ kind: "liked" }) : openAuth("login"))}
          className={`pl-item side-item mt-1 flex items-center gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-white/5 ${view.kind === "liked" ? "bg-white/10" : ""}`}
        >
          <span className="grid h-11 w-11 place-items-center rounded-md bg-gradient-to-br from-indigo-500 via-fuchsia-500 to-rose-400">
            <Heart size={18} className="fill-white text-white" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">Любимые треки</span>
            <span className="block text-xs text-zinc-500">{user ? `${likedIds.size} треков` : "Войдите, чтобы видеть"}</span>
          </span>
        </button>

        <div className="scrollbar-thin mt-1 flex-1 space-y-1 overflow-y-auto pr-1">
          {playlists.map((pl) => {
            const active = view.kind === "playlist" && view.id === pl.id;
            return (
              <button
                key={pl.id}
                onClick={() => onNavigate({ kind: "playlist", id: pl.id })}
                className={`pl-item flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-white/5 ${active ? "bg-white/10" : ""}`}
              >
                <Cover src={pl.coverUrl} seed={pl.name} className="h-11 w-11" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{pl.name}</span>
                  <span className="block truncate text-xs text-zinc-500">Плейлист · {pl.trackCount} треков</span>
                </span>
              </button>
            );
          })}
          {user && playlists.length === 0 && (
            <p className="px-3 py-4 text-xs leading-relaxed text-zinc-500">
              Создайте плейлист или импортируйте его из Spotify, Apple Music, SoundCloud или YouTube.
            </p>
          )}
        </div>
      </div>

      <div className="rounded-xl bg-[#0d0d12] p-2">
        {user ? (
          <div className="side-item flex items-center gap-3 px-2 py-2">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-emerald-400 to-cyan-400 text-sm font-black text-black">
              {(user.name ?? user.email).slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{user.name ?? "Слушатель"}</span>
              <span className="block truncate text-xs text-zinc-500">{user.email}</span>
            </span>
            <button onClick={async () => { await fetch("/api/auth/me", { method: "DELETE" }); useApp.getState().setUser(null); toast("Вы вышли из аккаунта"); }} className="rounded-full p-2 text-zinc-400 hover:bg-white/10 hover:text-white" aria-label="Выйти" title="Выйти">
              <LogOut size={18} />
            </button>
          </div>
        ) : (
          <button onClick={() => openAuth("register")} className="side-item flex w-full items-center justify-center gap-2 rounded-full bg-white py-2.5 text-sm font-bold text-black transition hover:scale-[1.02]">
            <LogIn size={18} /> Войти / Регистрация
          </button>
        )}
        {isPlaying && <span className="sr-only">Воспроизведение</span>}
      </div>
    </aside>
  );
}

