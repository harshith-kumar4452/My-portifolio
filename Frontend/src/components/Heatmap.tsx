"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { InView } from "./InView";
import type { ContribDay } from "@/lib/profiles";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const fmt = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/**
 * GitHub-style contribution heatmap drawn from server-synced data (no third-party image).
 * Hover (or tap) a day for its count; the scroller starts at the most recent week on small screens.
 */
export function Heatmap({ days }: { days: ContribDay[] }) {
  const [active, setActive] = useState<number | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ x: number; y: number } | null>(null);

  // Pad the first week so Sunday is always row 1.
  const lead = useMemo(() => (days.length ? new Date(days[0].date + "T00:00:00Z").getUTCDay() : 0), [days]);
  const weeks = Math.ceil((days.length + lead) / 7);

  const monthLabels = useMemo(() => {
    const out: { col: number; label: string }[] = [];
    let last = -1;
    days.forEach((d, i) => {
      const col = Math.floor((i + lead) / 7);
      const m = new Date(d.date + "T00:00:00Z").getUTCMonth();
      const firstOfWeek = (i + lead) % 7 === 0 || i === 0;
      if (m !== last && firstOfWeek) {
        // skip a label that would collide with the previous one
        if (!out.length || col - out[out.length - 1].col >= 3) out.push({ col, label: MONTHS[m] });
        last = m;
      }
    });
    return out;
  }, [days, lead]);

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [days.length]);

  const show = (i: number, target: HTMLElement) => {
    const host = grid.current;
    if (!host) return;
    const a = target.getBoundingClientRect();
    const b = host.getBoundingClientRect();
    setActive(i);
    setTip({ x: a.left - b.left + a.width / 2, y: a.top - b.top });
  };
  const onMove = (e: React.PointerEvent) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>("[data-i]");
    if (t) show(Number(t.dataset.i), t);
  };
  const hide = () => {
    setActive(null);
    setTip(null);
  };

  const day = active != null ? days[active] : null;

  return (
    <InView className="heatmap-wrap">
      <div className="heatmap-scroll" ref={scroller}>
        <div className="heatmap" ref={grid} onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={hide} role="img" aria-label={`Contribution heatmap: ${days.reduce((s, d) => s + d.count, 0)} contributions over the last year`}>
          <div className="hm-months" style={{ gridTemplateColumns: `repeat(${weeks}, var(--cell))` }} aria-hidden="true">
            {monthLabels.map((m) => (
              <span key={m.col} style={{ gridColumn: m.col + 1 }}>{m.label}</span>
            ))}
          </div>
          <div className="hm-grid" style={{ gridTemplateColumns: `repeat(${weeks}, var(--cell))` }}>
            {Array.from({ length: lead }, (_, i) => (
              <i key={`p${i}`} className="hm-cell pad" aria-hidden="true" />
            ))}
            {days.map((d, i) => (
              <i
                key={d.date}
                data-i={i}
                data-l={d.level}
                className={"hm-cell" + (active === i ? " on" : "")}
                style={{ animationDelay: `${Math.floor((i + lead) / 7) * 12}ms` }}
              />
            ))}
          </div>
          {day && tip && (
            <div className="hm-tip" style={{ left: tip.x, top: tip.y }} role="status">
              <b>{day.count === 0 ? "No contributions" : `${day.count} contribution${day.count === 1 ? "" : "s"}`}</b>
              <span>{fmt.format(new Date(day.date + "T00:00:00Z"))}</span>
            </div>
          )}
        </div>
      </div>
      <div className="hm-legend" aria-hidden="true">
        <span>Less</span>
        {[0, 1, 2, 3, 4].map((l) => (
          <i key={l} className="hm-cell static" data-l={l} />
        ))}
        <span>More</span>
      </div>
    </InView>
  );
}
