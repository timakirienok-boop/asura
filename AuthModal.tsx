"use client";

import { useEffect, useRef, useState, type FormEvent, type ClipboardEvent, type KeyboardEvent } from "react";
import gsap from "gsap";
import { X, Mail, Lock, UserRound, ShieldCheck, LoaderCircle, ArrowLeft } from "lucide-react";
import { useApp } from "@/store/app";

type Mode = "login" | "register";
type Step = "form" | "code";

export default function AuthModal() {
  const { authOpen, authMode, closeAuth, setUser, toast } = useApp();
  const [mode, setMode] = useState<Mode>(authMode);
  const [step, setStep] = useState<Step>("form");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [digits, setDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const overlay = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  // Reset when opened
  useEffect(() => {
    if (authOpen) {
      setMode(authMode);
      setStep("form");
      setError("");
      setDigits(["", "", "", "", "", ""]);
    }
  }, [authOpen, authMode]);

  // Open animation
  useEffect(() => {
    if (!authOpen) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(overlay.current, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power2.out" });
      gsap.fromTo(
        card.current,
        { y: 70, scale: 0.9, opacity: 0, rotateX: 12 },
        { y: 0, scale: 1, opacity: 1, rotateX: 0, duration: 0.7, ease: "back.out(1.4)" },
      );
    }, overlay);
    return () => ctx.revert();
  }, [authOpen]);

  // Step transition animation
  useEffect(() => {
    if (!authOpen) return;
    gsap.fromTo(".auth-step", { x: 40, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: "power3.out" });
    if (step === "code") setTimeout(() => inputs.current[0]?.focus(), 350);
  }, [step, authOpen]);

  // Resend cooldown ticker
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  if (!authOpen) return null;

  const fail = (message: string) => {
    setError(message);
    gsap.fromTo(card.current, { x: -10 }, { x: 0, duration: 0.7, ease: "elastic.out(1, 0.3)" });
  };

  const finishLogin = (user: { id: number; email: string; name: string | null }) => {
    setUser(user);
    closeAuth();
    toast(`Добро пожаловать${user.name ? `, ${user.name}` : ""}!`, "success");
  };

  const submitForm = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      if (mode === "register") {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, name }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Ошибка регистрации");
        setStep("code");
        setCooldown(60);
        toast("Код подтверждения отправлен на почту", "success");
      } else {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json();
        if (res.status === 403 && data.needsVerification) {
          setStep("code");
          setCooldown(60);
          toast("Аккаунт не подтверждён — отправили новый код", "info");
          return;
        }
        if (!res.ok) throw new Error(data.error ?? "Ошибка входа");
        finishLogin(data.user);
      }
    } catch (err) {
      fail(err instanceof Error ? err.message : "Что-то пошло не так");
    } finally {
      setLoading(false);
    }
  };

  const verify = async (code: string) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Неверный код");
      finishLogin(data.user);
    } catch (err) {
      fail(err instanceof Error ? err.message : "Неверный код");
      setDigits(["", "", "", "", "", ""]);
      inputs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    try {
      const res = await fetch("/api/auth/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setCooldown(60);
      toast("Новый код отправлен", "success");
    } catch (err) {
      fail(err instanceof Error ? err.message : "Не удалось отправить код");
    }
  };

  const setDigit = (i: number, value: string) => {
    const v = value.replace(/\D/g, "").slice(-1);
    const next = [...digits];
    next[i] = v;
    setDigits(next);
    if (v && i < 5) inputs.current[i + 1]?.focus();
    if (next.every((d) => d) ) void verify(next.join(""));
  };

  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) inputs.current[i - 1]?.focus();
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!text) return;
    e.preventDefault();
    const next = ["", "", "", "", "", ""].map((_, i) => text[i] ?? "");
    setDigits(next);
    inputs.current[Math.min(text.length, 5)]?.focus();
    if (text.length === 6) void verify(text);
  };

  return (
    <div
      ref={overlay}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
      onMouseDown={(e) => e.target === e.currentTarget && closeAuth()}
    >
      <div
        ref={card}
        className="relative w-full max-w-md overflow-hidden rounded-3xl border border-white/10 bg-[#121218]/95 p-8 shadow-[0_30px_100px_rgba(0,0,0,0.6)]"
        style={{ perspective: 800 }}
      >
        <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-48 -translate-x-1/2 rounded-full bg-emerald-500/30 blur-3xl" />
        <button onClick={closeAuth} className="absolute right-4 top-4 rounded-full p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white" aria-label="Закрыть">
          <X size={18} />
        </button>

        {step === "form" && (
          <div className="auth-step relative">
            <div className="mb-6 flex items-center gap-2">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-400 text-black">
                <ShieldCheck size={20} />
              </span>
              <div>
                <h2 className="text-xl font-bold">{mode === "login" ? "Войдите в Waveline" : "Создайте аккаунт"}</h2>
                <p className="text-sm text-zinc-400">Слушайте музыку без ограничений</p>
              </div>
            </div>

            <div className="relative mb-6 grid grid-cols-2 rounded-full bg-white/5 p-1 text-sm font-semibold">
              {(["login", "register"] as Mode[]).map((m) => (
                <button
                  key={m}
                  onClick={() => {
                    setMode(m);
                    setError("");
                  }}
                  className={`relative z-10 rounded-full py-2 transition ${mode === m ? "text-black" : "text-zinc-300 hover:text-white"}`}
                >
                  {m === "login" ? "Вход" : "Регистрация"}
                </button>
              ))}
              <span
                className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-emerald-400 transition-transform duration-300"
                style={{ transform: mode === "login" ? "translateX(0)" : "translateX(100%)" }}
              />
            </div>

            <form onSubmit={submitForm} className="space-y-3">
              {mode === "register" && (
                <label className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 focus-within:border-emerald-400/60">
                  <UserRound size={18} className="text-zinc-400" />
                  <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Имя (необязательно)" className="w-full bg-transparent text-sm outline-none placeholder:text-zinc-500" />
                </label>
              )}
              <label className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 focus-within:border-emerald-400/60">
                <Mail size={18} className="text-zinc-400" />
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="w-full bg-transparent text-sm outline-none placeholder:text-zinc-500" />
              </label>
              <label className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 focus-within:border-emerald-400/60">
                <Lock size={18} className="text-zinc-400" />
                <input type="password" required minLength={mode === "register" ? 8 : 1} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={mode === "register" ? "Пароль (минимум 8 символов)" : "Пароль"} className="w-full bg-transparent text-sm outline-none placeholder:text-zinc-500" />
              </label>

              {error && <p className="text-sm text-rose-400">{error}</p>}

              <button disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-400 py-3 font-bold text-black transition hover:scale-[1.02] hover:bg-emerald-300 active:scale-[0.98] disabled:opacity-60">
                {loading && <LoaderCircle size={18} className="animate-spin" />}
                {mode === "login" ? "Войти" : "Получить код на почту"}
              </button>
            </form>
          </div>
        )}

        {step === "code" && (
          <div className="auth-step relative">
            <button onClick={() => setStep("form")} className="mb-4 flex items-center gap-1 text-sm text-zinc-400 hover:text-white">
              <ArrowLeft size={16} /> Назад
            </button>
            <h2 className="text-xl font-bold">Подтвердите почту</h2>
            <p className="mt-1 text-sm text-zinc-400">
              Мы отправили 6-значный код на <span className="text-white">{email}</span>
            </p>

            <div className="mt-6 flex justify-between gap-2" onPaste={onPaste}>
              {digits.map((d, i) => (
                <input
                  key={i}
                  ref={(el) => {
                    inputs.current[i] = el;
                  }}
                  value={d}
                  inputMode="numeric"
                  maxLength={1}
                  onChange={(e) => setDigit(i, e.target.value)}
                  onKeyDown={(e) => onKey(i, e)}
                  className="h-14 w-12 rounded-2xl border border-white/10 bg-white/5 text-center text-2xl font-bold outline-none transition focus:border-emerald-400 focus:bg-emerald-400/10"
                />
              ))}
            </div>

            {error && <p className="mt-4 text-sm text-rose-400">{error}</p>}
            {loading && (
              <div className="mt-4 flex items-center gap-2 text-sm text-zinc-300">
                <LoaderCircle size={16} className="animate-spin" /> Проверяем код...
              </div>
            )}

            <div className="mt-6 flex items-center justify-between text-sm">
              <span className="text-zinc-500">Не пришло письмо?</span>
              <button disabled={cooldown > 0} onClick={resend} className="font-semibold text-emerald-400 disabled:text-zinc-500">
                {cooldown > 0 ? `Отправить снова через ${cooldown}с` : "Отправить снова"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
