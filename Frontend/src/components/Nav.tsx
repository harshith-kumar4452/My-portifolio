"use client";

import { Finder, type Entry } from "./Finder";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { scrollToElement } from "@/lib/scroll";
import { Moon, Sun } from "lucide-react";
import { useEffect, useRef, useState, type MouseEvent } from "react";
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
  function change() {
    const light = document.documentElement.dataset.theme === "light";
    const value = light ? "dark" : "light";
    document.documentElement.dataset.theme = value;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", light ? "#101112" : "#faf8f1");
    try { localStorage.setItem("hk-theme", value); } catch { /* Private browsing */ }
  }
  return <button type="button" onClick={change} className="theme-switch">
    <span title="Switch to light mode"><Sun size={20} aria-hidden /><span className="sr-only">Switch to light mode</span></span>
    <span title="Switch to dark mode"><Moon size={19} aria-hidden /><span className="sr-only">Switch to dark mode</span></span>
  </button>;
}

export function Nav({ entries, items, voice }: { entries: Entry[]; items: { id: string; label: string }[]; voice: boolean }) {
  const home = usePathname() === "/";
  const toggle = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("");

  function visit(event: MouseEvent<HTMLAnchorElement>) {
    setOpen(false);
    if (!home || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const section = document.getElementById(event.currentTarget.hash.slice(1));
    if (!section) return;
    // Link records the hash. Only the shared scroller moves the viewport.
    // A second anchor animation can otherwise rewind a completed jump.
    event.stopPropagation();
    scrollToElement(section);
  }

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
    const r = toggle.current!.getBoundingClientRect();
    document.getElementById("menu")!.style.transformOrigin = (r.left + r.width/2) + "px " + (r.top + r.height/2) + "px";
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
      <div className="identity"><Link className="brand" onClick={visit} scroll={!home} href="/#home" aria-label="Harshith, home">HARSHITH</Link>
        <LocalClock />
      </div>
      <button type="button" className="menu-button" ref={toggle} aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
        {open ? "Close" : "Menu"}
      </button>
      <nav id="menu" className={open ? "open" : ""} aria-label="Main">
        {items.map((n) => (
          <Link key={n.id} href={`/#${n.id}`} aria-current={active === n.id ? "true" : undefined} onClick={visit} scroll={!home}>
            {n.label}
          </Link>
        ))}
      </nav>
      <Finder entries={entries} />
      <ThemeSwitch />
      {voice && <VoiceSwitch />}
    </header>
  );
}
