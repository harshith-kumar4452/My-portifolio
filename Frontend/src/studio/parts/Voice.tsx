"use client";

import { Play, Square, Upload } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { fileAddress } from "@/lib/content/files";
import type { StoredFile } from "@/lib/studio/uploads";
import { SPEAKERS } from "@/lib/voice/lines";
import { Player, type Sounding } from "@/lib/voice/player";
import { keyOf, speechAt, type Line, type Timing } from "@/lib/voice/take";
import { Area, Frame, Group, Switch, Text, useField } from "../fields";
import { ACCEPT, plain, UploadButton } from "../files";
import { Him } from "../Him";
import { put } from "../paths";
import { count } from "../Shell";
import { useStudio } from "../store";
import { send } from "../upload";
import { leftOver, meantFor, sayings, script, withOwn, type Said } from "../voice";
import { wordsFor } from "../words";

/** Lets one line be heard at a time, and moves his mouth to it as on the site. */
function useHearing() {
  const player = useRef<{ p: Player; ctx: AudioContext } | null>(null), sounding = useRef<{ s: Sounding; timing: Timing } | null>(null), turn = useRef(0);
  const [id, setId] = useState<string | null>(null);
  const stop = useCallback(() => { turn.current++; sounding.current?.s.stop(0.1); sounding.current = null; setId(null); }, []);
  const hear = useCallback(async (id: string, line: Line) => {
    stop();
    const mine = turn.current;
    setId(id);
    if (!player.current) { const ctx = new AudioContext(); player.current = { ctx, p: new Player(ctx) }; }
    const take = await player.current.p.load(line);
    if (mine !== turn.current) return;
    sounding.current = { timing: take.timing, s: player.current.p.play(take, 0, () => { if (mine === turn.current) stop(); }) };
  }, [stop]);
  const mouth = useCallback(() => { const now = sounding.current; return now && speechAt(now.timing, now.s.at()).mouth; }, []);
  useEffect(() => () => { stop(); void player.current?.ctx.close(); player.current = null; }, [stop]);
  return { id, hear, stop, mouth };
}
type Hearing = ReturnType<typeof useHearing>;

function Listen({ h, id, line, name }: { h: Hearing; id: string; line: Line; name: string }) {
  const now = h.id === id;
  return <button type="button" className="button" aria-label={now ? "Stop" : `Listen to ${name}`} onClick={() => (now ? h.stop() : void h.hear(id, line))}>{now ? <Square aria-hidden /> : <Play aria-hidden />}{now ? "Stop" : "Listen"}</button>;
}

function Speaker({ h }: { h: Hearing }) {
  const s = useStudio(), f = useField<string>("voice.speaker"), text = s.start.bundled.voice.lines.home ?? "", key = keyOf(text); // everybody has recorded these words
  return (
    <Frame {...f} group>
      <ul className="speakers">
        {Object.entries(SPEAKERS).map(([id, v]) => (
          <li key={id}>
            <label><input type="radio" name={f.id} checked={f.value === id} onChange={() => f.set(id)} /><strong>{v.name}</strong><span>{v.about}</span></label>
            <Listen h={h} id={`speaker-${id}`} name={v.name} line={{ id, text, src: `/voice/${id}/${key}.mp3`, timed: v.timed }} />
          </li>
        ))}
      </ul>
    </Frame>
  );
}

function Words({ h, l }: { h: Hearing; l: Said }) {
  const s = useStudio(), own = s.draft.voice.own, said = !!l.text.trim(), speaker = SPEAKERS[s.draft.voice.speaker]?.name;
  const label = l.about ? `About ${l.about}` : wordsFor(l.at).label;
  return (
    <div className="spoken">
      <Area at={l.at} label={label} help="" optional rows={2} />
      {said && (
        <div className="beside">
          <Listen h={h} id={l.id} name={`“${label}”`} line={{ ...l, src: s.addressOf(l.src ?? undefined) ?? null }} />
          <UploadButton kind="sound" onDone={(file) => s.edit(d => put(d, "voice.own", withOwn(d.voice.own, l.key, fileAddress(file.path))))}>{l.mine ? "Another recording" : "Your recording"}</UploadButton>
          {l.mine && <button type="button" className="link" onClick={() => s.set("voice.own", own.filter((o) => o.key !== l.key))}>Take it out</button>}
          <p className="help" data-silent={!l.src || undefined}>{l.mine ? "In your recording" : l.src ? `Spoken by ${speaker}` : "Nobody has recorded these words yet, so he says them without a sound."}</p>
        </div>
      )}
    </div>
  );
}

