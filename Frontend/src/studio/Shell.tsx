"use client";

import { ArrowUpRight, ExternalLink, LogOut, Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import { signOut } from "@/lib/studio/actions";
import { Dialog } from "./files";
import { useStudio } from "./store";
import { pageOf, placeOf, type Change } from "./words";

export const PAGES: Record<string, string> = {
  "": "Overview", messages: "Messages", visits: "Visits", profile: "Profile", projects: "Projects", skills: "Skills", achievements: "Achievements", resume: "Résumé", media: "Media",
  avatar: "Mini Harshith", voice: "Voice", guide: "Guide", website: "Website", history: "History",
};
const MENU = [["", "messages", "visits"], ["profile", "projects", "skills", "achievements", "resume", "media"], ["avatar", "voice", "guide"], ["website", "history"]];

/** A link inside the Studio. What has been typed stays, because the page is not loaded again. */
export function Go({ to, at, children, ...rest }: { to: string; at?: string; className?: string; children: ReactNode; onGo?(): void }) {
  const s = useStudio(), { onGo, ...a } = rest;
  const follow = (e: MouseEvent) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    s.go(to, at);
    onGo?.();
  };
  return <a href={`/admin${to && `/${to}`}`} onClick={follow} {...a}>{children}</a>;
}

const clock = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit" });
const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
export const when = (iso: string) => {
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString() ? `today at ${clock.format(d)}` : day.format(d);
};
export const count = (n: number, word: string, more = `${word}s`) => `${n} ${n === 1 ? word : more}`;

function State() {
  const s = useStudio(), n = s.pending.length;
  return (
    <p className="state" role="status">
      {s.busy ? `${s.busy}…` : s.unsaved ? <><i />Not saved yet</> : n ? <><i />{count(n, "change")} not published{s.savedAt && `, saved ${when(s.savedAt)}`}</>
        : s.version ? `Published ${when(s.version.at)}` : "Showing the content that came with the code"}
    </p>
  );
}

export function Changes({ list }: { list: Change[] }) {
  const pages = [...new Set(list.map((c) => c.page))];
  return (
    <dl className="changes">
      {pages.map((page) => (
        <div key={page}>
          <dt>{PAGES[page]}</dt>
          <dd><ul>{list.filter((c) => c.page === page).map((c) => <li key={c.how + c.what} data-how={c.how}>{c.what}{c.how !== "changed" && <span> {c.how}</span>}</li>)}</ul></dd>
        </div>
      ))}
    </dl>
  );
}

export function Problems({ onGo }: { onGo?(): void }) {
  const s = useStudio();
  return (
    <ul className="problems">
      {[...s.problems].map(([at, text]) => <li key={at}><Go to={pageOf(s.draft, at)} at={at} onGo={onGo}>{placeOf(s.draft, at)}</Go><span>{text}</span></li>)}
    </ul>
  );
}

function Publish({ onClose }: { onClose(): void }) {
  const s = useStudio(), [note, setNote] = useState("");
  if (s.problems.size) return (
    <Dialog title="Not ready to publish" onClose={onClose}>
      <p>{s.problems.size === 1 ? "One thing has" : `${s.problems.size} things have`} to be fixed first.</p>
      <Problems onGo={onClose} />
    </Dialog>
  );
  return (
    <Dialog title="Publish these changes" onClose={onClose}>
      <Changes list={s.pending} />
      <form onSubmit={async (e) => { e.preventDefault(); if (await s.publish(note.trim())) onClose(); }}>
        <div className="field"><label htmlFor="note">Note for the history</label><input id="note" value={note} maxLength={300} placeholder="Optional" onChange={(e) => setNote(e.target.value)} /></div>
        <button className="button main" disabled={!!s.busy}>{s.busy ? `${s.busy}…` : "Publish"}</button>
      </form>
    </Dialog>
  );
}

function Clash() {
  const s = useStudio();
  return (
    <Dialog title="The draft was saved somewhere else" onClose={() => void s.settle(true)}>
      <p>Another tab or device has saved this draft since you opened it. Only one of the two can stay.</p>
      <div className="buttons">
        <button type="button" className="button main" onClick={() => void s.settle(true)}>Keep what is on this screen</button>
        <button type="button" className="button" onClick={() => void s.settle(false)}>Load the other one</button>
      </div>
    </Dialog>
  );
}

