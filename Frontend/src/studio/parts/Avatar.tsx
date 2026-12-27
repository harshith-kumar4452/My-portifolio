"use client";

import { useState } from "react";
import type { ClipName } from "@/lib/mini/clips";
import type { FaceName } from "@/lib/mini/face";
import { LOOK, PASTIMES, TINT_NAMES, TINTS, type Extra, type Pastime, type Tint } from "@/lib/mini/look";
import { Group, Pick, Several, Slide, Text, useField } from "../fields";
import { Him } from "../Him";
import { put } from "../paths";
import { signOf } from "../portrait";
import { Go } from "../Shell";
import { useStudio } from "../store";

const named = <T extends string>(names: Partial<Record<T, string>>) => (Object.entries(names) as [T, string][]).map(([value, label]) => ({ value, label }));
const EXTRA: Record<Extra, string> = { letter: "Letter on the jacket", headphones: "Headphones", backpack: "Backpack", watch: "Watch", pockets: "Pockets on the trousers", glasses: "Glasses" };
const PASTIME: Record<Pastime, string> = {
  stroll: "Take a walk", juggle: "Juggle a football", dribble: "Dribble", explore: "Look at things", perch: "Sit on a picture", laptop: "Work on his laptop", read: "Read", music: "Listen to music",
  orbs: "Juggle lights", dance: "Dance", stretch: "Stretch", jump: "Jump", ponder: "Think", watch: "Check his watch", nap: "Nap",
};
const MOVES = named<ClipName>({
  idle: "Stand", walk: "Walk", run: "Run", fly: "Fly", wave: "Wave", present: "Present", point_right: "Point", talk: "Talk", listen: "Listen", think: "Think", thumbs: "Thumbs up", clap: "Clap", celebrate: "Celebrate",
  dance: "Dance", stretch: "Stretch", jump: "Jump", dribble: "Dribble", juggle: "Juggle", orbs: "Juggle lights", music: "Listen to music", watch: "Check his watch", laptop: "Work on his laptop", read: "Read", sleep: "Nap",
});
const FACE = named<FaceName>({ calm: "Resting", happy: "Happy", joy: "Overjoyed", curious: "Curious", thinking: "Thinking", focused: "Focused", surprised: "Surprised", sorry: "Sorry", asleep: "Asleep" });

/** One colour of his. Without a choice of the owner it is the one he was designed with. */
function Hue({ name }: { name: Tint }) {
  const f = useField<string>(`avatar.colours.${name}`), { label, hex } = TINTS[name];
  return (
    <div className="hue" data-changed={f.changed || undefined}>
      <input id={f.id} type="color" value={f.value ?? hex} onChange={(e) => (e.target.value === hex ? f.set(undefined) : f.set(e.target.value))} />
      <label htmlFor={f.id}>{label}</label>
      {f.value && <button type="button" className="link" aria-label={`First colour again for ${label}`} onClick={() => f.set(undefined)}>Undo</button>}
    </div>
  );
}

export function Avatar() {
  const s = useStudio(), a = s.draft.avatar, [move, setMove] = useState<ClipName>("idle"), [face, setFace] = useState<FaceName>("calm");
  const original = signOf(a) === signOf(LOOK);
  return (
    <div className="dressing">
      <div className="mirror">
        <Him look={a} clip={move} face={face} />
        <div className="tries">
          <label>Movement<select value={move} onChange={(e) => setMove(e.target.value as ClipName)}>{MOVES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
          <label>Face<select value={face} onChange={(e) => setFace(e.target.value as FaceName)}>{FACE.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
        </div>
        <p className="help">These two are only for looking at him here. Drag him to turn him round.</p>
      </div>
      <div>
        <Group title="Clothes" text="The same everywhere: in his room, beside the guide and on his button, which gets a new picture when you save.">
          <Pick at="avatar.top" options={named({ jacket: "Jacket over a T-shirt", tee: "T-shirt" })} />
          <Several at="avatar.extras" options={named(EXTRA)} />
          {!original && <button type="button" className="button add" onClick={() => { const was = a; s.act("He looks as he did at first.", (d) => put(d, "avatar", { ...d.avatar, ...LOOK }), (d) => put(d, "avatar", was)); }}>As he looked at first</button>}
        </Group>
        <Group title="Colours"><div className="hues">{TINT_NAMES.map((name) => <Hue key={name} name={name} />)}</div></Group>
        <Group title="Hair and beard">
          <Pick at="avatar.hair" options={named({ quiff: "Quiff", short: "Short" })} />
          {a.hair === "quiff" && <><Slide at="avatar.lift" min={0} max={1} low="As designed" high="Higher" /><Slide at="avatar.sweep" min={0} max={1} low="As designed" high="Further over" /></>}
          <Pick at="avatar.beard" options={named({ full: "Full beard", moustache: "Moustache", none: "None" })} />
        </Group>
        <Group title="Face">
          <Pick at="avatar.expression" options={named({ smile: "A light smile", grin: "A wide smile", serious: "Serious" })} />
          <Slide at="avatar.head" min={0.85} max={1.2} low="Smaller" high="Larger" />
        </Group>
        <Group title="Beside the guide" text={<>When a visitor opens the guide he flies out of his room and stays with them. What he says is under <Go to="guide">Guide</Go> and <Go to="voice">Voice</Go>.</>}>
          <Slide at="avatar.size" min={0.75} max={1.2} low="Smaller" high="Larger" />
          <Pick at="avatar.energy" options={named({ calm: "Calm", normal: "Normal", lively: "Lively" })} />
          <Several at="avatar.pastimes" options={PASTIMES.map((value) => ({ value, label: PASTIME[value] }))} />
          <Text at="avatar.greeting" />
        </Group>
      </div>
    </div>
  );
}