/** Takes many recordings at once. Their names say which line each of them is for. */
function Together({ all }: { all: Said[] }) {
  const s = useStudio(), id = useId(), [now, setNow] = useState<string | null>(null), [wrong, setWrong] = useState<string[]>([]);
  const take = async (list: FileList | null) => {
    const given = [...(list ?? [])], bad: string[] = [], done: [string, StoredFile][] = [];
    setWrong([]);
    for (const [i, file] of given.entries()) {
      const line = meantFor(file.name, all);
      if (!line) { bad.push(`${file.name}: no line has this name.`); continue; }
      setNow(`Uploading ${i + 1} of ${given.length}`);
      const r = await send("sound", file, plain(file.name));
      if ("error" in r) { bad.push(`${file.name}: ${r.error}`); continue; }
      s.added(r.file, r.url);
      done.push([line.key, r.file]);
    }
    setNow(null);
    setWrong(bad);
    if (!done.length) return;
    s.edit((d) => put(d, "voice.own", done.reduce((own, [key, file]) => withOwn(own, key, fileAddress(file.path)), d.voice.own)));
    s.say(`${count(done.length, "recording")} in place. Listen to them here, then publish.`);
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([script(all)], { type: "text/plain" })), a = document.createElement("a");
    a.href = url;
    a.download = "what-mini-harshith-says.txt";
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <>
      <ol className="how">
        <li>Download the words. Each line has the file name that its recording needs.</li>
        <li>Record them, or let your trained voice speak them, in exactly those words.</li>
        <li>Upload all of them together. His mouth follows them by itself.</li>
      </ol>
      <div className="beside">
        <button type="button" className="button" onClick={download}>Download the words</button>
        <div className="upload">
          <input className="sr" id={id} type="file" multiple accept={ACCEPT.sound} disabled={!!now} onChange={(e) => { void take(e.target.files); e.target.value = ""; }} />
          <label className="button" htmlFor={id} data-busy={!!now || undefined}><Upload aria-hidden />{now ?? "Upload recordings"}</label>
        </div>
      </div>
      {wrong.length > 0 && <ul className="bad" role="alert">{wrong.map((w) => <li key={w}>{w}</li>)}</ul>}
    </>
  );
}

export function Voice() {
  const s = useStudio(), h = useHearing(), all = sayings(s.draft), said = all.filter((l) => l.text.trim()), mine = said.filter((l) => l.mine).length, silent = said.filter((l) => !l.src).length, old = leftOver(s.draft);
  const drop = () => { const was = s.draft.voice.own; s.act("Taken out.", (d) => put(d, "voice.own", d.voice.own.filter((o) => !old.some((x) => x.key === o.key))), (d) => put(d, "voice.own", was)); };
  return (
    <div className="dressing">
      <div className="mirror"><Him look={s.draft.avatar} clip={h.id ? "talk" : "idle"} mouth={h.mouth} /><p className="help">Press Listen and watch his mouth, as visitors will see it.</p></div>
      <div>
        <Group title="His voice">
          <Switch at="voice.on" />
          <Speaker h={h} />
          <Text at="voice.note" optional />
        </Group>
        <Group title="Your own voice" text={mine ? `${mine} of ${count(said.length, "line")} ${mine === 1 ? "is" : "are"} in your recordings. The others are spoken by the AI voice.` : "Until then the AI voice speaks. Your recordings take its place line by line, and nothing else on the site has to change."}>
          <Together all={all} />
          <p className="help">A voice that a computer has learned from yours is still an AI voice, so keep the note beside the controls for it.</p>
          {old.length > 0 && <p>{count(old.length, "recording")} {old.length === 1 ? "belongs" : "belong"} to words he no longer says. <button type="button" className="link" onClick={drop}>Take {old.length === 1 ? "it" : "them"} out</button></p>}
        </Group>
        <Group title="What he says" text={silent ? `${count(silent, "line")} ${silent === 1 ? "has" : "have"} no recording.` : "Every line has a recording."}>
          <div className="spokens" id="f-voice.lines" tabIndex={-1}>{all.map((l) => <Words key={l.id} h={h} l={l} />)}</div>
        </Group>
      </div>
    </div>
  );
}
