/** Talking and listening with what the browser already has. It costs nothing and needs no key. */
export type Mouth = { aa: number; ee: number; oh: number };

/** Mouth shapes for each letter: open, wide, round. Rough, but at speaking speed it reads as talking. */
const SHAPES: Record<string, [number, number, number]> = {
  a: [0.85, 0.1, 0], e: [0.3, 0.6, 0], i: [0.15, 0.75, 0], y: [0.1, 0.65, 0], o: [0.25, 0, 0.85], u: [0.1, 0, 0.75], w: [0, 0, 0.7], q: [0, 0, 0.6],
  h: [0.35, 0.1, 0], k: [0.3, 0.15, 0], g: [0.3, 0.15, 0], c: [0.2, 0.25, 0], r: [0.15, 0.05, 0.35], l: [0.25, 0.25, 0], n: [0.15, 0.25, 0],
  t: [0.12, 0.3, 0], d: [0.15, 0.28, 0], s: [0.05, 0.4, 0], z: [0.05, 0.4, 0], x: [0.05, 0.4, 0], j: [0.12, 0.1, 0.35], f: [0.05, 0.2, 0], v: [0.05, 0.2, 0],
};
export function shapeOf(letter = ""): Mouth {
  const [aa, ee, oh] = SHAPES[letter.toLowerCase()] ?? (/\d/.test(letter) ? [0.4, 0.3, 0.1] : [0, 0, 0]);
  return { aa, ee, oh };
}

/** Moves the mouth along a line of text. at() puts it back in step when the browser says where it has got to. */
function lips(text: string, mouth: () => Mouth | undefined, speed: number) {
  let from = 0, since = performance.now(), frame = 0;
  const show = (m: Mouth) => { const his = mouth(); if (his) Object.assign(his, m); };
  const tick = () => {
    show(shapeOf(text[Math.floor(from + ((performance.now() - since) / 1000) * speed)]));
    frame = requestAnimationFrame(tick);
  };
  tick();
  return {
    at(index: number) { from = index; since = performance.now(); },
    stop() { cancelAnimationFrame(frame); show(shapeOf()); },
  };
}

/** Written answers read aloud: addresses are not spelled out, and names are said the way he says them. */
export const forSpeech = (text: string) => text
  .replace(/ at [\w.+-]+@[\w-]+(\.\w+)+/g, "").replace(/[\w.+-]+@[\w-]+(\.\w+)+/g, "the address on screen")
  .replace(/https?:\/\/\S+/g, "the link on screen")
  .replace(/\bGenSathi\b/g, "Gen Saathi").replace(/\bAgriChain\b/g, "Agri Chain").replace(/\bVJIET\b/g, "V J I E T").replace(/\bCSI SBC\b/g, "C S I, S B C")
  .replace(/\b2K(\d\d)\b/g, "2 K $1").replace(/\bB\.\s?Tech\b/g, "B Tech").replace(/\bB\.\s?S\.?(?=\s)/g, "B S").replace(/[“”"*_#]/g, "").trim();

export const sentences = (text: string) => text.match(/\S.*?(?:[.!?]+(?=\s|$)|$)/g) ?? [];

/** A voice that suits him: Indian English and a young man's if there is one, then the most natural of the rest. */
export function choose<V extends { lang: string; name: string; localService: boolean }>(voices: V[]): V | undefined {
  const score = (v: V) =>
    (/^en[-_]IN/i.test(v.lang) ? 6 : /^en[-_]GB/i.test(v.lang) ? 2 : /^en/i.test(v.lang) ? 1 : -99) +
    (/prabhat|ravi|rishi|aarav|kunal/i.test(v.name) ? 5 : /\b(male|guy|ryan|daniel|andrew|brian|arthur|thomas|mark)\b/i.test(v.name) ? 3 : 0) +
    (/natural|neural|premium|enhanced|google/i.test(v.name) ? 1.5 : 0);
  return voices.filter((v) => /^en/i.test(v.lang)).sort((a, b) => score(b) - score(a))[0];
}

const synth = () => (typeof speechSynthesis === "undefined" ? null : speechSynthesis);
/** Chrome fills its list of voices a moment after the first request for it. */
const voices = async () => {
  const s = synth();
  if (!s || s.getVoices().length) return s?.getVoices() ?? [];
  await new Promise((done) => { s.addEventListener("voiceschanged", done, { once: true }); setTimeout(done, 800); });
  return s.getVoices();
};
let current: SpeechSynthesisUtterance | null = null; // kept, because Chrome drops the events of one nobody holds

function utter(text: string, voice: SpeechSynthesisVoice | undefined, mouth: () => Mouth | undefined, signal: AbortSignal) {
  return new Promise<void>((done) => {
    const u = (current = new SpeechSynthesisUtterance(text));
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? "en-IN";
    u.rate = 1.03;
    u.pitch = 1.12;
    let moving: ReturnType<typeof lips> | null = null;
    const finish = () => {
      clearTimeout(guard);
      signal.removeEventListener("abort", stop);
      moving?.stop();
      if (current === u) current = null;
      done();
    };
    const stop = () => { synth()!.cancel(); finish(); };
    const guard = setTimeout(stop, 4000 + text.length * 140); // some browsers never report the end
    u.onstart = () => { moving ??= lips(text, mouth, 14.5); };
    u.onboundary = (e) => moving?.at(e.charIndex);
    u.onend = u.onerror = finish;
    signal.addEventListener("abort", stop, { once: true });
    synth()!.speak(u);
  });
}

/** Says something out loud, or only moves his mouth. Finishes when he has, or as soon as he is interrupted. */
export async function say(text: string, loud: boolean, mouth: () => Mouth | undefined, signal: AbortSignal) {
  if (signal.aborted) return;
  const line = forSpeech(text);
  if (loud && synth()) {
    const voice = choose(await voices());
    for (const s of sentences(line)) if (!signal.aborted) await utter(s, voice, mouth, signal);
    return;
  }
  const speed = 17, moving = lips(line, mouth, speed);
  await new Promise<void>((done) => {
    const timer = setTimeout(done, Math.min(8000, (line.length / speed) * 1000));
    signal.addEventListener("abort", () => { clearTimeout(timer); done(); }, { once: true });
  });
  moving.stop();
}

export const canSpeak = () => !!synth();

// ------------------------------------------------------------ listening

type Result = ArrayLike<{ transcript: string }>;
type Recogniser = {
  lang: string; interimResults: boolean; continuous: boolean;
  onresult: ((e: { results: ArrayLike<Result> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
};
const recogniser = () => {
  const w = window as unknown as Record<string, (new () => Recogniser) | undefined>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};
export const canListen = () => typeof window !== "undefined" && !!recogniser();

export type Hearing = { words: Promise<string>; finish(): void };

/** Listens for one question. The browser asks for the microphone itself. Fails with the browser's reason. */
export function listen(heard: (text: string) => void, signal: AbortSignal): Hearing {
  const r = new (recogniser()!)();
  r.lang = /^en\b/i.test(navigator.language) ? navigator.language : "en-IN";
  r.interimResults = true;
  r.continuous = false;
  const words = new Promise<string>((done, fail) => {
    let text = "";
    r.onresult = ({ results }) => { text = Array.from(results, (x) => x[0].transcript).join(" ").replace(/\s+/g, " ").trim(); heard(text); };
    r.onerror = ({ error }) => { if (error !== "aborted" && error !== "no-speech") fail(new Error(error)); };
    r.onend = () => done(text);
    signal.addEventListener("abort", () => r.abort(), { once: true });
    r.start();
  });
  return { words, finish: () => r.stop() };
}
