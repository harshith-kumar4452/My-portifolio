"use client";

import { useState } from "react";
import { POLICIES, priceOfDelay, type Shipment } from "@/lib/demos/delay";

const PARTS = [["base", "Importance"], ["time", "Deadline"], ["delay", "Lateness"], ["cascade", "Knock-on"]] as const;

export default function Delay() {
  const [s, set] = useState<Shipment>({ policy: "business", hours: 6, priority: 1.2, cascade: 2, penalty: 250 });
  const change = (part: Partial<Shipment>) => set((now) => ({ ...now, ...part }));
  const { parts, temperature, zone, perHour } = priceOfDelay(s);
  const when = s.hours > 0 ? `${s.hours} ${s.hours === 1 ? "hour" : "hours"} left` : s.hours === 0 ? "due now" : `${-s.hours} ${s.hours === -1 ? "hour" : "hours"} late`;

  return (
    <section className="demo light" id="demo">
      <div className="demo-words">
        <h2>What does an hour of delay cost?</h2>
        <p>Maarg turns urgency into a temperature, then into rupees per hour, so every plan can be compared in one unit. This is its formula, running in your browser. Move the parcel closer to its deadline.</p>
      </div>
      <div className="demo-panel">
        <fieldset className="demo-choice">
          <legend>What matters most</legend>
          {POLICIES.map((p) => (
            <label key={p.id}><input type="radio" name="policy" checked={s.policy === p.id} onChange={() => change({ policy: p.id })} />{p.label}</label>
          ))}
        </fieldset>
        <div className="demo-sliders">
          <Slider label="Deadline" shown={when} value={-s.hours} from={-24} to={12} onChange={(v) => change({ hours: -v })} />
          <Slider label="Importance" shown={s.priority === 0 ? "routine" : s.priority >= 2 ? "highest" : `${s.priority.toFixed(1)} of 2`} from={0} to={2} step={0.1} value={s.priority} onChange={(v) => change({ priority: v })} />
          <Slider label="Later hand-offs it holds up" shown={String(s.cascade)} from={0} to={5} value={s.cascade} onChange={(v) => change({ cascade: v })} />
          <Slider label="Agreed penalty" shown={`₹${s.penalty} an hour`} from={50} to={500} step={50} value={s.penalty} onChange={(v) => change({ penalty: v })} />
        </div>
        <output className="demo-result" aria-live="polite">
          <strong>₹{Math.round(perHour).toLocaleString("en-IN")} <small>an hour</small></strong>
          <span>{zone}, {Math.round(temperature)} of 100</span>
        </output>
        <div className="demo-bar" data-zone={zone} aria-hidden>
          {PARTS.map(([id]) => <i key={id} data-part={id} style={{ width: `${parts[id].toFixed(2)}%` }} />)}
        </div>
        <ul className="demo-key">
          {PARTS.map(([id, label]) => <li key={id} data-part={id}>{label} <b>{Math.round(parts[id])}</b></li>)}
        </ul>
      </div>
    </section>
  );
}

function Slider({ label, shown, from, to, step = 1, value, onChange }: { label: string; shown: string; from: number; to: number; step?: number; value: number; onChange(v: number): void }) {
  return (
    <label>
      <span>{label}<b>{shown}</b></span>
      <input type="range" min={from} max={to} step={step} value={value} aria-valuetext={shown} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}
