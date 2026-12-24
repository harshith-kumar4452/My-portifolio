"use client";

import { useEffect, useRef, useState } from "react";

export const INTRO_DONE = "harshith:intro-done";
/**
 * Runs before first paint, so a returning visitor never sees the opening flash past.
 * It also makes Skip work before the rest of the page's scripts have arrived.
 */
export const INTRO_SCRIPT = `addEventListener("click",function(e){if(e.target.closest&&e.target.closest(".intro button"))document.documentElement.classList.add("no-intro")});try{if(sessionStorage.getItem("hk-intro")||location.pathname!=="/"||location.hash||matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.classList.add("no-intro")}catch(e){document.documentElement.classList.add("no-intro")}`;

const WORD = "HARSHITH";

/** Opening titles. They last only as long as the lettering or the real loading, whichever is longer. */
export function Intro() {
  const [progress, setProgress] = useState(0);
  const [state, setState] = useState<"on" | "leaving" | "gone">("on");
  const leave = useRef(() => {});

  useEffect(() => {
    const root = document.documentElement;
    let left = false;
    const finish = (instant: boolean) => {
      if (left) return;
      left = true;
      try { sessionStorage.setItem("hk-intro", "1"); } catch {}
      root.classList.remove("intro-on");
      dispatchEvent(new Event(INTRO_DONE));
      setState(instant ? "gone" : "leaving");
      if (!instant) setTimeout(() => setState("gone"), 900);
    };
    leave.current = () => finish(false);
    if (root.classList.contains("no-intro")) {
      finish(true);
      return;
    }
    root.classList.add("intro-on");

    const loaded = new Promise<void>((done) => {
      if (document.readyState === "complete") done();
      else addEventListener("load", () => done(), { once: true });
    });
    // Both limits count from the start of the page load, so slow scripts never add to the wait.
    const until = (ms: number) => Math.max(0, ms - performance.now());
    const lettering = new Promise<void>((done) => setTimeout(done, until(1300)));
    const jobs = [document.fonts.ready, loaded, lettering];
    let ready = 0;
    jobs.forEach((job) => job.then(() => setProgress(Math.round((++ready / jobs.length) * 100))));
    Promise.all(jobs).then(() => finish(false));
    const limit = setTimeout(() => finish(false), until(2500)); // a slow connection never traps anyone here

    const onKey = () => finish(false);
    addEventListener("keydown", onKey);
    return () => {
      clearTimeout(limit);
      removeEventListener("keydown", onKey);
      root.classList.remove("intro-on");
    };
  }, []);

  if (state === "gone") return null;
  return (
    <div className={`intro ${state}`} role="dialog" aria-label="Opening titles">
      <p className="intro-word" aria-label="Harshith">
        {[...WORD].map((letter, i) => <span key={i} aria-hidden style={{ animationDelay: `${i * 55}ms` }}>{letter}</span>)}
      </p>
      <div className="intro-foot">
        <span role="progressbar" aria-label="Loading" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ transform: `scaleX(${progress / 100})` }} />
        </span>
        <button type="button" onClick={() => leave.current()}>Skip intro</button>
      </div>
    </div>
  );
}
