"use client";

import { create } from "zustand";
import type { Track } from "@/lib/types";

export type RepeatMode = "off" | "all" | "one";

// Singleton audio element + Web Audio analyser (drives the live visualiser in NowPlaying).
let audioEl: HTMLAudioElement | null = null;
let audioCtx: AudioContext | null = null;
let analyserNode: AnalyserNode | null = null;

function ensureAudio(): HTMLAudioElement {
  if (!audioEl) {
    audioEl = new Audio();
    audioEl.preload = "auto";
  }
  return audioEl;
}

export function getAnalyser(): AnalyserNode | null {
  return analyserNode;
}

function ensureAnalyser() {
  if (analyserNode || typeof window === "undefined") return;
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = new Ctx();
    const source = audioCtx.createMediaElementSource(ensureAudio());
    analyserNode = audioCtx.createAnalyser();
    analyserNode.fftSize = 256;
    analyserNode.smoothingTimeConstant = 0.8;
    source.connect(analyserNode);
    analyserNode.connect(audioCtx.destination);
  } catch (e) {
    console.warn("[player] analyser unavailable", e);
  }
}

function resumeContext() {
  if (audioCtx && audioCtx.state === "suspended") void audioCtx.resume();
}

function updateMediaSession(track: Track) {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator) || typeof MediaMetadata === "undefined") return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: track.title,
    artist: track.artist,
    album: track.album ?? "",
    artwork: track.artworkUrl ? [{ src: track.artworkUrl, sizes: "600x600", type: "image/jpeg" }] : [],
  });
}

type PlayerState = {
  current: Track | null;
  queue: Track[];
  index: number;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  shuffle: boolean;
  repeat: RepeatMode;
  expanded: boolean;
  playTrack: (track: Track, queue?: Track[]) => void;
  togglePlay: () => void;
  next: () => void;
  prev: () => void;
  seek: (seconds: number) => void;
  setVolume: (v: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setExpanded: (v: boolean) => void;
};

export const usePlayer = create<PlayerState>((set, get) => {
  if (typeof window !== "undefined") {
    const el = ensureAudio();
    el.volume = 0.8;
    el.addEventListener("timeupdate", () => set({ currentTime: el.currentTime }));
    el.addEventListener("loadedmetadata", () =>
      set({ duration: Number.isFinite(el.duration) ? el.duration : 0 }),
    );
    el.addEventListener("play", () => set({ isPlaying: true }));
    el.addEventListener("pause", () => set({ isPlaying: false }));
    el.addEventListener("ended", () => {
      if (get().repeat === "one") {
        el.currentTime = 0;
        void el.play();
      } else {
        get().next();
      }
    });
    el.addEventListener("error", () => {
      // Preview unavailable: skip to the next track after a short pause.
      set({ isPlaying: false });
      setTimeout(() => {
        if (get().current) get().next();
      }, 800);
    });
  }

  const load = (track: Track) => {
    const el = ensureAudio();
    ensureAnalyser();
    resumeContext();
    el.src = `/api/audio?src=${encodeURIComponent(track.previewUrl)}`;
    el.currentTime = 0;
    updateMediaSession(track);
    void el.play().catch(() => set({ isPlaying: false }));
  };

  return {
    current: null,
    queue: [],
    index: 0,
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    volume: 0.8,
    shuffle: false,
    repeat: "off",
    expanded: false,

    playTrack: (track, queue) => {
      const s = get();
      const nextQueue = queue ?? (s.queue.some((t) => t.id === track.id) ? s.queue : [track]);
      const idx = Math.max(0, nextQueue.findIndex((t) => t.id === track.id));
      set({ current: track, queue: nextQueue, index: idx, currentTime: 0, duration: track.durationMs ? track.durationMs / 1000 : 0 });
      load(track);
    },

    togglePlay: () => {
      const { current } = get();
      const el = ensureAudio();
      if (!current) return;
      if (!el.src) {
        load(current);
        return;
      }
      if (el.paused) {
        ensureAnalyser();
        resumeContext();
        void el.play();
      } else {
        el.pause();
      }
    },

    next: () => {
      const { queue, index, shuffle, repeat } = get();
      if (queue.length === 0) return;
      let nextIdx = index + 1;
      if (shuffle && queue.length > 1) {
        do {
          nextIdx = Math.floor(Math.random() * queue.length);
        } while (nextIdx === index);
      }
      if (nextIdx >= queue.length) {
        if (repeat === "all") nextIdx = 0;
        else {
          ensureAudio().pause();
          set({ isPlaying: false });
          return;
        }
      }
      const track = queue[nextIdx];
      set({ current: track, index: nextIdx, currentTime: 0, duration: track.durationMs ? track.durationMs / 1000 : 0 });
      load(track);
    },

    prev: () => {
      const { queue, index } = get();
      const el = ensureAudio();
      if (el.currentTime > 3 || index === 0) {
        el.currentTime = 0;
        return;
      }
      const track = queue[index - 1];
      set({ current: track, index: index - 1, currentTime: 0 });
      load(track);
    },

    seek: (seconds) => {
      const el = ensureAudio();
      el.currentTime = seconds;
      set({ currentTime: seconds });
    },

    setVolume: (v) => {
      ensureAudio().volume = v;
      set({ volume: v });
    },

    toggleShuffle: () => set((s) => ({ shuffle: !s.shuffle })),

    cycleRepeat: () =>
      set((s) => ({ repeat: s.repeat === "off" ? "all" : s.repeat === "all" ? "one" : "off" })),

    setExpanded: (v) => set({ expanded: v }),
  };
});
