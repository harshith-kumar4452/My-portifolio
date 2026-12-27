"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { clear, counterpart, get, insert, keyOf, move, put, same, without } from "./paths";
import { useStudio } from "./store";
import { nameOf, wordsFor } from "./words";

/** One place in the draft: what it holds, whether the site already says it, and what is wrong with it. */
export function useField<T>(at: string) {
  const s = useStudio(), value = get(s.draft, at) as T | undefined;
  return {
    id: `f-${at}`, value, problem: s.problems.get(at), changed: !same(value, counterpart(s.live, s.draft, at)),
    set: (v: T | undefined) => s.set(at, v), clear: () => s.edit((d) => clear(d, at)), ...wordsFor(at),
  };
}
const about = (id: string, help: unknown, changed: boolean, problem: unknown) =>
  [help && `${id}-help`, changed && `${id}-new`, problem && `${id}-bad`].filter(Boolean).join(" ") || undefined;

type FrameProps = {
  id: string; label: string; help?: string; changed: boolean; problem?: string; children: ReactNode;
  /** For controls that are a group and not one field. */
  group?: boolean;
  /** The heading next to it says the same as the label, so only screen readers get the label. */
  quiet?: boolean;
};
export function Frame({ id, label, help, changed, problem, group, quiet, children }: FrameProps) {
  return (
    <div className="field" data-changed={changed || undefined} data-bad={!!problem || undefined} {...(group && { id, role: "group", tabIndex: -1, "aria-labelledby": `${id}-label`, "aria-describedby": about(id, help, changed, problem) })}>
      {group ? <p className={quiet ? "sr" : "label"} id={`${id}-label`}>{label}</p> : <label htmlFor={id}>{label}</label>}
      {help && <p className="help" id={`${id}-help`}>{help}</p>}
      {children}
      {problem && <p className="bad" id={`${id}-bad`}>{problem}</p>}
      {changed && <span className="sr" id={`${id}-new`}>Changed, not published yet</span>}
    </div>
  );
}

type At = { at: string; label?: string; help?: string };
type Texty = At & { /** An empty one is taken out of the content. */ optional?: boolean; placeholder?: string };

export function Text({ at, optional, placeholder, type = "text", ...own }: Texty & { type?: "text" | "url" | "email" }) {
  const f = useField<string>(at), help = own.help ?? f.help;
  return (
    <Frame {...f} label={own.label ?? f.label} help={help}>
      <input
        id={f.id} type={type} value={f.value ?? ""} placeholder={placeholder} aria-invalid={!!f.problem || undefined} aria-describedby={about(f.id, help, f.changed, f.problem)}
        onChange={(e) => (e.target.value || !optional ? f.set(e.target.value) : f.clear())}
      />
    </Frame>
  );
}

export function Area({ at, optional, rows = 3, placeholder, ...own }: Texty & { rows?: number }) {
  const f = useField<string>(at), help = own.help ?? f.help;
  return (
    <Frame {...f} label={own.label ?? f.label} help={help}>
      <textarea
        id={f.id} rows={rows} value={f.value ?? ""} placeholder={placeholder} aria-invalid={!!f.problem || undefined} aria-describedby={about(f.id, help, f.changed, f.problem)}
        onChange={(e) => (e.target.value || !optional ? f.set(e.target.value) : f.clear())}
      />
    </Frame>
  );
}

/** A list of short texts, one on each line, or paragraphs with an empty line between them. */
export function Lines({ at, paragraphs, rows = 4, ...own }: At & { paragraphs?: boolean; rows?: number }) {
  const s = useStudio(), f = useField<string[]>(at), help = own.help ?? f.help, list = f.value ?? [];
  const [typing, setTyping] = useState<string | null>(null); // as typed, so that an unfinished line is left alone
  const bad = f.problem ?? list.map((_, i) => s.problems.get(`${at}.${i}`)).flatMap((p, i) => (p ? [`${paragraphs ? "Paragraph" : "Line"} ${i + 1}: ${p}`] : []))[0];
  const between = paragraphs ? /\n\s*\n/ : /\n/;
  return (
    <Frame {...f} problem={bad} label={own.label ?? f.label} help={help}>
      <textarea
        id={f.id} rows={rows} value={typing ?? list.join(paragraphs ? "\n\n" : "\n")} aria-invalid={!!bad || undefined} aria-describedby={about(f.id, help, f.changed, bad)}
        onChange={(e) => { setTyping(e.target.value); f.set(e.target.value.split(between).map((t) => t.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean)); }}
        onBlur={() => setTyping(null)}
      />
    </Frame>
  );
}

