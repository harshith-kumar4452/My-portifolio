"use client";

import { AudioLines, FileText, Film } from "lucide-react";
import { useState } from "react";
import { fileAddress } from "@/lib/content/files";
import * as actions from "@/lib/studio/actions";
import type { Kind, StoredFile } from "@/lib/studio/uploads";
import { size, Thumb, UploadButton } from "../files";
import { Go, when } from "../Shell";
import { call, useStudio } from "../store";
import { pageOf, placeOf } from "../words";

const KIND: Record<Kind, string> = { picture: "Pictures", document: "PDFs", video: "Videos", sound: "Recordings of his voice" };

/** Every place in some content that holds this address. */
function placesOf(value: unknown, address: string, at = ""): string[] {
  if (value === address) return [at];
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([k, v]) => placesOf(v, address, at ? `${at}.${k}` : k));
}

function File({ f }: { f: StoredFile }) {
  const s = useStudio(), [name, setName] = useState(f.name), [sure, setSure] = useState(false), src = fileAddress(f.path);
  const places = placesOf(s.draft, src), live = placesOf(s.live, src).length > 0, real = s.addressOf(src);
  const rename = async () => {
    const next = name.trim();
    if (!next || next === f.name) return setName(f.name);
    const r = await call(actions.renameFile(f.path, next));
    if (!r.ok) { setName(f.name); return s.say(r.error, true); }
    s.setFiles((all) => all.map((x) => (x.path === f.path ? { ...x, name: next } : x)));
  };
  const remove = async () => {
    const r = await call(actions.removeFile(f.path));
    if (!r.ok) { setSure(false); return s.say(r.error, true); }
    s.setFiles((all) => all.filter((x) => x.path !== f.path));
    s.say(`Deleted ${f.name}.`);
  };
  return (
    <li>
      <a className="file" href={real} target="_blank" rel="noreferrer" aria-label={`Open ${f.name}`}>
        {f.kind === "picture" ? <Thumb src={src} /> : f.kind === "document" ? <FileText aria-hidden /> : f.kind === "video" ? <Film aria-hidden /> : <AudioLines aria-hidden />}
      </a>
      <input value={name} maxLength={120} aria-label="Name" onChange={(e) => setName(e.target.value)} onBlur={() => void rename()} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
      <p>{size(f.bytes)}{f.width && `, ${f.width} by ${f.height}`}, {when(f.added_at)}</p>
      {places.length > 0 ? <p>Used in {places.map((at, i) => <span key={at}>{i > 0 && ", "}<Go to={pageOf(s.draft, at)} at={at}>{placeOf(s.draft, at)}</Go></span>)}</p>
        : live ? <p>Still on the published site</p>
        : sure ? <p>Delete it for good? <button type="button" className="link danger" onClick={() => void remove()}>Delete</button> <button type="button" className="link" onClick={() => setSure(false)}>Keep</button></p>
        : <p>Not used. <button type="button" className="link danger" onClick={() => setSure(true)}>Delete</button></p>}
    </li>
  );
}

export function Media() {
  const s = useStudio();
  return (
    <>
      <div className="lead">
        <p>Files are private until something published uses them. Pictures are made smaller on their way in, and what the camera wrote into them, such as the place, is left behind.</p>
        <UploadButton kind={["picture", "document", "video"]} onDone={(f) => s.say(`Uploaded ${f.name}.`)}>Upload a file</UploadButton>
      </div>
      {s.files.length === 0 && <p className="empty">Nothing uploaded yet. The pictures and the résumé on the site now came with its code.</p>}
      {(Object.keys(KIND) as Kind[]).map((kind) => {
        const list = s.files.filter((f) => f.kind === kind);
        return list.length > 0 && (
          <section key={kind} className="shelf-part">
            <h2>{KIND[kind]}</h2>
            <ul className="library" data-kind={kind}>{list.map((f) => <File key={f.path} f={f} />)}</ul>
          </section>
        );
      })}
    </>
  );
}