const SCREENS = { Phone: 390, Tablet: 820, Computer: 1440 };
function Preview() {
  const s = useStudio(), { path, asked, turn } = s.preview!, frame = useRef<HTMLIFrameElement>(null), box = useRef<HTMLDivElement>(null), last = useRef({ asked: 0, turn }), coming = useRef("");
  const [screen, setScreen] = useState<keyof typeof SCREENS>("Phone"), [room, setRoom] = useState({ w: 0, h: 0 });
  const blocked = s.problems.size > 0;

  useEffect(() => {
    if (!box.current) return;
    const size = new ResizeObserver(([e]) => setRoom({ w: e.contentRect.width, h: e.contentRect.height }));
    size.observe(box.current);
    return () => size.disconnect();
  }, []);

  // A new request goes to its place. After saving, the page that is open is loaded again, wherever it is.
  useEffect(() => {
    const page = frame.current?.contentWindow, before = last.current;
    if (!page || blocked || (before.asked === asked && before.turn === turn)) return;
    last.current = { asked, turn };
    if (before.asked !== asked) {
      const to = new URL(path, location.href);
      if (coming.current || page.location.pathname !== to.pathname) coming.current = to.href;
      else page.history.replaceState(null, "", to);
    }
    // While a page is still on its way, loading again would stop it and leave the frame empty.
    if (coming.current) page.location.replace(coming.current); else page.location.reload();
  }, [path, asked, turn, blocked]);

  const width = SCREENS[screen], scale = Math.min(1, room.w / width) || 1;
  return (
    <aside className="preview" aria-label="Preview of the draft">
      <header>
        <div className="several" role="group" aria-label="Screen">
          {(Object.keys(SCREENS) as (keyof typeof SCREENS)[]).map((k) => <label key={k}><input type="radio" name="screen" checked={k === screen} onChange={() => setScreen(k)} /><span>{k}</span></label>)}
        </div>
        <button type="button" className="icon" aria-label="Open the preview in a new tab" title="Open in a new tab" onClick={() => { s.detach(); open(frame.current?.contentWindow?.location.href ?? path, "_blank"); }}><ExternalLink aria-hidden /></button>
        <button type="button" className="icon" aria-label="Close the preview" title="Close" onClick={() => void s.see(null)}><X aria-hidden /></button>
      </header>
      <div className="preview-room" ref={box}>
        {blocked && <div className="preview-blocked"><p>The draft can be shown once this is fixed.</p><Problems /></div>}
        <iframe ref={frame} title="The site with your draft" hidden={blocked} onLoad={(e) => { if (e.currentTarget.contentWindow?.location.href !== "about:blank") coming.current = ""; }} style={{ width, height: room.h / scale, transform: `scale(${scale})`, marginLeft: Math.max(0, (room.w - width * scale) / 2) }} />
      </div>
      {s.unsaved && <p className="preview-note">Save the draft to see your latest changes here.</p>}
    </aside>
  );
}

function Notice() {
  const s = useStudio(), n = s.notice;
  const { hush } = s;
  useEffect(() => {
    if (!n || n.bad) return;
    const t = setTimeout(hush, n.back ? 12_000 : 6000);
    return () => clearTimeout(t);
  }, [n, hush]);
  return (
    <div className="notice" role={n?.bad ? "alert" : "status"} hidden={!n} data-bad={n?.bad || undefined}>
      <p>{n?.text}</p>
      {n?.back && <button type="button" className="button" onClick={() => { s.edit(n.back!); s.hush(); }}>Undo</button>}
      <button type="button" className="icon" aria-label="Dismiss" onClick={s.hush}><X aria-hidden /></button>
    </div>
  );
}

const never = () => () => {};

