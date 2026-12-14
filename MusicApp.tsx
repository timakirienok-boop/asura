"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { Search, Home, Library, Link2, ArrowLeft, X, CheckCircle2, AlertTriangle, Info, LoaderCircle } from "lucide-react";
import Splash from "@/components/Splash";
import Sidebar from "@/components/Sidebar";
import PlayerBar from "@/components/PlayerBar";
import NowPlaying from "@/components/NowPlaying";
import AuthModal from "@/components/AuthModal";
import ImportModal from "@/components/ImportModal";
import HomeView, { type CatalogData } from "@/components/views/HomeView";
import SearchView from "@/components/views/SearchView";
import ArtistView from "@/components/views/ArtistView";
import LibraryView from "@/components/views/LibraryView";
import { useApp } from "@/store/app";
import type { PublicUser } from "@/lib/types";
import type { View } from "@/lib/view";

export default function MusicApp() {
  const [booted, setBooted] = useState(false);
  const [ready, setReady] = useState(false);
  const [catalog, setCatalog] = useState<CatalogData | null>(null);
  const [view, setView] = useState<View>({ kind: "home" });
  const [history, setHistory] = useState<View[]>([]);
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const mainRef = useRef<HTMLElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const setUser = useApp((s) => s.setUser);
  const openImport = useApp((s) => s.openImport);
  const openAuth = useApp((s) => s.openAuth);
  const user = useApp((s) => s.user);

  // Boot: session + catalog are fetched in parallel while the splash plays.
  useEffect(() => {
    let cancelled = false;
    const fallback = window.setTimeout(() => !cancelled && setReady(true), 25000);
    (async () => {
      const [me, cat] = await Promise.allSettled([
        fetch("/api/auth/me", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/catalog", { cache: "no-store" }).then((r) => r.json()),
      ]);
      if (cancelled) return;
      if (me.status === "fulfilled") setUser((me.value.user as PublicUser) ?? null);
      if (cat.status === "fulfilled") setCatalog(cat.value as CatalogData);
      window.clearTimeout(fallback);
      setReady(true);
    })();
    return () => {
      cancelled = true;
      window.clearTimeout(fallback);
    };
  }, [setUser]);

  // Debounce the search box
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query), 350);
    return () => clearTimeout(t);
  }, [query]);

  const navigate = useCallback(
    (next: View) => {
      setView((prev) => {
        if (JSON.stringify(prev) !== JSON.stringify(next)) setHistory((h) => [...h.slice(-30), prev]);
        return next;
      });
      mainRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    },
    [],
  );

  const goBack = () => {
    setHistory((h) => {
      const copy = [...h];
      const prev = copy.pop();
      if (prev) setView(prev);
      return copy;
    });
  };

  // Typing in the search box switches to the search view
  useEffect(() => {
    if (debounced.trim().length >= 2) {
      setView((prev) => {
        if (prev.kind === "search") return prev;
        setHistory((h) => [...h.slice(-30), prev]);
        return { kind: "search" };
      });
    }
  }, [debounced]);

  // Reveal the app after the splash
  useEffect(() => {
    if (!booted) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(shellRef.current, { opacity: 0, scale: 0.98 }, { opacity: 1, scale: 1, duration: 0.8, ease: "power3.out" });
      gsap.fromTo(".topbar-item", { y: -16, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.07, duration: 0.6, ease: "power3.out" });
    }, shellRef);
    return () => ctx.revert();
  }, [booted]);

  // Animate each view change
  useEffect(() => {
    if (!booted) return;
    gsap.fromTo(".view-content", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" });
  }, [view, booted]);

  const renderView = () => {
    switch (view.kind) {
      case "home":
        return catalog ? (
          <HomeView data={catalog} onArtist={(name) => navigate({ kind: "artist", name })} />
        ) : (
          <div className="grid h-64 place-items-center text-zinc-400">
            <LoaderCircle className="animate-spin" />
          </div>
        );
      case "search":
        return <SearchView query={debounced} onQuery={(q) => setQuery(q)} onArtist={(name) => navigate({ kind: "artist", name })} />;
      case "artist":
        return <ArtistView key={view.name} name={view.name} onArtist={(name) => navigate({ kind: "artist", name })} />;
      case "liked":
      case "playlist":
        return (
          <LibraryView
            key={view.kind === "playlist" ? `pl-${view.id}` : "liked"}
            view={view}
            onArtist={(name) => navigate({ kind: "artist", name })}
            onDeleted={() => navigate({ kind: "home" })}
          />
        );
    }
  };

  return (
    <>
      <div ref={shellRef} className="app-shell flex h-screen overflow-hidden bg-black text-white">
        <Sidebar view={view} onNavigate={navigate} />

        <div className="relative flex min-w-0 flex-1 flex-col bg-gradient-to-b from-[#1b1b33] via-[#0a0a10] to-[#050507]">
          <header className="topbar-item sticky top-0 z-30 flex items-center gap-3 px-4 py-3 backdrop-blur-md sm:px-6">
            <button onClick={goBack} disabled={history.length === 0} className="topbar-item grid h-9 w-9 shrink-0 place-items-center rounded-full bg-black/50 text-zinc-300 transition hover:scale-105 hover:bg-white/10 hover:text-white disabled:opacity-30" aria-label="Назад">
              <ArrowLeft size={18} />
            </button>
            <div className="flex items-center gap-1 md:hidden">
              <button onClick={() => navigate({ kind: "home" })} className="grid h-9 w-9 place-items-center rounded-full bg-black/50 text-zinc-300" aria-label="Главная"><Home size={18} /></button>
              <button onClick={() => navigate({ kind: "liked" })} className="grid h-9 w-9 place-items-center rounded-full bg-black/50 text-zinc-300" aria-label="Медиатека"><Library size={18} /></button>
            </div>

            <div className="topbar-item group relative min-w-0 flex-1 max-w-xl">
              <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500 transition group-focus-within:text-emerald-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => query.trim().length >= 2 && navigate({ kind: "search" })}
                placeholder="Треки, исполнители, альбомы"
                className="w-full rounded-full border border-transparent bg-white/10 py-2.5 pl-11 pr-10 text-sm outline-none transition placeholder:text-zinc-500 focus:border-emerald-400/50 focus:bg-white/15 focus:shadow-[0_0_30px_rgba(30,215,96,0.15)]"
                aria-label="Поиск"
              />
              {query && (
                <button onClick={() => { setQuery(""); setDebounced(""); }} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-zinc-400 hover:bg-white/10 hover:text-white" aria-label="Очистить">
                  <X size={16} />
                </button>
              )}
            </div>

            <button onClick={openImport} className="topbar-item hidden shrink-0 items-center gap-2 rounded-full bg-white/10 px-4 py-2.5 text-sm font-semibold transition hover:scale-105 hover:bg-white/20 sm:flex">
              <Link2 size={16} /> Импорт
            </button>

            {user ? (
              <button onClick={() => navigate({ kind: "liked" })} className="topbar-item grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-emerald-400 to-cyan-400 font-black text-black transition hover:scale-105" aria-label="Профиль">
                {(user.name ?? user.email).slice(0, 1).toUpperCase()}
              </button>
            ) : (
              <div className="topbar-item flex shrink-0 items-center gap-2">
                <button onClick={() => openAuth("login")} className="rounded-full px-4 py-2.5 text-sm font-semibold text-zinc-300 transition hover:scale-105 hover:text-white">Войти</button>
                <button onClick={() => openAuth("register")} className="rounded-full bg-white px-4 py-2.5 text-sm font-bold text-black transition hover:scale-105">Регистрация</button>
              </div>
            )}
          </header>

          <main ref={mainRef} className="scrollbar-thin relative flex-1 overflow-y-auto px-4 pb-44 pt-2 sm:px-6">
            <div className="view-content">{renderView()}</div>
          </main>
        </div>
      </div>

      <PlayerBar onArtist={(name) => navigate({ kind: "artist", name })} />
      <NowPlaying />
      <AuthModal />
      <ImportModal onOpenPlaylist={(id) => navigate({ kind: "playlist", id })} />
      <Toasts />
      {!booted && <Splash ready={ready} onDone={() => setBooted(true)} />}
    </>
  );
}

function Toasts() {
  const toasts = useApp((s) => s.toasts);
  const dismiss = useApp((s) => s.dismissToast);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (toasts.length === 0) return;
    gsap.fromTo(ref.current?.lastElementChild ?? null, { x: 80, opacity: 0, scale: 0.9 }, { x: 0, opacity: 1, scale: 1, duration: 0.5, ease: "back.out(1.6)" });
  }, [toasts.length]);

  return (
    <div ref={ref} className="pointer-events-none fixed right-4 top-20 z-[95] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
      {toasts.map((t) => (
        <div key={t.id} className="pointer-events-auto flex items-start gap-3 rounded-xl border border-white/10 bg-[#1a1a22]/95 p-3 text-sm shadow-2xl backdrop-blur">
          {t.type === "success" && <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-400" />}
          {t.type === "error" && <AlertTriangle size={18} className="mt-0.5 shrink-0 text-rose-400" />}
          {t.type === "info" && <Info size={18} className="mt-0.5 shrink-0 text-cyan-300" />}
          <p className="flex-1 leading-snug">{t.message}</p>
          <button onClick={() => dismiss(t.id)} className="text-zinc-500 hover:text-white" aria-label="Закрыть">
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
