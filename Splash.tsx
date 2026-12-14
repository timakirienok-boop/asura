"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

const LETTERS = "Waveline".split("");
const BARS = 14;

// Full-screen GSAP intro. Shown on every app launch; exits only when the app is ready
// (user session + catalog loaded) and the minimum brand animation time has passed.
export default function Splash({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const pct = useRef<HTMLSpanElement>(null);
  const minTimeDone = useRef(false);
  const readyRef = useRef(false);
  const exiting = useRef(false);
  const doneRef = useRef(onDone);
  const progress = useRef({ p: 0 });
  const tryExitRef = useRef<() => void>(() => {});

  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    readyRef.current = ready;
    tryExitRef.current();
  }, [ready]);

  useEffect(() => {
    const ctx = gsap.context(() => {
      const bars = gsap.utils.toArray<HTMLElement>(".splash-bar");

      gsap.from(".splash-bar", {
        scaleY: 0,
        transformOrigin: "50% 100%",
        stagger: 0.05,
        duration: 0.7,
        ease: "back.out(2)",
      });
      bars.forEach((el) => {
        gsap.to(el, {
          scaleY: () => gsap.utils.random(0.2, 1),
          duration: () => gsap.utils.random(0.3, 0.7),
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
          delay: 1.3,
        });
      });

      gsap.from(".splash-letter", {
        y: 80,
        opacity: 0,
        rotateX: -90,
        stagger: 0.06,
        duration: 0.9,
        ease: "power4.out",
        delay: 0.3,
      });
      gsap.from(".splash-tag", { opacity: 0, letterSpacing: "0.8em", duration: 1.6, delay: 0.9, ease: "power2.out" });
      gsap.from(".splash-progress", { opacity: 0, y: 10, duration: 0.6, delay: 0.6 });

      gsap.to(".splash-blob", {
        x: () => gsap.utils.random(-120, 120),
        y: () => gsap.utils.random(-90, 90),
        scale: () => gsap.utils.random(0.8, 1.25),
        duration: 4,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
        stagger: { each: 0.6, from: "random" },
      });

      const paint = () => {
        const v = Math.round(progress.current.p);
        if (bar.current) bar.current.style.width = `${v}%`;
        if (pct.current) pct.current.textContent = `${v}%`;
      };

      gsap.to(progress.current, { p: 85, duration: 2.4, ease: "power1.inOut", onUpdate: paint });

      const minTimer = window.setTimeout(() => {
        minTimeDone.current = true;
        tryExitRef.current();
      }, 2600);

      tryExitRef.current = () => {
        if (!minTimeDone.current || !readyRef.current || exiting.current) return;
        exiting.current = true;
        const tl = gsap.timeline({ onComplete: () => doneRef.current() });
        tl.to(progress.current, { p: 100, duration: 0.4, ease: "power2.out", onUpdate: paint })
          .to(".splash-letter", { y: -30, opacity: 0, stagger: 0.03, duration: 0.4, ease: "power2.in" }, "+=0.1")
          .to(".splash-tag, .splash-progress", { opacity: 0, duration: 0.3 }, "<")
          .to(root.current, { yPercent: -100, duration: 0.9, ease: "power4.inOut" }, "-=0.1");
      };

      return () => window.clearTimeout(minTimer);
    }, root);

    return () => ctx.revert();
  }, []);

  return (
    <div
      ref={root}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#050507] text-white"
      aria-label="Загрузка Waveline"
    >
      <div className="splash-blob absolute -left-24 top-10 h-96 w-96 rounded-full bg-emerald-500/25 blur-3xl" />
      <div className="splash-blob absolute -right-20 bottom-0 h-[28rem] w-[28rem] rounded-full bg-fuchsia-600/20 blur-3xl" />
      <div className="splash-blob absolute left-1/3 top-1/2 h-72 w-72 rounded-full bg-cyan-400/15 blur-3xl" />

      <div className="relative z-10 flex h-24 items-end gap-[6px]" style={{ perspective: 600 }}>
        {Array.from({ length: BARS }).map((_, i) => (
          <span
            key={i}
            className="splash-bar block h-full w-[7px] rounded-full bg-gradient-to-t from-emerald-500 via-emerald-400 to-cyan-300 shadow-[0_0_18px_rgba(30,215,96,0.5)]"
          />
        ))}
      </div>

      <h1 className="relative z-10 mt-8 flex text-6xl font-black tracking-tight sm:text-7xl" style={{ perspective: 800 }}>
        {LETTERS.map((ch, i) => (
          <span key={i} className="splash-letter inline-block bg-gradient-to-r from-white via-emerald-200 to-emerald-400 bg-clip-text text-transparent">
            {ch}
          </span>
        ))}
      </h1>
      <p className="splash-tag relative z-10 mt-3 text-xs uppercase tracking-[0.5em] text-zinc-400">
        Музыка без границ
      </p>

      <div className="splash-progress absolute bottom-16 left-1/2 w-72 -translate-x-1/2">
        <div className="mb-2 flex items-center justify-between text-xs text-zinc-400">
          <span>Загружаем каталог</span>
          <span ref={pct}>0%</span>
        </div>
        <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
          <div ref={bar} className="h-full w-0 rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300" />
        </div>
      </div>
    </div>
  );
}
