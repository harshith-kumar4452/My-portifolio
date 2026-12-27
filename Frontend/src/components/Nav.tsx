"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { VoiceSwitch } from "@/components/voice/buttons";

export function Nav({ items, voice }: { items: { id: string; label: string }[]; voice: boolean }) {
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
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", close);
    document.documentElement.classList.add("menu-open");
    return () => {
      removeEventListener("keydown", close);
      document.documentElement.classList.remove("menu-open");
    };
  }, [open]);

  return (
    <header className="nav">
      <Link className="brand" href="/#home" aria-label="Harshith, home">HARSHITH</Link>
      <button type="button" className="menu-button" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
        {open ? "Close" : "Menu"}
      </button>
      <nav id="menu" className={open ? "open" : ""} aria-label="Main">
        {items.map((n) => (
          <Link key={n.id} href={`/#${n.id}`} aria-current={active === n.id ? "true" : undefined} onClick={() => setOpen(false)}>
            {n.label}
          </Link>
        ))}
      </nav>
      {voice && <VoiceSwitch />}
    </header>
  );
}
