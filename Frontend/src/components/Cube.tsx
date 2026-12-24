"use client";

import { useEffect, useRef, useState } from "react";

const HINT = "Drag a face to turn it. Drag around it to rotate.";

type Api = { scramble(): void; solve(): void; dispose(): void };

export function Cube() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const api = useRef<Api | null>(null);
  const [status, setStatus] = useState(HINT);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const start = () => import("./cube-scene").then(({ createScene }) => {
      if (cancelled || !canvas.current) return;
      try {
        const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
        api.current = createScene(canvas.current, still, ({ moves, solved }) =>
          setStatus(solved && moves ? `Solved in ${moves} moves. Nice work.` : moves ? `Moves: ${moves}` : HINT),
        );
        setReady(true);
      } catch {
        setStatus("This browser cannot show the 3D cube.");
      }
    });
    // Three.js waits until the words are on screen and the browser is idle.
    const idle = window.requestIdleCallback?.(start, { timeout: 2000 });
    const timer = idle === undefined ? setTimeout(start, 600) : undefined;
    return () => {
      cancelled = true;
      if (idle !== undefined) cancelIdleCallback(idle);
      clearTimeout(timer);
      api.current?.dispose();
    };
  }, []);

  return (
    <div className="cube">
      <canvas
        ref={canvas}
        className={ready ? "ready" : ""}
        role="img"
        aria-label="Playable Rubik's cube. Keys R, L, U, D, F and B turn faces; hold Shift to reverse."
      />
      <div className="cube-ui">
        <button type="button" onClick={() => api.current?.scramble()} disabled={!ready}>Scramble</button>
        <button type="button" onClick={() => api.current?.solve()} disabled={!ready}>Solve</button>
      </div>
      <p aria-live="polite">{status}</p>
    </div>
  );
}
