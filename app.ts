"use client";

import { create } from "zustand";
import type { PlaylistSummary, PublicUser } from "@/lib/types";

export type Toast = { id: number; message: string; type: "success" | "error" | "info" };

type AppState = {
  user: PublicUser | null;
  likedIds: Set<number>;
  playlists: PlaylistSummary[];
  authOpen: boolean;
  authMode: "login" | "register";
  importOpen: boolean;
  toasts: Toast[];
  setUser: (u: PublicUser | null) => void;
  refreshLikes: () => Promise<void>;
  refreshPlaylists: () => Promise<void>;
  toggleLike: (trackId: number) => Promise<void>;
  openAuth: (mode?: "login" | "register") => void;
  closeAuth: () => void;
  openImport: () => void;
  closeImport: () => void;
  toast: (message: string, type?: Toast["type"]) => void;
  dismissToast: (id: number) => void;
};

let toastSeq = 0;

export const useApp = create<AppState>((set, get) => ({
  user: null,
  likedIds: new Set(),
  playlists: [],
  authOpen: false,
  authMode: "login",
  importOpen: false,
  toasts: [],

  setUser: (u) => {
    set({ user: u });
    if (u) {
      void get().refreshLikes();
      void get().refreshPlaylists();
    } else {
      set({ likedIds: new Set(), playlists: [] });
    }
  },

  refreshLikes: async () => {
    if (!get().user) return;
    const res = await fetch("/api/likes", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as { tracks: { id: number }[] };
    set({ likedIds: new Set(data.tracks.map((t) => t.id)) });
  },

  refreshPlaylists: async () => {
    if (!get().user) return;
    const res = await fetch("/api/playlists", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as { playlists: PlaylistSummary[] };
    set({ playlists: data.playlists });
  },

  toggleLike: async (trackId) => {
    if (!get().user) {
      get().openAuth("login");
      get().toast("Войдите, чтобы добавлять треки в медиатеку", "info");
      return;
    }
    const liked = !get().likedIds.has(trackId);
    const next = new Set(get().likedIds);
    if (liked) next.add(trackId);
    else next.delete(trackId);
    set({ likedIds: next });
    const res = await fetch("/api/likes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trackId, liked }),
    });
    if (!res.ok) {
      // rollback
      const rollback = new Set(get().likedIds);
      if (liked) rollback.delete(trackId);
      else rollback.add(trackId);
      set({ likedIds: rollback });
      get().toast("Не удалось сохранить лайк", "error");
    }
  },

  openAuth: (mode = "login") => set({ authOpen: true, authMode: mode }),
  closeAuth: () => set({ authOpen: false }),
  openImport: () => set({ importOpen: true }),
  closeImport: () => set({ importOpen: false }),

  toast: (message, type = "info") => {
    const id = ++toastSeq;
    set((s) => ({ toasts: [...s.toasts, { id, message, type }] }));
    setTimeout(() => get().dismissToast(id), 3800);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
