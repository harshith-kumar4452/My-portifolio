"use client";

import Link from "next/link";
import { Moon, Sun } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { VoiceSwitch } from "@/components/voice/buttons";

function LocalClock() {
  const [time, setTime] = useState("");
  useEffect(() => {
    let timer: number;
    const format = new Intl.DateTimeFormat("en-GB", { timeStyle: "medium", hourCycle: "h23" });
    const tick = () => {
      clearTimeout(timer);
      if (document.hidden) return;
      setTime(format.format(new Date()));
      timer = window.setTimeout(tick, 1000 - Date.now() % 1000);
    };
    tick();
    document.addEventListener("visibilitychange", tick);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", tick); };
  }, []);
  return <time className="local-time" title="Your local time">{time}</time>;
}

function ThemeSwitch() {
  const [light, setLight] = useState(false);
  useEffect(() => {
    setLight(document.documentElement.dataset.theme === "light");
  }, []);
  function change() {
    const value = light ? "dark" : "light";
    document.documentElement.dataset.theme = value;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", light ? "#101112" : "#faf8f1");
    setLight(!light);
    try { localStorage.setItem("hk-theme", value); } catch { /* Private browsing */ }
  }
  const label = light ? "Switch to dark mode" : "Switch to light mode";
  return <button type="button" onClick={change} className="theme-switch" title={label} aria-label={label}>
    <Sun size={20} aria-hidden /><Moon size={19} aria-hidden />
  </button>;
}

export function Nav({ items, voice }: { items: { id: string; label: string }[]; voice: boolean }) {
  const toggle = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("");

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: "-45% 0px -50% 0px" },
    );
    document.querySelectorAll("main section[id]").forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    const wide = matchMedia("(min-width: 901px)");
    const reset = () => { if (wide.matches) setOpen(false); };
    wide.addEventListener("change", reset);
    addEventListener("keydown", close);
    document.documentElement.classList.add("menu-open");
    return () => {
      wide.removeEventListener("change", reset);
      removeEventListener("keydown", close);
      document.documentElement.classList.remove("menu-open");
    };
  }, [open]);

  return (
    <header className="nav" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <div className="identity"><Link className="brand" onClick={() => setOpen(false)} href="/#home" aria-label="Harshith, home">HARSHITH</Link>
        <LocalClock />
      </div>
      <button type="button" className="menu-button" ref={toggle} aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
        {open ? "Close" : "Menu"}
      </button>
      <nav id="menu" className={open ? "open" : ""} aria-label="Main">
        {items.map((n) => (
          <Link key={n.id} href={`/#${n.id}`} aria-current={active === n.id ? "true" : undefined} onClick={() => setOpen(false)}>
            {n.label}
          </Link>
        ))}
      </nav>
      <ThemeSwitch />
      {voice && <VoiceSwitch />}
    </header>
  );
}
