"use client";
import { Search, X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";

export type Entry = { name: string; type: string; href: string; terms?: string; skill?: string };

export function Finder({ entries }: { entries: Entry[] }) {
  const interactive = useSyncExternalStore(() => () => {}, () => true, () => false);
  const box = useRef<HTMLDialogElement>(null), trigger = useRef<HTMLButtonElement>(null);
  const [query, setQuery] = useState("");
  const hits = entries.filter(e => query.toLowerCase().trim().split(/\s+/).every(q =>
    [e.name,e.terms,e.type].join(" ").toLowerCase().includes(q)));
  function show() {
    const dialog = box.current!, r = trigger.current!.getBoundingClientRect();
    dialog.showModal();
    dialog.style.transformOrigin = (r.left + r.width/2 - dialog.offsetLeft) + "px 0";
    dialog.querySelector("input")?.focus();
  }
  function close() {
    const dialog = box.current!;
    const done = () => { dialog.close(); setQuery(""); };
    if (!document.documentElement.classList.contains("motion")) return done();
    dialog.animate([{opacity:1},{opacity:0,transform:"scaleX(.6)"}],130).finished.then(done,done);
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]") ||
        (e.target as HTMLElement)?.closest("input,textarea,select,[contenteditable]")) return;
      e.preventDefault(); show();
    }
    addEventListener("keydown",key);
    return () => removeEventListener("keydown",key);
  }, []);
  return <>
    <button type="button" ref={trigger} disabled={!interactive} className="find-trigger" aria-label="Search portfolio" aria-keyshortcuts="/" onClick={show}><Search size={18}/></button>
    <dialog ref={box} aria-label="Search portfolio" className="finder" data-lenis-prevent
      onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===e.currentTarget)close();}}
      onKeyDown={e=>{
        if (e.key==="Escape") { e.preventDefault(); close(); return; }
        const list = Array.from(box.current!.querySelectorAll("a"));
        const i = list.findIndex(el=>el===document.activeElement);
        if(e.key==="Enter" && e.target instanceof HTMLInputElement) { e.preventDefault(); list[0]?.click(); return; }
        if(!list.length || !["ArrowDown","ArrowUp"].includes(e.key))return;
        e.preventDefault();
        list[(Math.max(i,e.key==="ArrowUp"?0:-1)+(e.key==="ArrowUp"?-1:1)+list.length)%list.length].focus();
      }}>
      <div><Search size={18}/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} aria-label="Find in portfolio" placeholder="Projects, tools, hobbies…"/>
      <button aria-label="Close search" onClick={close}><X size={20}/></button></div>
      <ol>{hits.map(e=><li key={e.href+e.name}><Link href={e.href} prefetch={false} onClick={()=>{
        box.current?.close(); setQuery("");
        if(e.skill) window.dispatchEvent(new CustomEvent("hk:skill",{detail:e.skill}));
      }}>{e.name}<small>{e.type}</small></Link></li>)}
      {!hits.length && <li role="status">No matches. Try Python or chess.</li>}</ol>
    </dialog>
  </>;
}
