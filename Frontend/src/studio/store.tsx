"use client";

import { createContext, useCallback, useContext, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { complete } from "@/lib/content/complete";
import { fileName } from "@/lib/content/files";
import { Content } from "@/lib/content/schema";
import * as actions from "@/lib/studio/actions";
import type { No, Yes } from "@/lib/studio/actions";
import type { StoredFile } from "@/lib/studio/uploads";
import { put, same } from "./paths";
import { changes, type Change } from "./words";

export type Start = {
  email: string;
  /** What came with the code: the starting point, and the way to fill in what older content lacks. */
  bundled: Content;
  draft: { content: unknown; saved_at: string } | null;
  live: { content: unknown; id: number; published_at: string } | null;
  files: StoredFile[];
  /** Addresses at which the owner's browser can see private files for a while. */
  lent: Record<string, string>;
  /** Whether the server has a key for the language model. */
  key: boolean;
};
type Notice = { text: string; bad?: boolean; back?: (d: Content) => Content };

type Store = {
  start: Start;
  draft: Content;
  live: Content;
  version: { id: number; at: string } | null;
  savedAt: string | null;
  unsaved: boolean;
  pending: Change[];
  /** By place, such as "projects.2.name". */
  problems: Map<string, string>;
  files: StoredFile[];
  busy: string | null;
  notice: Notice | null;
  clash: boolean;
  /** The page of the site in the preview, or null when it is closed. `asked` goes up with every request, `turn` with everything saved. */
  preview: { path: string; asked: number; turn: number } | null;
  /** Where to go next: a page of the Studio, and a field on it. */
  target: { to: string; at?: string } | null;
  set(at: string, value: unknown): void;
  edit(change: (d: Content) => Content): void;
  /** A change that would be hard to do over: says what happened, and offers the way back. */
  act(text: string, change: (d: Content) => Content, back: (d: Content) => Content): void;
  remove(what: string, change: (d: Content) => Content, back: (d: Content) => Content): void;
  say(text: string, bad?: boolean): void;
  hush(): void;
  save(): Promise<string | null | false>;
  publish(note: string): Promise<boolean>;
  discard(): Promise<void>;
  /** After a clash: take the other draft, or put this one in its place. */
  settle(mine: boolean): Promise<void>;
  /** Puts other content in the draft, such as an earlier version. */
  replace(content: unknown): void;
  published(content: Content, version: number): void;
  /** Opens the preview at a page of the site, or closes it. */
  see(path: string | null): Promise<void>;
  /** The preview is open in a tab of its own as well, so closing it here must not end it there. */
  detach(): void;
  go(page: string, at?: string): void;
  arrived(): void;
  addressOf(src?: string): string | undefined;
  added(file: StoredFile, url: string): void;
  setFiles(change: (files: StoredFile[]) => StoredFile[]): void;
};

const Ctx = createContext<Store | null>(null);
export function useStudio() {
  const s = useContext(Ctx);
  if (!s) throw new Error("This part of the Studio is outside it");
  return s;
}

/** Calls the server, and turns a lost connection into an answer like any other. */
export async function call<T extends object>(work: Promise<Yes<T> | No>): Promise<Yes<T> | No> {
  try { return await work; } catch { return { ok: false, error: "The site did not answer. Check your connection and try again. What you typed is still here." }; }
}

export function Studio({ start, children }: { start: Start; children: ReactNode }) {
  const [first] = useState(() => {
    const live = complete(start.live?.content, start.bundled);
    return { live, draft: start.draft ? complete(start.draft.content, start.bundled) : live };
  });
  const [draft, setDraft] = useState(first.draft);
  const [kept, setKept] = useState(first.draft); // as it was last saved
  const [live, setLive] = useState(first.live);
  const [savedAt, setSavedAt] = useState(start.draft?.saved_at ?? null);
  const [version, setVersion] = useState(start.live && { id: start.live.id, at: start.live.published_at });
  const [files, setFiles] = useState(start.files);
  const [lent, setLent] = useState(start.lent);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [clash, setClash] = useState(false);
  const [preview, setPreview] = useState<Store["preview"]>(null);
  const [target, setTarget] = useState<Store["target"]>(null);

  const now = useRef({ draft, kept, live, savedAt });
  useEffect(() => { now.current = { draft, kept, live, savedAt }; }, [draft, kept, live, savedAt]);

  // Checking everything takes a few milliseconds, so typing goes first.
  const settled = useDeferredValue(draft);
  const problems = useMemo(() => {
    const found = new Map<string, string>(), r = Content.safeParse(settled);
    if (!r.success) for (const { path, message } of r.error.issues) if (!found.has(path.join("."))) found.set(path.join("."), message);
    return found;
  }, [settled]);
  const pending = useMemo(() => changes(live, settled), [live, settled]);
  const unsaved = useMemo(() => !same(draft, kept), [draft, kept]);

  const say = useCallback((text: string, bad?: boolean) => setNotice({ text, bad }), []);
  const set = useCallback((at: string, value: unknown) => setDraft((d) => put(d, at, value)), []);
  const act = useCallback<Store["act"]>((text, change, back) => { setDraft(change); setNotice({ text, back }); }, []);

  const save = useCallback(async () => {
    const { draft, kept, live, savedAt } = now.current;
    if (same(draft, kept)) return savedAt;
    setBusy("Saving");
    // A draft that says what the site already says is no draft.
    const drop = () => actions.discard().then((r) => (r.ok ? { ...r, saved_at: null } : r));
    const r = await call<{ saved_at: string | null }>(same(draft, live) ? drop() : actions.save(draft, savedAt));
    setBusy(null);
    if (!r.ok) {
      if (r.why === "saved elsewhere") setClash(true); else say(r.error, true);
      return false;
    }
    setKept(draft);
    setSavedAt(r.saved_at);
    setPreview((p) => p && { ...p, turn: p.turn + 1 });
    return r.saved_at;
  }, [say]);

  const published = useCallback((content: Content, id: number) => {
    setLive(content);
    setVersion({ id, at: new Date().toISOString() });
    setPreview((p) => p && { ...p, turn: p.turn + 1 });
  }, []);

  const publish = useCallback(async (note: string) => {
    const at = await save();
    if (!at) return false;
    const { draft } = now.current;
    setBusy("Publishing");
    const r = await call(actions.publish(at, note));
    setBusy(null);
    if (!r.ok) {
      if (r.why === "saved elsewhere") setClash(true); else say(r.error, true);
      return false;
    }
    setSavedAt(null);
    published(draft, r.version);
    say("Published. The site and the guide now use it.");
    return true;
  }, [save, say, published]);

  const discard = useCallback(async () => {
    setBusy("Discarding");
    const r = await call(actions.discard());
    setBusy(null);
    if (!r.ok) return say(r.error, true);
    const { draft: was, live } = now.current;
    setDraft(live);
    setKept(live);
    setSavedAt(null);
    setPreview((p) => p && { ...p, turn: p.turn + 1 });
    setNotice({ text: "The draft is gone. This is the published site again.", back: () => was });
  }, [say]);

  const settle = useCallback(async (mine: boolean) => {
    const r = await call(actions.reload());
    if (!r.ok) return say(r.error, true);
    const theirs = r.live ? complete(r.live.content, start.bundled) : start.bundled;
    setLive(theirs);
    setVersion(r.live && { id: r.live.id, at: r.live.published_at });
    const saved = r.draft ? complete(r.draft.content, start.bundled) : theirs;
    setKept(saved);
    setSavedAt(r.draft?.saved_at ?? null);
    if (!mine) setDraft(saved);
    setClash(false);
    say(mine ? "Yours is kept. Save it to put it in place of the other one." : "This is the draft that was saved last.");
  }, [say, start.bundled]);

  const detached = useRef(false);
  const see = useCallback(async (path: string | null) => {
    if (path === null) {
      setPreview(null);
      if (!detached.current) void call(actions.preview(false));
      return;
    }
    if ((await save()) === false) return;
    const r = await call(actions.preview(true));
    if (!r.ok) return say(r.error, true);
    setPreview((p) => ({ path, asked: (p?.asked ?? 0) + 1, turn: p?.turn ?? 0 }));
  }, [save, say]);

  const go = useCallback((page: string, at?: string) => {
    const to = `/admin${page && `/${page}`}`;
    if (location.pathname !== to) history.pushState(null, "", to);
    setTarget({ to, at });
  }, []);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "s") { e.preventDefault(); void save(); }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [save]);
  useEffect(() => {
    if (!unsaved) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", stay);
    return () => removeEventListener("beforeunload", stay);
  }, [unsaved]);

  const store = useMemo<Store>(() => ({
    start, draft, live, version, savedAt, unsaved, pending, problems, files, busy, notice, clash, preview, target,
    set, edit: setDraft, act, remove: (what, change, back) => act(`Removed ${what}.`, change, back), say, hush: () => setNotice(null), save, publish, discard, settle, published, see, go,
    replace: (content) => setDraft(complete(content, start.bundled)),
    detach: () => { detached.current = true; },
    arrived: () => setTarget(null),
    addressOf: (src) => { const name = src && fileName(src); return name ? lent[name] : src; },
    added: (file, url) => { setFiles((all) => [file, ...all.filter((f) => f.path !== file.path)]); setLent((all) => ({ ...all, [file.path]: url })); },
    setFiles,
  }), [start, draft, live, version, savedAt, unsaved, pending, problems, files, busy, notice, clash, preview, target, lent, set, act, say, save, publish, discard, settle, published, see, go]);

  return <Ctx value={store}>{children}</Ctx>;
}
