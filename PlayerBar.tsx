"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, Repeat1, Volume2, VolumeX, Heart, Maximize2 } from "lucide-react";
import { usePlayer } from "@/store/player";
import { useApp } from "@/store/app";
import Cover from "@/components/Cover";
import { formatTime } from "@/lib/format";

export default function PlayerBar({ onArtist }: { onArtist: (name: string) => void }) {
  const current = usePlayer((s) => s.current);
  const isPlaying = usePlayer((s) => s.isPlaying);
  const currentTime = usePlayer((s) => s.currentTime);
  const duration = usePlayer((s) => s.duration);
  const volume = usePlayer((s) => s.volume);
  const shuffle = usePlayer((s) => s.shuffle);
  const repeat = usePlayer((s) => s.repeat);
  const { togglePlay, next, prev, seek, setVolume, toggleShuffle, cycleRepeat, setExpanded } = usePlayer.getState();
  const liked = useApp((s) => (current ? s.likedIds.has(current.id) : false));
  const toggleLike = useApp((s) => s.toggleLike);
  const [muted, setMuted] = useState(false);
  const [prevVol, setPrevVol] = useState(0.8);

  const coverRef = useRef<HTMLDivElement>(null);
  const playRef = useRef<HTMLButtonElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  // Track change animation: the cover flips in
  useEffect(() => {
    if (!current) return;
    gsap.fromTo(coverRef.current, { scale: 0.7, rotate: -8, opacity: 0 }, { scale: 1, rotate: 0, opacity: 1, duration: 0.6, ease: "back.out(1.6)" });
    gsap.fromTo(".pb-info", { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: "power2.out" });
  }, [current?.id]);

  // Bar slides up on first track
  useEffect(() => {
    if (current) gsap.fromTo(barRef.current, { y: 90, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, ease: "power3.out" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!current]);

  // Play button pulse on state change
  useEffect(() => {
    gsap.fromTo(playRef.current, { scale: 0.85 }, { scale: 1, duration: 0.5, ease: "elastic.out(1,0.4)" });
  }, [isPlaying]);

  const pct = duration ? (currentTime / duration) * 100 : 0;

  const onHeart = () => {
    if (!current) return;
    gsap.fromTo(".pb-heart", { scale: 0.5 }, { scale: 1, duration: 0.6, ease: "elastic.out(1,0.35)" });
    void toggleLike(current.id);
  };

  const toggleMute = () => {
    if (muted) {
      setVolume(prevVol || 0.8);
      setMuted(false);
    } else {
      setPrevVol(volume);
      setVolume(0);
      setMuted(true);
    }
  };

  const RepeatIcon = repeat === "one" ? Repeat1 : Repeat;

  return (
    <div
      ref={barRef}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/5 bg-[#0a0a0e]/90 px-3 py-3 backdrop-blur-xl sm:px-5"
      style={{ opacity: current ? undefined : 0.92 }}
    >
      <div className="grid grid-cols-[1fr_auto] items-center gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] md:gap-6">
        {/* Left: track */}
        <div className="flex min-w-0 items-center gap-3">
          <div ref={coverRef} className="shrink-0">
            <Cover src={current?.artworkUrl} seed={current?.title ?? "waveline"} className="h-14 w-14" />
          </div>
          <div className="pb-info min-w-0">
            {current ? (
              <>
                <button onClick={() => setExpanded(true)} className="block max-w-full truncate text-left text-sm font-semibold hover:underline">
                  {current.title}
                </button>
                <button onClick={() => onArtist(current.artist)} className="block max-w-full truncate text-left text-xs text-zinc-400 hover:text-white hover:underline">
                  {current.artist}
                </button>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold text-zinc-300">Ничего не играет</p>
                <p className="text-xs text-zinc-500">Выберите трек, чтобы начать</p>
              </>
            )}
          </div>
          {current && (
            <button onClick={onHeart} className="pb-heart hidden shrink-0 rounded-full p-2 transition hover:scale-110 sm:block" aria-label="Нравится">
              <Heart size={18} className={liked ? "fill-emerald-400 text-emerald-400" : "text-zinc-400"} />
            </button>
          )}
        </div>

        {/* Center: transport + progress */}
        <div className="col-span-2 row-start-2 flex flex-col items-center gap-2 md:col-span-1 md:row-start-auto">
          <div className="flex items-center gap-4">
            <button onClick={toggleShuffle} className={`hidden rounded-full p-1.5 transition hover:scale-110 sm:block ${shuffle ? "text-emerald-400" : "text-zinc-400 hover:text-white"}`} aria-label="Перемешать">
              <Shuffle size={18} />
            </button>
            <button onClick={prev} disabled={!current} className="rounded-full p-1.5 text-zinc-200 transition hover:scale-110 disabled:opacity-40" aria-label="Предыдущий">
              <SkipBack size={22} className="fill-current" />
            </button>
            <button
              ref={playRef}
              onClick={togglePlay}
              disabled={!current}
              className="grid h-11 w-11 place-items-center rounded-full bg-white text-black shadow-[0_0_30px_rgba(255,255,255,0.25)] transition hover:scale-105 disabled:opacity-40"
              aria-label={isPlaying ? "Пауза" : "Играть"}
            >
              {isPlaying ? <Pause size={20} className="fill-black" /> : <Play size={20} className="ml-0.5 fill-black" />}
            </button>
            <button onClick={next} disabled={!current} className="rounded-full p-1.5 text-zinc-200 transition hover:scale-110 disabled:opacity-40" aria-label="Следующий">
              <SkipForward size={22} className="fill-current" />
            </button>
            <button onClick={cycleRepeat} className={`hidden rounded-full p-1.5 transition hover:scale-110 sm:block ${repeat !== "off" ? "text-emerald-400" : "text-zinc-400 hover:text-white"}`} aria-label="Повтор">
              <RepeatIcon size={18} />
            </button>
          </div>
          <div className="flex w-full max-w-xl items-center gap-3 text-[11px] tabular-nums text-zinc-400">
            <span className="w-9 text-right">{formatTime(currentTime)}</span>
            <div className="group relative flex h-4 flex-1 items-center">
              <div className="absolute inset-x-0 h-1 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300 transition-[width] duration-200" style={{ width: `${pct}%` }} />
              </div>
              <input
                type="range"
                min={0}
                max={duration || 30}
                step={0.1}
                value={currentTime}
                disabled={!current}
                onChange={(e) => seek(Number(e.target.value))}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                aria-label="Перемотка"
              />
              <div
                className="pointer-events-none absolute top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-white opacity-0 shadow transition group-hover:opacity-100"
                style={{ left: `calc(${pct}% - 6px)` }}
              />
            </div>
            <span className="w-9">{formatTime(duration)}</span>
          </div>
        </div>

        {/* Right: volume & expand */}
        <div className="hidden items-center justify-end gap-3 md:flex">
          <button onClick={toggleMute} className="text-zinc-400 transition hover:text-white" aria-label="Звук">
            {muted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={muted ? 0 : volume}
            onChange={(e) => {
              setMuted(false);
              setVolume(Number(e.target.value));
            }}
            className="h-1 w-28 cursor-pointer accent-emerald-400"
            aria-label="Громкость"
          />
          <button
            onClick={() => setExpanded(true)}
            disabled={!current}
            className="ml-2 rounded-full p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
            aria-label="Открыть плеер"
            title="Открыть плеер с клипом и визуализатором"
          >
            <Maximize2 size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
