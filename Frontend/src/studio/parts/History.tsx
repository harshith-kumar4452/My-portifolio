"use client";

import { useEffect, useState } from "react";
import { complete } from "@/lib/content/complete";
import type { Content } from "@/lib/content/schema";
import * as actions from "@/lib/studio/actions";
import { Changes, when } from "../Shell";
import { call, useStudio } from "../store";
import { changes } from "../words";

export function History() {
  const s = useStudio(), { version, say, start } = s;
  const [list, setList] = useState<actions.Past[] | null>(null), [open, setOpen] = useState<{ id: number; content: Content } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void call(actions.past()).then((r) => { if (live) { if (r.ok) setList(r.versions); else setFailed(r.error); } });
    return () => { live = false; };
  }, [version?.id]);

  const look = async (id: number) => {
    if (open?.id === id) return setOpen(null);
    const r = await call(actions.version(id));
    if (!r.ok) return say(r.error, true);
    setOpen({ id, content: complete(r.content, start.bundled) });
  };
  const restore = async (id: number, content: Content) => {
    const r = await call(actions.restore(id));
    if (!r.ok) return say(r.error, true);
    s.published(content, r.version);
    // Without a draft of its own, the page follows what is live.
    if (!s.pending.length && !s.unsaved) s.replace(content);
    setOpen(null);
    say(`Published version ${id} again.`);
  };

  if (failed) return <p className="empty">{failed}</p>;
  if (!list) return <p className="empty">Looking for earlier versions.</p>;
  if (!list.length) return <p className="empty">Nothing has been published from here yet. When you publish for the first time, what the site shows now is kept as the first version.</p>;
  return (
    <>
      <div className="lead"><p>Every time you publish, the whole site’s content is kept. Any version can be published again, and that is a new entry here, so nothing is lost.</p></div>
      <ol className="rows history">
        {list.map((v, i) => (
          <li key={v.id} aria-current={i === 0 || undefined}>
            <button type="button" className="version" aria-expanded={open?.id === v.id} onClick={() => void look(v.id)}>
              <strong>{v.note || `Version ${v.id}`}</strong><span>{i === 0 ? "On the site now, published " : "Published "}{when(v.published_at)}</span>
            </button>
            {open?.id === v.id && (
              <div className="opened">
                {i === 0 ? <p>This is the current version.</p> : (
                  <>
                    <h3>What publishing it again would change on the site</h3>
                    <Differences from={s.live} to={open.content} />
                    <div className="buttons">
                      <button type="button" className="button main" onClick={() => void restore(v.id, open.content)}>Publish this version again</button>
                      <button type="button" className="button" onClick={() => { const was = s.draft; s.act(`Version ${v.id} is now the draft on this screen. Nothing is public until you publish.`, () => open.content, () => was); }}>Open as the draft</button>
                    </div>
                  </>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>
    </>
  );
}

function Differences({ from, to }: { from: Content; to: Content }) {
  const list = changes(from, to);
  return list.length ? <Changes list={list} /> : <p>Nothing. It says the same as the site does now.</p>;
}
