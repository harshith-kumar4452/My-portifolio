"use client";

import { ArrowLeft, ArrowRight, ArrowUpRight, Minus, Pause, Play, Plus, RotateCcw, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as Pointer } from "react";
import type { Plan } from "@/lib/content/schema";
import { countOnce } from "@/lib/count";
import type { Drawing } from "@/lib/diagram";
import { reveal } from "@/lib/scroll";
import "./architecture.css";

type Kind = Plan["parts"][number]["kind"];
type Look = { flow: number; step: number } | { part: string } | null;

/** What each shape stands for. */
const KINDS: [Kind, string][] = [["screen", "What people see"], ["server", "Server"], ["logic", "Logic"], ["ai", "AI model"], ["data", "Stored data"], ["service", "Outside service"]];

/** The usual shapes of such drawings: a window, a program, a store. They are drawn for a part of 168 by 72. */
function Shape({ kind }: { kind: Kind }) {
  return (
    <svg className="shape" viewBox="0 0 168 72" preserveAspectRatio="none" aria-hidden="true">
      {kind === "screen" && <><path className="body" d="M9 1h150a8 8 0 0 1 8 8v54a8 8 0 0 1-8 8H9a8 8 0 0 1-8-8V9a8 8 0 0 1 8-8Z" /><path d="M1 13h166M9 7h.1M15.5 7h.1M22 7h.1" /></>}
      {kind === "server" && <><path className="body" d="M4 1h160a3 3 0 0 1 3 3v64a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3Z" /><path d="M9 1v70M159 1v70" /></>}
      {kind === "logic" && <path className="body" d="M4 1h160a3 3 0 0 1 3 3v64a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3Z" />}
      {kind === "ai" && <path className="body" d="M15 1h138l14 14v42l-14 14H15L1 57V15Z" />}
      {kind === "data" && <><path className="body" d="M1 9C1 4.6 38 1 84 1s83 3.6 83 8v54c0 4.4-37 8-83 8S1 67.4 1 63Z" /><path d="M1 9c0 4.4 37 8 83 8s83-3.6 83-8" /></>}
      {kind === "service" && <path className="body" d="M36 1h96a35 35 0 0 1 0 70H36a35 35 0 0 1 0-70Z" />}
    </svg>
  );
}

/** Zooming and moving. At its usual size the drawing fits, so only a larger one can be moved, and the page scrolls past as always. */
function useLens() {
  const view = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), at = useRef({ k: 1, x: 0, y: 0 });
  const [zoomed, setZoomed] = useState(false);
  const put = useCallback((k: number, x: number, y: number) => {
    const v = view.current;
    if (!v) return; // the page was left in the same moment
    const w = v.clientWidth, h = v.clientHeight, size = Math.min(3, Math.max(1, k));
    at.current = { k: size, x: Math.min(0, Math.max(w - w * size, x)), y: Math.min(0, Math.max(h - h * size, y)) };
    stage.current!.style.transform = size === 1 ? "" : `translate(${at.current.x}px, ${at.current.y}px) scale(${size})`;
    setZoomed(size > 1);
  }, []);
  /** Zooms around a point of the window, or around the middle. */
  const zoom = useCallback((by: number, cx?: number, cy?: number) => {
    const box = view.current!.getBoundingClientRect(), { k, x, y } = at.current, size = Math.min(3, Math.max(1, k * by));
    const px = (cx ?? box.left + box.width / 2) - box.left, py = (cy ?? box.top + box.height / 2) - box.top;
    put(size, px - ((px - x) / k) * size, py - ((py - y) / k) * size);
  }, [put]);

  useEffect(() => {
    const v = view.current!, held = new Map<number, { x: number; y: number }>();
    let moved = 0, last = { x: 0, y: 0, d: 0 };
    const middle = () => { const [a, b = a] = [...held.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }; };
    const down = (e: PointerEvent) => { if (e.button) return; held.set(e.pointerId, { x: e.clientX, y: e.clientY }); last = middle(); if (held.size === 1) moved = 0; };
    const move = (e: PointerEvent) => {
      if (!held.has(e.pointerId)) return;
      held.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (at.current.k === 1 && held.size < 2) return;
      const now = middle(), { k, x, y } = at.current;
      moved += Math.abs(now.x - last.x) + Math.abs(now.y - last.y);
      if (moved > 5 && !v.hasPointerCapture(e.pointerId)) v.setPointerCapture(e.pointerId);
      put(k, x + now.x - last.x, y + now.y - last.y);
      if (held.size > 1 && last.d) zoom(now.d / last.d, now.x, now.y);
      last = now;
    };
    const up = (e: PointerEvent) => { held.delete(e.pointerId); if (held.size) last = middle(); };
    // Letting go after a pull is not a choice.
    const click = (e: MouseEvent) => { if (moved > 5) { e.stopPropagation(); e.preventDefault(); moved = 0; } };
    // A pinch on a touchpad arrives as a wheel with Ctrl. The plain wheel belongs to the page.
    const wheel = (e: WheelEvent) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.008), e.clientX, e.clientY); } };
    const size = new ResizeObserver(() => put(at.current.k, at.current.x, at.current.y));
    v.addEventListener("pointerdown", down); v.addEventListener("pointermove", move); v.addEventListener("pointerup", up); v.addEventListener("pointercancel", up);
    v.addEventListener("click", click, true); v.addEventListener("wheel", wheel, { passive: false }); size.observe(v);
    return () => {
      v.removeEventListener("pointerdown", down); v.removeEventListener("pointermove", move); v.removeEventListener("pointerup", up); v.removeEventListener("pointercancel", up);
      v.removeEventListener("click", click, true); v.removeEventListener("wheel", wheel); size.disconnect();
    };
  }, [put, zoom]);

  /** Moves a part that lies outside into the middle. */
  const show = useCallback((el: Element) => {
    const box = view.current!.getBoundingClientRect(), p = el.getBoundingClientRect(), { k, x, y } = at.current;
    if (k > 1 && (p.left < box.left || p.right > box.right || p.top < box.top || p.bottom > box.bottom)) put(k, x + box.left + box.width / 2 - (p.left + p.right) / 2, y + box.top + box.height / 2 - (p.top + p.bottom) / 2);
  }, [put]);
  return { view, stage, zoomed, zoom, show, reset: useCallback(() => put(1, 0, 0), [put]) };
}

