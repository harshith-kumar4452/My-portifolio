"use client";

import { X } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useAttempts } from "@/lib/attempts";
import { budget } from "@/lib/budget";
import type { Look } from "@/lib/mini/look";
import { hush } from "@/lib/voice/store";
import { getStage, setStage } from "./bus";
import type { Stage } from "./stage";

const Cube = dynamic(() => import("@/components/Cube").then((m) => m.Cube), { ssr: false });

/** The room behind the page. It is fetched once the words are on screen, and the page is complete without it. */
export function Workspace({ guide, look, groups }: { guide: boolean; look: Look; groups: string[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [attempt, again] = useAttempts();
  const [cube, setCube] = useState(false);

  useEffect(() => {
    const quality = budget();
    if (!quality || !canvas.current) return;
    let live = true, stage: Stage | undefined;
    const load = async () => {
      const { Stage } = await import("./stage");
      if (!live || !canvas.current) return;
      stage = await Stage.create(canvas.current, quality, matchMedia("(prefers-reduced-motion: reduce)").matches, look);
      if (!live) return stage.dispose();
      stage.onlost = () => { setStage(null); setReady(false); again(); };
      setStage(stage);
      setReady(true);
    };
    const run = () => void load().catch((e) => { console.warn("The room could not be drawn. The page is complete without it.", e); if (live) again(); });
    // On small devices, let the page settle before compiling the scene.
    let idle: number | undefined;
    const timer = setTimeout(() => {
      if (window.requestIdleCallback) idle = window.requestIdleCallback(run, { timeout: 1500 });
      else run();
    }, quality === "lite" ? 1200 : 0);
    return () => {
      live = false;
      if (idle !== undefined) cancelIdleCallback(idle);
      clearTimeout(timer);
      setStage(null);
      setReady(false);
      stage?.dispose();
    };
  }, [look, attempt, again]);

  return (
    <>
      <div className="room" data-ready={ready || undefined} aria-hidden><canvas ref={canvas} key={attempt} /></div>
      <div className="spots">
        {groups.slice(0,6).map((group,i)=><a key={group} className="spot drawer-hit" data-spot="drawer" data-bay={i} hidden href={"#bay-"+i} aria-label={"Browse "+group} title={"Browse "+group}/>)}

        <a className="spot shelf-link" data-spot="books" hidden href="#hobbies" title="Visit the reading shelf" aria-label="Visit the reading shelf" />
        <a className="spot screen-link" data-spot="monitor" hidden href="#work" title="Open projects" aria-label="Open projects on the monitor" />
        <a className="spot paper-link" data-spot="notes" hidden href="#notes" aria-label="Read my desk notes"><span>Think.<br/>Build.</span></a>
        <button type="button" className="spot" data-spot="cube" hidden onClick={() => setCube(true)}><i aria-hidden />Play with the cube</button>
        {guide && <button type="button" className="spot" data-spot="mini" data-ask="" hidden><i aria-hidden />Ask Mini Harshith</button>}
      </div>
      {cube && <CubeTable onClose={() => setCube(false)} />}
    </>
  );
}

/** The cube from the desk, large enough to play with. */
function CubeTable({ onClose }: { onClose(): void }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const stage = getStage();
    box.current?.showModal();
    if (stage) stage.covered = true; // one 3D scene at a time
    hush("cube", true);
    return () => { if (stage) stage.covered = false; hush("cube", false); };
  }, []);
  return (
    <dialog className="cube-table" ref={box} aria-label="Rubik’s cube" onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }} data-lenis-prevent>
      <button type="button" className="shut" aria-label="Put the cube back" onClick={() => box.current?.close()}><X aria-hidden /></button>
      <Cube />
    </dialog>
  );
}
