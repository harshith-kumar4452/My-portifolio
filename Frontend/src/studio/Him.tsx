"use client";

import { RotateCcw, RotateCw } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { ClipName } from "@/lib/mini/clips";
import { SOUNDS, type FaceName, type Mouth } from "@/lib/mini/face";
import { Figure } from "@/lib/mini/figure";
import type { Look } from "@/lib/mini/look";
import { modelFile } from "@/lib/mini/model";

const STAGE = { w: 380, h: 480, ground: 44 };
/** Pixels for one of his units. He is 1.75 of them tall, and a little more with a large head and a high quiff. */
const SCALE = 212;
const SITS: ClipName[] = ["laptop", "read", "sleep", "sit"];

/** Mini Harshith on a small stage, in the light of the site. He can be turned, and speaks when somebody gives him a mouth. */
export function Him({ look, clip = "idle", face = "calm", mouth }: { look: Look; clip?: ClipName; face?: FaceName; mouth?: () => Mouth | null }) {
  const box = useRef<HTMLDivElement>(null), says = useRef(mouth), first = useRef(look), grip = useRef<number | null>(null), heading = useRef(0);
  const [him, setHim] = useState<Figure | null>(null), [failed, setFailed] = useState(false);
  useEffect(() => { says.current = mouth; }, [mouth]);

  useEffect(() => {
    const stage = box.current!, canvas = document.createElement("canvas");
    let wanted = true, frame = 0, figure: Figure | null = null;
    stage.prepend(canvas);
    Figure.load(canvas, modelFile(false), { ratio: Math.min(devicePixelRatio, 2), look: first.current, stage: STAGE }).then((f) => {
      if (!wanted) return f.dispose();
      figure = f;
      f.setScale(SCALE);
      f.onlost = () => { setHim(null); setFailed(true); };
      let last = performance.now();
      const tick = (now: number) => {
        frame = requestAnimationFrame(tick);
        const shapes = says.current?.();
        for (const s of SOUNDS) f.mouth[s] = shapes?.[s] ?? 0;
        f.heading = heading.current;
        f.update(Math.min(0.05, (now - last) / 1000));
        f.render();
        last = now;
      };
      frame = requestAnimationFrame(tick);
      setHim(f);
    }).catch((e) => { console.warn("He cannot be drawn here.", e); if (wanted) setFailed(true); });
    return () => {
      wanted = false;
      cancelAnimationFrame(frame);
      if (figure) { figure.onlost = null; figure.dispose(); figure.renderer.forceContextLoss(); }
      canvas.remove();
    };
  }, []);

  useEffect(() => { him?.dress(look); }, [him, look]);
  useEffect(() => { him?.face(face); }, [him, face]);
  useEffect(() => {
    const seated = SITS.includes(clip);
    him?.setScale(seated ? 200 : SCALE, seated ? 158 : STAGE.ground);
    him?.play(clip);
    if (seated) him?.sitOnCube();
  }, [him, clip]);

  const turn = (by: number) => { heading.current += by; };
  const drag = (e: PointerEvent) => { if (grip.current === null) return; turn((e.clientX - grip.current) * 0.012); grip.current = e.clientX; };
  return (
    <div
      className="him" ref={box} role="img" aria-label="Mini Harshith, as he looks in this draft" data-here={!!him || undefined}
      onPointerDown={(e) => { if (e.target instanceof HTMLCanvasElement) { grip.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); } }}
      onPointerMove={drag} onPointerUp={() => { grip.current = null; }} onPointerCancel={() => { grip.current = null; }}
    >
      {failed && <p>This browser cannot draw him, but everything beside this still works.</p>}
      {him && (
        <div className="turns">
          <button type="button" className="icon" aria-label="Turn him to his right" title="Turn him" onClick={() => turn(-Math.PI / 4)}><RotateCcw aria-hidden /></button>
          <button type="button" className="icon" aria-label="Turn him to his left" title="Turn him" onClick={() => turn(Math.PI / 4)}><RotateCw aria-hidden /></button>
        </div>
      )}
    </div>
  );
}
