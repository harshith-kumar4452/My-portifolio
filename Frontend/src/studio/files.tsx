"use client";

import { FileText, Film, Upload, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { fileAddress, fileName } from "@/lib/content/files";
import type { Kind, StoredFile } from "@/lib/studio/uploads";
import { Frame, useField } from "./fields";
import { useStudio } from "./store";
import { send } from "./upload";

export const ACCEPT: Record<Kind, string> = { picture: "image/*", document: "application/pdf", video: "video/mp4,video/webm", sound: ".mp3,.m4a,.ogg,.opus,.wav,audio/*" };
export const plain = (name: string) => name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim() || "File";
export const size = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

/** A button that takes a file from the computer and puts it in the library. */
export function UploadButton({ kind, children, onDone, main }: { kind: Kind | Kind[]; children: ReactNode; onDone(file: StoredFile): void; main?: boolean }) {
  const s = useStudio(), id = useId(), kinds = [kind].flat();
  const [part, setPart] = useState<number | null>(null), [problem, setProblem] = useState<string | null>(null);
  const take = async (list: FileList | null) => {
    const file = list?.[0];
    if (!file) return;
    const real = kinds.length === 1 ? kinds[0] : kinds.find((k) => (k === "picture" ? file.type.startsWith("image/") : k === "document" ? file.type === "application/pdf" : k === "video" ? file.type.startsWith("video/") : file.type.startsWith("audio/")));
    if (!real) return setProblem("The site cannot use that kind of file.");
    setProblem(null);
    setPart(0);
    const r = await send(real, file, plain(file.name), setPart);
    setPart(null);
    if ("error" in r) return setProblem(r.error);
    s.added(r.file, r.url);
    onDone(r.file);
  };
  return (
    <div className="upload">
      <input
        className="sr" id={id} type="file" accept={kinds.map((k) => ACCEPT[k]).join(",")} disabled={part !== null}
        onChange={(e) => { void take(e.target.files); e.target.value = ""; }}
      />
      <label className={main ? "button main" : "button"} htmlFor={id} data-busy={part !== null || undefined}><Upload aria-hidden />{part === null ? children : part < 1 ? `Uploading, ${Math.round(part * 100)}%` : "Checking"}</label>
      {problem && <p className="bad" role="alert">{problem}</p>}
    </div>
  );
}

/** A window over the page. Escape and a press outside close it. */
export function Dialog({ title, onClose, wide, children }: { title: string; onClose(): void; wide?: boolean; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => { box.current?.showModal(); }, []);
  return (
    <dialog ref={box} className={wide ? "wide" : undefined} aria-labelledby={id} onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
      <div>
        <header><h2 id={id}>{title}</h2><button type="button" className="icon" aria-label="Close" onClick={() => box.current?.close()}><X aria-hidden /></button></header>
        {children}
      </div>
    </dialog>
  );
}

/** Pictures that came with the site are not in the library, but they can be chosen again. */
function useShipped() {
  const s = useStudio(), found = new Set<string>();
  const look = (v: unknown): void => {
    if (typeof v === "string") { if (/^\/(?!files\/)[\w\-./]+\.(webp|avif|jpe?g|png)$/i.test(v)) found.add(v); }
    else if (v && typeof v === "object") Object.values(v).forEach(look);
  };
  [s.start.bundled, s.live, s.draft].forEach(look);
  return [...found];
}

export function Thumb({ src, alt = "" }: { src?: string; alt?: string }) {
  const s = useStudio(), real = s.addressOf(src);
  return real ? <img src={real} alt={alt} loading="lazy" decoding="async" /> : <span className="no-picture">No picture</span>;
}

function Library({ kind, now, onPick, onClose }: { kind: "picture" | "document" | "video"; now?: string; onPick(address: string): void; onClose(): void }) {
  const s = useStudio(), shipped = useShipped(), mine = s.files.filter((f) => f.kind === kind);
  const what = { picture: "picture", document: "PDF", video: "video" }[kind];
  return (
    <Dialog title={`Choose a ${what}`} onClose={onClose} wide>
      <UploadButton kind={kind} main onDone={(f) => onPick(fileAddress(f.path))}>Upload a {what}</UploadButton>
      {mine.length > 0 ? (
        <ul className="shelf" data-kind={kind}>
          {mine.map((f) => (
            <li key={f.path}>
              <button type="button" aria-pressed={now === fileAddress(f.path)} onClick={() => onPick(fileAddress(f.path))}>
                {kind === "picture" ? <Thumb src={fileAddress(f.path)} /> : kind === "video" ? <Film aria-hidden /> : <FileText aria-hidden />}
                <span>{f.name}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="help">Nothing uploaded yet.</p>}
      {kind === "picture" && (
        <>
          <h3>Came with the site</h3>
          <ul className="shelf" data-kind={kind}>
            {shipped.map((src) => <li key={src}><button type="button" aria-pressed={now === src} onClick={() => onPick(src)}><Thumb src={src} /><span>{src.split("/").at(-1)}</span></button></li>)}
          </ul>
        </>
      )}
    </Dialog>
  );
}

type FileProps = { at: string; label?: string; help?: string; optional?: boolean; /** What to set beside the address, when choosing one makes a new thing. */ make?(address: string): unknown; };

/** A picture on the site: what it is now, and a way to choose another. */
export function Picture({ at, optional, ...own }: FileProps) {
  const f = useField<string>(at), [open, setOpen] = useState(false);
  return (
    <Frame {...f} group label={own.label ?? f.label} help={own.help ?? f.help}>
      <div className="picture">
        <Thumb src={f.value} />
        <div>
          <button type="button" className="button" onClick={() => setOpen(true)}>{f.value ? "Choose another" : "Choose a picture"}</button>
          {optional && f.value && <button type="button" className="link" onClick={() => f.set(undefined)}>Remove</button>}
        </div>
      </div>
      {open && <Library kind="picture" now={f.value} onPick={(src) => { f.set(src); setOpen(false); }} onClose={() => setOpen(false)} />}
    </Frame>
  );
}

/** A picture or PDF that proves something. */
export function Proof({ at }: { at: string }) {
  const s = useStudio(), f = useField<string>(at), [open, setOpen] = useState<"picture" | "document" | null>(null);
  const pdf = f.value?.toLowerCase().endsWith(".pdf"), name = f.value && fileName(f.value);
  return (
    <Frame {...f} group label={f.label} help={f.help}>
      <div className="picture">
        {f.value && (pdf ? <a className="paper" href={s.addressOf(f.value)} target="_blank" rel="noreferrer"><FileText aria-hidden />{s.files.find((x) => x.path === name)?.name ?? f.value.split("/").at(-1)}</a> : <Thumb src={f.value} />)}
        <div>
          <button type="button" className="button" onClick={() => setOpen("picture")}>Choose a picture</button>
          <button type="button" className="button" onClick={() => setOpen("document")}>Choose a PDF</button>
          {f.value && <button type="button" className="link" onClick={() => f.set(undefined)}>Remove</button>}
        </div>
      </div>
      {open && <Library kind={open} now={f.value} onPick={(src) => { f.set(src); setOpen(null); }} onClose={() => setOpen(null)} />}
    </Frame>
  );
}

/** Something that is there or not, such as a diagram or a video, with its file and its words kept together. */
export function Attached({ at, kind, children }: { at: string; kind: "picture" | "video"; children: ReactNode }) {
  const s = useStudio(), f = useField<{ src: string }>(at), inner = useField<string>(`${at}.src`), [open, setOpen] = useState(false);
  const empty = kind === "picture" ? { alt: "" } : { about: "" };
  return (
    <>
      <Frame {...inner} group changed={f.changed} label={inner.label} help={inner.help}>
        <div className="picture">
          {f.value && (kind === "picture" ? <Thumb src={f.value.src} /> : <video src={s.addressOf(f.value.src)} controls preload="metadata" />)}
          <div>
            <button type="button" className="button" onClick={() => setOpen(true)}>{f.value ? "Choose another" : kind === "picture" ? "Choose a picture" : "Choose a video"}</button>
            {f.value && <button type="button" className="link" onClick={() => f.set(undefined)}>Remove</button>}
          </div>
        </div>
        {open && <Library kind={kind} now={f.value?.src} onPick={(src) => { f.set({ ...empty, ...f.value, src }); setOpen(false); }} onClose={() => setOpen(false)} />}
      </Frame>
      {f.value && children}
    </>
  );
}
