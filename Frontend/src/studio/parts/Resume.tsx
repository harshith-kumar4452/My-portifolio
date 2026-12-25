"use client";

import { fileAddress, fileName } from "@/lib/content/files";
import { Group, useField } from "../fields";
import { size, UploadButton } from "../files";
import { when } from "../Shell";
import { useStudio } from "../store";

export function Resume() {
  const s = useStudio(), f = useField<string>("profile.resume"), now = f.value ?? "", shipped = s.start.bundled.profile.resume;
  const mine = s.files.filter((x) => x.kind === "document"), live = s.live.profile.resume;
  const all = [...mine.map((x) => ({ src: fileAddress(x.path), name: x.name, more: `${size(x.bytes)}, uploaded ${when(x.added_at)}` })), { src: shipped, name: "The one that came with the site", more: "" }];
  return (
    <>
      <Group title="On the site" text="Opens from the home page, the contact section and the guide.">
        <div id={f.id} tabIndex={-1}>
          <UploadButton kind="document" onDone={(x) => { f.set(fileAddress(x.path)); s.say("Uploaded. Publish to put it on the site."); }}>Upload a new résumé</UploadButton>
          {f.changed && <p className="aside">This one is not published yet. Visitors still get {fileName(live) ? "the previous one" : "the one that came with the site"}.</p>}
        </div>
        <iframe className="paper-view" title="The résumé" src={`${s.addressOf(now)}#navpanes=0&view=FitH`} key={now} />
      </Group>
      <Group title="Versions" text="Every upload is kept, so an earlier one can go back at any time. PDFs are deleted under Media.">
        <ul className="rows">
          {all.map((x) => (
            <li key={x.src} aria-current={x.src === now || undefined}>
              <p className="version"><strong>{x.name}</strong><span>{x.src === live ? "On the site now" : x.src === now ? "In the draft" : x.more}</span></p>
              <div className="row-tools">
                <a className="link" href={s.addressOf(x.src)} target="_blank" rel="noreferrer">View</a>
                {x.src !== now && <button type="button" className="link" onClick={() => f.set(x.src)}>Use this one</button>}
              </div>
            </li>
          ))}
        </ul>
      </Group>
    </>
  );
}