/** How long a step stays before the next one follows: long enough to read it at an easy pace. */
const reading = (text: string) => 1900 + text.length * 52;

/**
 * How a project is built, to look around in: every part can be opened, every line says what it carries, and a request can
 * be followed on its way there and back. The words below the drawing say the same to people who cannot see it.
 */
export function Architecture({ id, name, plan, wide, tall, code }: { /** Counted under this name. Without one nothing is counted. */ id?: string; name: string; plan: Plan; wide: Drawing; tall: Drawing; code?: string }) {
  const { view, stage, zoomed, zoom, show, reset } = useLens(), root = useRef<HTMLElement>(null), [look, setLook] = useState<Look>(null), [over, setOver] = useState<string | null>(null), [line, setLine] = useState<number | null>(null), [playing, setPlaying] = useState(false);
  const part = (x: string) => plan.parts.find((p) => p.id === x)!;
  const flow = look && "flow" in look ? plan.flows[look.flow] : null, k = look && "flow" in look ? look.step : 0, step = flow?.steps[k];
  const chosen = look && "part" in look ? look.part : null, lit = flow ? null : (over ?? chosen);
  const linkOf = (s: { from: string; to: string }) => plan.links.findIndex((l) => (l.from === s.from && l.to === s.to) || (l.from === s.to && l.to === s.from));
  const way = flow ? flow.steps.map(linkOf) : [], now = step ? way[k] : -1, back = !!step && plan.links[now].from !== step.from;

  const choose = (next: Look) => { if (id) countOnce("diagram", id); setLine(null); setLook(next); setPlaying(false); };
  const follow = (i: number) => { if (look && "flow" in look && look.flow === i) return choose(null); choose({ flow: i, step: 0 }); setPlaying(!matchMedia("(prefers-reduced-motion: reduce)").matches); };
  const go = (to: number) => { if (look && "flow" in look) setLook({ flow: look.flow, step: to }); };

  useEffect(() => {
    if (!playing || !flow) return;
    const timer = setTimeout(() => {
      if (k + 1 < flow.steps.length) setLook((l) => (l && "flow" in l ? { ...l, step: l.step + 1 } : l));
      else setPlaying(false);
    }, reading(flow.steps[k].text));
    return () => clearTimeout(timer);
  }, [playing, flow, k]);

  // The step that is being explained stays in sight, inside the drawing and on a small screen.
  useLayoutEffect(() => {
    if (!step) return;
    const el = root.current?.querySelector(`[data-node="${step.to}"]`);
    if (!el) return;
    if (zoomed) show(el);
    else reveal(el, root.current?.querySelector(".plan-note")?.getBoundingClientRect().height ?? 0);
  }, [step, zoomed, show]);

  const joined = (x: string) => plan.links.flatMap((l, i) => (l.from === x || l.to === x ? [{ i, out: l.from === x, other: part(l.from === x ? l.to : l.from), text: l.text, planned: l.planned }] : []));
  const partState = (x: string) => {
    if (step) return x === step.from || x === step.to ? "on" : flow!.steps.some((s) => s.from === x || s.to === x) ? "near" : "off";
    if (!lit) return undefined;
    return x === lit ? "on" : plan.links.some((l) => (l.from === lit && l.to === x) || (l.to === lit && l.from === x)) ? "near" : "off";
  };
  const linkState = (i: number) => {
    if (step) return i === now ? "on" : way.slice(0, k).includes(i) ? "done" : way.includes(i) ? "near" : "off";
    if (i === line) return "on";
    return !lit ? undefined : plan.links[i].from === lit || plan.links[i].to === lit ? "near" : "off";
  };
  const drawing = (d: Drawing, kind: "wide" | "tall") => (
    <svg className={`lines ${kind}`} viewBox={`0 0 ${d.w} ${d.h}`} aria-hidden="true">
      {d.lines.map((l, i) => (
        <g key={i} data-state={linkState(i)} data-planned={plan.links[i].planned || undefined}>
          <path className="line" d={l.d} /><path className="tip" d={l.tip} />
          {!flow && <path className="reach" d={l.d} onPointerEnter={(e: Pointer) => { if (e.pointerType === "mouse") setLine(i); }} onPointerLeave={() => setLine(null)} />}
        </g>
      ))}
      {step && <path key={`${k}`} className="pulse" data-back={back || undefined} d={d.lines[now].d} pathLength={100} />}
    </svg>
  );
  const em = (v: number) => v / 16, place = (x: string) => ({ "--x": em(wide.at[x][0]), "--y": em(wide.at[x][1]), "--tx": em(tall.at[x][0]), "--ty": em(tall.at[x][1]) }) as CSSProperties;
  const open = chosen ? part(chosen) : null, used = KINDS.filter(([kind]) => plan.parts.some((p) => p.kind === kind)), planned = plan.parts.some((p) => p.planned) || plan.links.some((l) => l.planned);

  return (
    <figure className="plan" ref={root} aria-label={`Architecture of ${name}`} onKeyDown={(e) => { if (e.key === "Escape" && look) { e.stopPropagation(); choose(null); } }}>
      <div className="plan-top">
        {plan.flows.length > 0 && (
          <div className="plan-flows" role="group" aria-label="Follow a request">
            {plan.flows.map((f, i) => <button key={f.name} type="button" aria-pressed={!!flow && flow === f} onClick={() => follow(i)}>{f.name}</button>)}
          </div>
        )}
        <div className="plan-zoom" role="group" aria-label="View">
          <button type="button" aria-label="Zoom out" disabled={!zoomed} onClick={() => zoom(1 / 1.5)}><Minus aria-hidden /></button>
          <button type="button" aria-label="Zoom in" onClick={() => zoom(1.5)}><Plus aria-hidden /></button>
          <button type="button" className="reset" onClick={() => { choose(null); reset(); }}><RotateCcw aria-hidden />Reset</button>
        </div>
      </div>

      <div className="plan-view" ref={view} data-zoomed={zoomed || undefined}>
        <div className="plan-stage" ref={stage}>
          <div className="plan-world" style={{ "--ww": em(wide.w), "--wh": em(wide.h), "--tw": em(tall.w), "--th": em(tall.h) } as CSSProperties}>
            {drawing(wide, "wide")}
            {drawing(tall, "tall")}
            {plan.parts.map((p) => (
              <button
                key={p.id} type="button" className="part" title={p.text} style={place(p.id)} data-node={p.id} data-kind={p.kind} data-state={partState(p.id)} data-planned={p.planned || undefined} aria-pressed={chosen === p.id}
                onClick={() => choose(chosen === p.id ? null : { part: p.id })} onFocus={(e) => show(e.currentTarget)}
                onPointerEnter={(e) => { if (e.pointerType === "mouse" && !flow) setOver(p.id); }} onPointerLeave={() => setOver(null)}
              >
                <Shape kind={p.kind} />
                <strong>{p.name}</strong><span>{p.planned ? "Not connected yet" : p.tech}</span>
              </button>
            ))}
            {line !== null && [wide, tall].map((d, i) => (
              <span key={i} className={`plan-label ${i ? "tall" : "wide"}`} aria-hidden="true" style={{ "--x": em(d.lines[line].mid[0]), "--y": em(d.lines[line].mid[1]) } as CSSProperties}>{plan.links[line].text}</span>
            ))}
          </div>
        </div>
      </div>

      <figcaption className="plan-note" data-open={!!look || undefined}>
        {step && flow ? (
          <div className="step">
            <div aria-live="polite">
              <p className="who">{part(step.from).name}<ArrowRight aria-label="to" />{part(step.to).name}</p>
              <p className="say">{step.text}</p>
            </div>
            <div className="play" role="group" aria-label={flow.name}>
              <button type="button" aria-label="Previous step" disabled={k === 0} onClick={() => { setPlaying(false); go(k - 1); }}><ArrowLeft aria-hidden /></button>
              <button type="button" aria-label={playing ? "Pause" : "Play"} onClick={() => { if (!playing && k + 1 === flow.steps.length) go(0); setPlaying(!playing); }}>{playing ? <Pause aria-hidden /> : <Play aria-hidden />}</button>
              <button type="button" aria-label="Next step" disabled={k + 1 === flow.steps.length} onClick={() => { setPlaying(false); go(k + 1); }}><ArrowRight aria-hidden /></button>
              <span>Step {k + 1} of {flow.steps.length}</span>
            </div>
            <ol className="ticks">
              {flow.steps.map((s, i) => <li key={i}><button type="button" aria-label={`Step ${i + 1}: ${s.text}`} aria-current={i === k ? "step" : undefined} data-done={i < k || undefined} onClick={() => { setPlaying(false); go(i); }} /></li>)}
            </ol>
          </div>
        ) : open ? (
          <div className="about">
            <div aria-live="polite">
              <h3>{open.name}</h3>
              <p className="tech">{KINDS.find(([kind]) => kind === open.kind)![1]}, {open.tech}{open.planned && ". Written, and not connected yet"}</p>
              <p className="say">{open.text}</p>
              {code && open.file && <a href={`${code}/${/\.\w+$/.test(open.file) ? "blob" : "tree"}/HEAD/${open.file.replace(/\/$/, "").split("/").map(encodeURIComponent).join("/")}`}>Read its code <ArrowUpRight size={16} aria-hidden /></a>}
            </div>
            <div className="joins">
              <h4>Connected to</h4>
              <ul>
                {joined(open.id).map((j) => (
                  <li key={j.i} onPointerEnter={() => setLine(j.i)} onPointerLeave={() => setLine(null)}>
                    <button type="button" onClick={() => choose({ part: j.other.id })}>{j.out ? <ArrowRight aria-label="Calls" /> : <ArrowLeft aria-label="Called by" />}{j.other.name}</button>
                    <span>{j.text}{j.planned && " (planned)"}</span>
                  </li>
                ))}
              </ul>
            </div>
            <button type="button" className="shut" aria-label="Close" onClick={() => choose(null)}><X aria-hidden /></button>
          </div>
        ) : (
          <div className="hint">
            <p>{plan.flows.length ? "Choose a part to see what it does, or follow a request on its way." : "Choose a part to see what it does."}</p>
            <ul>
              {used.map(([kind, label]) => <li key={kind} data-kind={kind}><Shape kind={kind} />{label}</li>)}
              {planned && <li data-planned><Shape kind="logic" />Not connected yet</li>}
            </ul>
          </div>
        )}
      </figcaption>

      <details className="plan-words">
        <summary>Read the drawing as text</summary>
        <dl>
          {plan.parts.map((p) => (
            <div key={p.id}>
              <dt>{p.name} <span>({p.tech}{p.planned && ", not connected yet"})</span></dt>
              <dd>{p.text}{" "}{plan.links.some((l) => l.from === p.id) && <>Calls {plan.links.filter((l) => l.from === p.id).map((l) => `${part(l.to).name} (“${l.text}”${l.planned ? ", planned" : ""})`).join(", ")}.</>}</dd>
            </div>
          ))}
        </dl>
        {plan.flows.map((f) => <div key={f.name}><h4>{f.name}</h4><ol>{f.steps.map((s, i) => <li key={i}>{part(s.from).name} to {part(s.to).name}: {s.text}</li>)}</ol></div>)}
      </details>
    </figure>
  );
}
