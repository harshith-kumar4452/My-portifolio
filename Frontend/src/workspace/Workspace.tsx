"use client";

import { X } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { Look } from "@/lib/mini/look";
import { getStage, setStage } from "./bus";
import type { Quality, Stage } from "./stage";

const Cube = dynamic(() => import("@/components/Cube").then((m) => m.Cube), { ssr: false });

/** What this device should be given: the full room, a lighter one, or none. */
function budget(): Quality | null {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (nav.connection?.saveData || !document.createElement("canvas").getContext("webgl2")) return null;
  const modest = matchMedia("(pointer: coarse)").matches || innerWidth < 900 || (nav.deviceMemory ?? 8) <= 4 || nav.hardwareConcurrency <= 4;
  return modest ? "lite" : "full";
}

/** The room behind the page. It is fetched once the words are on screen, and the page is complete without it. */
export function Workspace({ guide, look }: { guide: boolean; look: Look }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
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
      setStage(stage);
      setReady(true);
    };
    const run = () => void load().catch((e) => console.warn("The room could not be drawn, so the page goes on without it.", e));
    const idle = window.requestIdleCallback?.(run, { timeout: 1500 }), timer = idle === undefined ? setTimeout(run, 400) : undefined;
    return () => {
      live = false;
      if (idle !== undefined) cancelIdleCallback(idle);
      clearTimeout(timer);
      setStage(null);
      stage?.dispose();
    };
  }, [look]);

  return (
    <>
      <div className="room" data-ready={ready || undefined} aria-hidden><canvas ref={canvas} /></div>
      <div className="spots">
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
    return () => { if (stage) stage.covered = false; };
  }, []);
  return (
    <dialog className="cube-table" ref={box} aria-label="Rubik’s cube" onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }} data-lenis-prevent>
      <button type="button" className="shut" aria-label="Put the cube back" onClick={() => box.current?.close()}><X aria-hidden /></button>
      <Cube />
    </dialog>
  );
}