export function Shell({ children }: { children: ReactNode }) {
  const awake = useSyncExternalStore(never, () => true, () => false);
  const s = useStudio(), path = usePathname(), here = path.replace(/^\/admin\/?/, ""), page = here.split("/")[0];
  const [menu, setMenu] = useState(false), [publishing, setPublishing] = useState(false), title = useRef<HTMLHeadingElement>(null);
  const project = page === "projects" && here !== page ? s.draft.projects.find((p) => `projects/${p.id}` === here) : undefined;
  const name = project ? project.name || "New project" : (PAGES[page] ?? "Not found");

  useEffect(() => { document.title = `${name} | Portfolio Studio`; }, [name]);

  const { target, arrived } = s;
  useEffect(() => {
    if (!target || target.to !== path) return;
    const arrive = () => {
      let found: HTMLElement | null = null;
      // A problem may be in one line of a field, so look for what is around it too.
      for (let at = target.at; at && !found; at = at.includes(".") ? at.slice(0, at.lastIndexOf(".")) : "") found = document.getElementById(`f-${at}`);
      if (found) {
        for (let d = found.closest("details"); d; d = d.parentElement?.closest("details") ?? null) d.open = true;
        found.scrollIntoView({ block: "center" });
        found.focus({ preventScroll: true });
      } else {
        scrollTo(0, 0);
        title.current?.focus({ preventScroll: true });
      }
      arrived();
    };
    const coming = () => !!document.querySelector("#page [data-coming]");
    if (!coming()) return arrive();
    // The page is still being fetched, and the field with it.
    const watch = new MutationObserver(() => { if (!coming()) { watch.disconnect(); arrive(); } });
    watch.observe(document.getElementById("page")!, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, [target, path, arrived]);

  return (
    // Until its code has arrived the page would show what is typed and then forget it, so it takes nothing yet.
    <div className="studio" inert={!awake} data-menu={menu || undefined} data-preview={!!s.preview || undefined}>
      <a className="skip" href="#page">Skip to the page</a>
      <div className="side">
        <div className="side-top">
          <p className="brand">Harshith <span>Studio</span></p>
          <button type="button" className="icon menu" aria-expanded={menu} aria-controls="pages" aria-label={menu ? "Close the menu" : "Open the menu"} onClick={() => setMenu(!menu)}>{menu ? <X aria-hidden /> : <Menu aria-hidden />}</button>
        </div>
        <nav id="pages" aria-label="Studio">
          {MENU.map((part) => (
            <ul key={part[0]}>
              {part.map((to) => {
                const bad = [...s.problems.keys()].filter((at) => pageOf(s.draft, at).split("/")[0] === to).length, changed = s.pending.some((c) => c.page === to);
                return (
                  <li key={to} aria-current={to === page ? "page" : undefined}>
                    <Go to={to} onGo={() => setMenu(false)}>{PAGES[to]}{changed && <i title="Changed, not published yet"><span className="sr">, changed</span></i>}{bad > 0 && <b>{bad}<span className="sr"> to fix</span></b>}{to === "messages" && s.waiting > 0 && <b data-new>{s.waiting}<span className="sr"> new</span></b>}</Go>
                  </li>
                );
              })}
            </ul>
          ))}
          <ul className="side-foot">
            <li><a href="/" target="_blank">Open the site <ArrowUpRight aria-hidden /></a></li>
            <li><form action={signOut}><button>Sign out <LogOut aria-hidden /></button></form></li>
          </ul>
        </nav>
      </div>

      <div className="desk">
        <header className="bar">
          <h1 ref={title} tabIndex={-1}>{project && <Go to="projects">Projects</Go>}{name}</h1>
          <State />
          <div className="buttons">
            <button type="button" className="button" disabled={!s.unsaved || !!s.busy} onClick={() => void s.save()}>Save draft</button>
            <button type="button" className="button" aria-pressed={!!s.preview} disabled={!!s.busy} onClick={() => void s.see(s.preview ? null : project && !project.archived && (project.featured || project.standalone) ? `/projects/${project.id}` : "/")}>Preview</button>
            <button type="button" className="button main" disabled={(!s.pending.length && !s.unsaved) || !!s.busy} onClick={() => setPublishing(true)}>Publish</button>
          </div>
        </header>
        <main id="page">{children}</main>
      </div>

      {s.preview && <Preview />}
      <Notice />
      {publishing && <Publish onClose={() => setPublishing(false)} />}
      {s.clash && <Clash />}
    </div>
  );
}
