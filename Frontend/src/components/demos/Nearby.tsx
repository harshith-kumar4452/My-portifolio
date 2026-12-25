"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { compare, NEAR, placeAt, type Report } from "@/lib/demos/nearby";

// A made-up neighbourhood, 720 metres wide and 440 tall.
const W = 720, H = 440;
const CORNER = { lat: 17.4435, lng: 78.3772 };
const SPOTS = [
  { id: "light", title: "Broken streetlight", x: 170, y: 120, open: true },
  { id: "pothole", title: "Pothole", x: 470, y: 270, open: true },
  { id: "bin", title: "Overflowing bin", x: 610, y: 90, open: true },
  { id: "leak", title: "Water leak, fixed", x: 250, y: 350, open: false },
];
const at = (x: number, y: number) => placeAt(CORNER, x, H - y);
const REPORTS: Report[] = SPOTS.map((s) => ({ ...at(s.x, s.y), id: s.id, title: s.title, open: s.open }));

export default function Nearby() {
  const map = useRef<SVGSVGElement>(null);
  const [pin, setPin] = useState({ x: 330, y: 190 });
  const { distances, duplicate } = compare(at(pin.x, pin.y), REPORTS);
  const nearest = SPOTS.find((s) => s.id === (duplicate ?? distances[0]).report.id)!;

  const move = (x: number, y: number) => setPin({ x: Math.min(W - 14, Math.max(14, x)), y: Math.min(H - 6, Math.max(38, y)) });
  const drag = (e: PointerEvent) => {
    if (e.type === "pointerdown") map.current!.setPointerCapture(e.pointerId);
    else if (!e.buttons) return;
    const box = map.current!.getBoundingClientRect();
    move(((e.clientX - box.left) / box.width) * W, ((e.clientY - box.top) / box.height) * H);
  };
  const nudge = (e: KeyboardEvent) => {
    const step = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key];
    if (!step) return;
    e.preventDefault();
    move(pin.x + step[0], pin.y + step[1]);
  };

  return (
    <section className="demo light" id="demo">
      <div className="demo-words">
        <h2>Has someone already reported it?</h2>
        <p>Drop your pin near another report. Under {NEAR} metres, GenSathi shows the earlier one and lets the citizen decide. Fixed reports are ignored. The streets here are made up; the distance formula is the one it uses.</p>
        <p className="demo-verdict" data-warn={!!duplicate || undefined} role="status">
          {duplicate
            ? <><strong>{Math.round(duplicate.metres)} metres from “{duplicate.report.title}”.</strong> Is it the same problem?</>
            : <><strong>Nothing open within {NEAR} metres.</strong> The report goes straight through.</>}
        </p>
      </div>
      <svg ref={map} className="demo-map" viewBox={`0 0 ${W} ${H}`} onPointerDown={drag} onPointerMove={drag}>
        <g className="streets" aria-hidden>
          <path d="M0 160H720M0 330H720M110 0V440M390 0V440M560 0V440M390 250L720 210M110 40L390 90" />
        </g>
        <circle className="reach" cx={pin.x} cy={pin.y} r={NEAR} data-warn={!!duplicate || undefined} />
        <line className="reach-line" x1={pin.x} y1={pin.y} x2={nearest.x} y2={nearest.y} data-warn={!!duplicate || undefined} />
        {SPOTS.map((s) => (
          <g key={s.id} className="spot" data-open={s.open} transform={`translate(${s.x} ${s.y})`}>
            <circle r="9" /><text y="30">{s.title}</text>
          </g>
        ))}
        <g className="pin" transform={`translate(${pin.x} ${pin.y})`} tabIndex={0} role="button" aria-label="Your report. Move it with the arrow keys." onKeyDown={nudge}>
          <path d="M0 0C-5 -12 -14 -17 -14 -27A14 14 0 0 1 14 -27C14 -17 5 -12 0 0Z" /><circle cy="-27" r="5" />
        </g>
      </svg>
    </section>
  );
}