export type Option = { value: string; label: string };
export function Choice({ at, options, none, ...own }: At & { options: Option[]; /** The words for choosing nothing, where that is allowed. */ none?: string }) {
  const f = useField<string>(at), help = own.help ?? f.help, known = options.some((o) => o.value === f.value);
  return (
    <Frame {...f} label={own.label ?? f.label} help={help}>
      <select id={f.id} value={f.value ?? ""} aria-invalid={!!f.problem || undefined} aria-describedby={about(f.id, help, f.changed, f.problem)} onChange={(e) => f.set(e.target.value || undefined)}>
        {none ? <option value="">{none}</option> : !f.value && <option value="" disabled>Choose one</option>}
        {f.value && !known && <option value={f.value}>{f.value} (no longer there)</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Frame>
  );
}

export function Switch({ at, onChange, ...own }: At & { onChange?(on: boolean): void }) {
  const f = useField<boolean>(at), help = own.help ?? f.help;
  return (
    <div className="field switch" data-changed={f.changed || undefined} data-bad={!!f.problem || undefined}>
      <label>
        <input id={f.id} type="checkbox" role="switch" checked={!!f.value} aria-describedby={about(f.id, help, f.changed, f.problem)} onChange={(e) => (onChange ? onChange(e.target.checked) : f.set(e.target.checked))} />
        <span>{own.label ?? f.label}</span>
      </label>
      {help && <p className="help" id={`${f.id}-help`}>{help}</p>}
      {f.problem && <p className="bad" id={`${f.id}-bad`}>{f.problem}</p>}
      {f.changed && <span className="sr" id={`${f.id}-new`}>Changed, not published yet</span>}
    </div>
  );
}

/** A colour, from the picker of the browser. */
export function Hue({ at, none, ...own }: At & { /** The words for having none, where that is allowed. */ none?: string }) {
  const f = useField<string>(at), help = own.help ?? f.help;
  return (
    <Frame {...f} label={own.label ?? f.label} help={help}>
      <div className="beside">
        <input id={f.id} type="color" value={f.value ?? "#808080"} aria-describedby={about(f.id, help, f.changed, f.problem)} onChange={(e) => f.set(e.target.value)} />
        {none && (f.value ? <button type="button" className="button" onClick={() => f.set(undefined)}>{none}</button> : <span className="help">Not chosen yet</span>)}
      </div>
    </Frame>
  );
}

/** Any number of the things on offer. */
export function Several({ at, options, ...own }: At & { options: Option[] }) {
  const f = useField<string[]>(at), list = f.value ?? [];
  // Kept in the order they are offered in, so that switching one off and on again changes nothing.
  const flip = (v: string) => { const next = list.includes(v) ? list.filter((x) => x !== v) : [...list, v]; f.set(options.map((o) => o.value).filter((o) => next.includes(o))); };
  return (
    <Frame {...f} group label={own.label ?? f.label} help={own.help ?? f.help}>
      <div className="several">
        {options.map((o) => <label key={o.value}><input type="checkbox" checked={list.includes(o.value)} onChange={() => flip(o.value)} /><span>{o.label}</span></label>)}
      </div>
    </Frame>
  );
}

/** One of a few, all in view. */
export function Pick({ at, options, ...own }: At & { options: Option[] }) {
  const f = useField<string>(at);
  return (
    <Frame {...f} group label={own.label ?? f.label} help={own.help ?? f.help}>
      <div className="several">
        {options.map((o) => <label key={o.value}><input type="radio" name={f.id} checked={f.value === o.value} onChange={() => f.set(o.value)} /><span>{o.label}</span></label>)}
      </div>
    </Frame>
  );
}

export function Slide({ at, min, max, step = 0.01, low, high, ...own }: At & { min: number; max: number; step?: number; low: string; high: string }) {
  const f = useField<number>(at), help = own.help ?? f.help;
  return (
    <Frame {...f} label={own.label ?? f.label} help={help}>
      <input id={f.id} type="range" min={min} max={max} step={step} value={f.value ?? min} aria-describedby={about(f.id, help, f.changed, f.problem)} onChange={(e) => f.set(Number(e.target.value))} />
      <p className="ends" aria-hidden><span>{low}</span><span>{high}</span></p>
    </Frame>
  );
}

/** Buttons that belong to a row in a list. */
export function RowTools({ name, i, of, onMove, onRemove }: { name: string; i: number; of: number; onMove?(to: number): void; onRemove?(): void }) {
  return (
    <div className="row-tools">
      {onMove && <button type="button" aria-label={`Move ${name} up`} title="Move up" disabled={i === 0} onClick={() => onMove(i - 1)}><ArrowUp aria-hidden /></button>}
      {onMove && <button type="button" aria-label={`Move ${name} down`} title="Move down" disabled={i === of - 1} onClick={() => onMove(i + 1)}><ArrowDown aria-hidden /></button>}
      {onRemove && <button type="button" aria-label={`Remove ${name}`} title="Remove" onClick={onRemove}><Trash2 aria-hidden /></button>}
    </div>
  );
}

type RowsProps<T> = At & {
  quiet?: boolean;
  add: string;
  blank: T;
  max: number;
  /** A second line for a closed row. */
  sub?(item: T): ReactNode;
  /** What a row is called, if it has no name of its own. */
  called?(item: T): string;
  /** Taking a row out changes more than the list: the whole that it belongs to, and how that is then. */
  whole?: { at: string; without(i: number): unknown };
  children(at: string, item: T, i: number): ReactNode;
};
/** A list whose items have fields of their own. Each one opens by itself. */
export function Rows<T extends object>({ at, quiet, add, blank, max, sub, called, whole, children, ...own }: RowsProps<T>) {
  const s = useStudio(), f = useField<T[]>(at), list = f.value ?? [], key = at.split(".").at(-1)!;
  const [fresh, setFresh] = useState<string | null>(null); // the one just added is open
  const inside = (i: number) => [...s.problems.keys()].some((p) => p === `${at}.${i}` || p.startsWith(`${at}.${i}.`));
  return (
    <Frame {...f} group quiet={quiet} label={own.label ?? f.label} help={own.help ?? f.help}>
      {list.length > 0 && (
        <ol className="rows">
          {list.map((item, i) => {
            const here = `${at}.${i}`, name = called?.(item) || nameOf(item, key, i), own = s.problems.get(here);
            return (
              <li key={keyOf(item)}>
                <details open={fresh === keyOf(item) || undefined} data-bad={inside(i) || undefined}>
                  <summary><strong>{name}</strong>{sub && <span>{sub(item)}</span>}</summary>
                  <div className="fields">
                    {own && <p className="bad">{own}</p>}
                    {children(here, item, i)}
                  </div>
                </details>
                <RowTools
                  name={name} i={i} of={list.length} onMove={(to) => f.set(move(list, i, to))}
                  onRemove={() => {
                    if (!whole) return s.remove(name, (d) => put(d, at, without(get(d, at) as T[], i)), (d) => put(d, at, insert(get(d, at) as T[], i, item)));
                    const was = get(s.draft, whole.at);
                    s.remove(name, (d) => put(d, whole.at, whole.without(i)), (d) => put(d, whole.at, was));
                  }}
                />
              </li>
            );
          })}
        </ol>
      )}
      {list.length < max
        ? <button type="button" className="button add" onClick={() => { const item = structuredClone(blank); setFresh(keyOf(item)); f.set([...list, item]); }}><Plus aria-hidden />{add}</button>
        : <p className="help">That is the most there can be.</p>}
    </Frame>
  );
}

/** Fields that belong together, with a way to see where they are on the site. */
export function Group({ title, text, where, wide, children }: { title: string; text?: ReactNode; where?: string; /** Uses the whole width, for something that needs it. */ wide?: boolean; children: ReactNode }) {
  const s = useStudio(), hidden = s.draft.sections.some((x) => !x.shown && where === `/#${x.id}`); // nothing to see there
  return (
    <section className={wide ? "group whole" : "group"}>
      <header>
        <h2>{title}</h2>
        {text && <p>{text}</p>}
        {where && !hidden && <button type="button" className="link" onClick={() => void s.see(where)}>See it on the site</button>}
      </header>
      <div className="fields">{children}</div>
    </section>
  );
}
