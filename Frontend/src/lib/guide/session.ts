import type { Content } from "@/lib/content/schema";
import type { Hearing } from "./speech";
import { sleep, type inFront } from "./stage";
import { createGuide, type Context, type Control, type Link, type Reply, type Topic } from "./think";
import { brings, check, checkCall, receipt, type Call } from "./tools";

/**
 * One visitor's conversation with the guide: what has been said, what he is doing now, the tour, and whose turn it is.
 * It knows nothing about React, the page or the browser's speech engine. Those are handed to it, so all of this can be
 * tested on its own. Anything the visitor does interrupts whatever he was doing.
 */
export type Status = "ready" | "listening" | "thinking" | "speaking";
export type Line = {
  id: number; mine?: true; text: string; calls: Call[]; links: Link[];
  /** What was done on the page along with it, and whether that is still going on. */
  did: string[]; doing?: boolean;
};
export type State = {
  lines: Line[];
  /** What to offer now. */
  next: string[];
  status: Status;
  /** Words recognised so far, while listening. */
  heard: string;
  /** Speak answers aloud. */
  sound: boolean;
  /** Listen again after each spoken answer. */
  handsFree: boolean;
  tour: { at: number; total: number; paused: boolean; seconds: number } | null;
  /** The note about where the sound goes, shown before the microphone is used for the first time. */
  consent: Ear | null;
  /** A live voice conversation is open, and whether its microphone is off. */
  live: boolean;
  muted: boolean;
  /** There is some way to speak to him. */
  mic: boolean;
  trouble: string | null;
};
/** The two ways to be heard. Each sends the sound somewhere else, so each is agreed to by itself. */
export type Ear = "browser" | "live";

export type Turn = { you: string; him: string };
export type Parts = {
  content: Content;
  /** Which paid services the owner has set up. Without them everything still works, with rules and the browser's own speech. */
  service: { text: boolean; voice: boolean };
  can: { listen: boolean; speak: boolean };
  body: {
    /** Listening, thinking or speaking until the returned function is called. */
    hold(mood: "listening" | "thinking" | "speaking"): () => void;
    act(calls: Call[], signal: AbortSignal): Promise<boolean[]>;
    front(): ReturnType<typeof inFront> & Pick<Context, "absent">;
    scroll(way: 1 | -1): void;
  };
  say(text: string, loud: boolean, signal: AbortSignal): Promise<void>;
  listen(heard: (text: string) => void, signal: AbortSignal): Hearing;
  /** Asks the language model. Null means the rules' own answer will do. */
  consult(question: string, history: Turn[], page: string | undefined, signal: AbortSignal): Promise<Pick<Reply, "text" | "calls" | "next" | "sure"> | null>;
  connect(on: LiveEvents, signal: AbortSignal): Promise<LiveCall>;
  close(): void;
  /** Puts a question on the paper for the jar. */
  write?(question: string): void;
  /** For the owner's counts: that something was asked and what it brought up, never the question. */
  count?(event: "question" | "call" | "asked", subject?: string): void;
};
export type LiveEvents = {
  status(status: Status): void;
  /** Null while the words are still being worked out. The id says which line it belongs to. */
  you(id: string, text: string | null): void;
  /** Grows as he speaks. */
  him(id: string, text: string): void;
  call(name: string, args: unknown): Promise<string>;
  end(why: string | null): void;
};
export type LiveCall = { ask(text: string): void; mute(on: boolean): void; end(): void };

type Stop = Content["guide"]["quickTour"][number];
const CONTINUE = "Continue the tour";
const words = (text: string) => text.split(/\s+/).length;
/** Seconds needed to read something at an easy pace. */
export const reading = (text: string) => 2 + words(text) / 3.4;

export class Session {
  state: State;
  private listeners = new Set<() => void>();
  private guide: ReturnType<typeof createGuide>;
  private run = new AbortController();
  private topic?: Topic;
  private asked: string[] = [];
  private unanswered?: string;
  private stops: Stop[] = [];
  private hearing: Hearing | null = null;
  private call: LiveCall | null = null;
  /** Separate from the turn, because a call goes on when the visitor interrupts him. */
  private line = new AbortController();
  private liveLines = new Map<string, number>();
  private count = 0;
  /** Set once the visitor has chosen sound on or off, after which it is never changed for them. */
  private chosen = false;

  constructor(private parts: Parts, prefs: { sound?: boolean; allowed?: Ear[] } = {}) {
    this.guide = createGuide(parts.content, { text: parts.service.text });
    this.allowed = new Set(prefs.allowed);
    this.chosen = prefs.sound !== undefined;
    this.state = {
      lines: [], next: this.guide.openers(parts.body.front()), status: "ready", heard: "", sound: !!prefs.sound && parts.can.speak,
      handsFree: false, tour: null, consent: null, live: false, muted: false, mic: parts.can.listen || parts.service.voice, trouble: null,
    };
    this.add({ text: `${parts.content.guide.greeting}${parts.service.text ? " Some questions go to OpenAI to be answered, so leave out anything private." : ""}` });
  }
  /** What the visitor has read the note about and agreed to. */
  private allowed: Set<Ear>;

  subscribe = (tell: () => void) => {
    this.listeners.add(tell);
    return () => void this.listeners.delete(tell);
  };
  snapshot = () => this.state;
  private set(patch: Partial<State>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((tell) => tell());
  }
  private add(line: Partial<Line> & { text: string }) {
    const full: Line = { id: ++this.count, calls: [], links: [], did: [], ...line };
    this.set({ lines: [...this.state.lines, full].slice(-60) });
    return full.id;
  }
  private change(id: number, patch: Partial<Line>) {
    this.set({ lines: this.state.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) });
  }
  private drop(id: number) {
    this.set({ lines: this.state.lines.filter((l) => l.id !== id) });
  }

  /** Stops whatever is going on and starts something new. */
  private begin() {
    this.run.abort(new DOMException("Interrupted", "AbortError"));
    this.run = new AbortController();
    // The space kept under an interrupted answer goes now, not after the next one has been scrolled to.
    this.set({ lines: this.state.lines.map((l) => (l.doing ? { ...l, doing: false } : l)), status: "ready", heard: "", trouble: null, consent: null });
    return this.run.signal;
  }

  /** Falls silent. A tour waits where it is. */
  hush() {
    this.begin();
    if (this.state.tour) this.set({ tour: { ...this.state.tour, paused: true } });
  }

  /** The window has been opened again, perhaps on another page. */
  back() {
    if (!this.state.tour) this.set({ next: this.guide.openers({ ...this.parts.body.front(), asked: this.asked }), trouble: null });
  }

  /** The window is closing. */
  leave() {
    this.hush();
    this.hangUp(null);
    this.set({ tour: null });
  }

  // ------------------------------------------------------------ questions

  async ask(question: string, spoken = false) {
    const q = question.replace(/\s+/g, " ").trim().slice(0, 400);
    if (!q) return;
    if (q === CONTINUE && this.state.tour) return this.go(this.state.tour.at);
    const signal = this.begin();
    if (this.call) {
      this.add({ mine: true, text: q });
      return this.call.ask(q);
    }
    const context: Context = { ...this.parts.body.front(), touring: !!this.state.tour, topic: this.topic, offered: this.state.next, asked: this.asked, unanswered: this.unanswered };
    const rules = this.guide.think(q, context);
    if (rules.control) return this.obey(rules.control);
    this.parts.count?.("question");
    const history = this.history();
    this.add({ mine: true, text: q });
    this.asked = [...this.asked, q].slice(-20);
    if (this.state.tour) this.set({ tour: { ...this.state.tour, paused: true } });
    let reply = rules;
    if (!rules.sure && this.parts.service.text) {
      this.set({ status: "thinking", next: [] });
      const release = this.parts.body.hold("thinking");
      const better = await this.parts.consult(q, history, context.page, signal).catch(() => null);
      release();
      if (signal.aborted) return;
      if (better) reply = { ...rules, ...better, links: [], topic: undefined };
    }
    if (reply.paper) { this.parts.write?.(reply.paper); this.unanswered = undefined; } else if (!reply.sure) this.unanswered = q;
    await this.answer(reply, signal);
    if (spoken && this.state.handsFree && !signal.aborted) void this.listen();
  }

  private async answer(reply: Reply, signal: AbortSignal) {
    const tour = reply.calls.find((c) => c.tool === "start_quick_tour" || c.tool === "start_guided_tour");
    if (tour) return this.tour(tour.tool === "start_quick_tour" ? "quickTour" : "fullTour");
    this.note(reply.calls);
    this.topic = reply.topic ?? this.topic;
    const id = this.add({ text: reply.text, links: reply.links, calls: reply.calls });
    this.set({ next: [...(this.state.tour ? [CONTINUE] : []), ...reply.next].slice(0, 4) });
    await this.deliver(id, reply.text, reply.calls, signal);
  }

  private note(calls: Call[]) {
    for (const what of new Set(calls.map(brings))) if (what) this.parts.count?.("asked", what);
  }

  /** Says a line and does what goes with it at the same time. */
  private async deliver(id: number, text: string, calls: Call[], signal: AbortSignal) {
    const done = calls.map((c) => receipt(c, this.parts.content));
    const told = !this.state.tour || this.state.tour.paused; // a tour shows its own progress
    this.set({ status: "speaking" });
    if (told && done.some(Boolean)) this.change(id, { doing: true });
    const talk = this.parts.say(text, this.state.sound, signal);
    const worked = await this.parts.body.act(calls, signal);
    if (signal.aborted) return;
    this.change(id, { doing: false, did: told ? done.filter((d, i) => d && worked[i]).slice(-1).map(String) : [] });
    const release = this.parts.body.hold("speaking");
    await talk;
    release();
    if (!signal.aborted) this.set({ status: "ready" });
  }

  /** Does again what came with an earlier answer. */
  async again(line: Line) {
    const signal = this.begin();
    await this.parts.body.act(line.calls, signal);
  }

  /** A question about the project in hand, without repeating its name. */
  short(question: string) {
    const name = this.parts.content.projects.find((p) => p.id === this.topic?.project)?.name;
    if (!name || !question.includes(name) || question === `Tell me about ${name}`) return question;
    return question.replace(` in ${name}`, "").replace(` about ${name}`, "").replace(` for ${name}`, "").replace(`the ${name} `, "the ").replace(` ${name} screenshots`, " the screenshots").replace(name, "it");
  }

  private history(): Turn[] {
    const turns: Turn[] = [];
    for (const l of this.state.lines) {
      if (l.mine) turns.push({ you: l.text, him: "" });
      else if (turns.length) turns[turns.length - 1].him = l.text;
    }
    return turns.slice(-6);
  }

  private obey(order: Control) {
    const { tour } = this.state;
    switch (order) {
      case "stop": case "pause": return this.hush();
      case "resume": return tour ? this.go(tour.at) : undefined;
      case "next": return this.step(1);
      case "back": return this.step(-1);
      case "end": return this.endTour();
      case "voice-on": return this.speakUp(true);
      case "voice-off": return this.speakUp(false);
      case "up": case "down": return this.parts.body.scroll(order === "down" ? 1 : -1);
      case "close": return this.parts.close();
      case "repeat": {
        const last = this.state.lines.findLast((l) => !l.mine);
        if (last) return this.deliver(last.id, last.text, [], this.run.signal);
      }
    }
  }

  // ------------------------------------------------------------ tours

  async tour(which: "quickTour" | "fullTour") {
    const { sections, projects, guide } = this.parts.content;
    // Anything hidden or archived since the tour was written is passed over.
    this.stops = guide[which].filter((s) => sections.some((x) => x.id === s.section && x.shown) && (!s.project || projects.some((p) => p.id === s.project)));
    if (this.stops.length) return this.go(0);
  }

  /** Goes to a stop, and on to the next one after enough time to read it. */
  async go(from: number) {
    const signal = this.begin(), total = this.stops.length;
    for (let at = Math.max(0, from); at < total; at++) {
      const { say, section, project } = this.stops[at];
      const seconds = this.state.sound ? words(say) / 2.5 + 1 : reading(say);
      this.set({ tour: { at, total, paused: false, seconds }, next: [] });
      this.topic = project ? { project } : undefined;
      const call = checkCall(project ? { tool: "show_project", value: project } : { tool: "navigate_to_section", value: section }, this.parts.content);
      const id = this.add({ text: say, calls: call ? [call] : [] });
      const read = this.state.sound ? Promise.resolve() : sleep(seconds * 1000, signal).catch(() => {});
      await this.deliver(id, say, call ? [call] : [], signal);
      await read;
      if (!signal.aborted) await sleep(900, signal).catch(() => {});
      if (signal.aborted) return;
    }
    this.endTour();
  }

  step(by: 1 | -1) {
    const { tour } = this.state;
    if (!tour) return;
    if (tour.at + by >= tour.total) return this.endTour();
    return this.go(tour.at + by);
  }

  endTour() {
    this.begin();
    this.set({ tour: null, next: this.guide.openers({ asked: ["Give me the quick tour", ...this.asked] }).slice(0, 3) });
  }

  // ------------------------------------------------------------ voice

  speakUp(on: boolean) {
    this.chosen = true;
    this.set({ sound: on && this.parts.can.speak });
    if (!on) this.hush();
  }

  setHandsFree(on: boolean) {
    this.set({ handsFree: on });
  }

  /** The microphone button: starts, finishes the sentence, or ends the call. */
  mic(): void | Promise<void> {
    if (this.hearing) return this.hearing.finish();
    if (this.call) return this.hangUp(null);
    const ear: Ear = this.parts.service.voice ? "live" : "browser";
    if (!this.allowed.has(ear)) {
      this.hush();
      return this.set({ consent: ear });
    }
    return ear === "live" ? this.talk() : this.listen();
  }
  /** Agrees to the note on screen. Answers with everything agreed to so far. */
  allow() {
    if (this.state.consent) this.allowed.add(this.state.consent);
    void this.mic();
    return [...this.allowed];
  }
  decline() {
    this.set({ consent: null });
  }
  /** Switches the microphone off and on again during a call. */
  mute() {
    if (!this.call) return;
    this.call.mute(!this.state.muted);
    this.set({ muted: !this.state.muted });
  }

  private async listen() {
    const signal = this.begin();
    if (this.state.tour) this.set({ tour: { ...this.state.tour, paused: true } });
    if (!this.chosen && this.parts.can.speak) this.set({ sound: true }); // someone who speaks to him expects to be spoken to
    this.set({ status: "listening" });
    const release = this.parts.body.hold("listening");
    let said = "", trouble: string | null = null;
    try {
      this.hearing = this.parts.listen((heard) => { if (!signal.aborted) this.set({ heard }); }, signal);
      said = await this.hearing.words;
      if (!said) trouble = "I did not catch that. Try again, or type it.";
    } catch (e) {
      const why = e instanceof Error ? e.message : "";
      trouble = /not-allowed/.test(why) ? "The microphone is blocked for this site. You can type instead."
        : /audio-capture/.test(why) ? "I cannot find a microphone. You can type instead."
        : "This browser cannot turn speech into text right now. You can type instead.";
    }
    this.hearing = null;
    release();
    if (signal.aborted) return;
    if (said) return this.ask(said, true);
    this.set({ status: "ready", heard: "", trouble });
  }

  /** A live conversation with the voice model. It hears, answers aloud and uses the same tools. */
  private async talk(): Promise<void> {
    const turn = this.begin();
    if (this.state.tour) this.set({ tour: { ...this.state.tour, paused: true } });
    this.set({ status: "thinking", next: [] });
    const { content, body } = this.parts;
    const line = (this.line = new AbortController());
    turn.addEventListener("abort", () => { if (!this.call) line.abort(); }, { once: true }); // changed their mind before it opened

    let release = () => {}, busy = 0;
    const pose = () => {
      release();
      const { status } = this.state;
      release = busy || status === "ready" ? () => {} : body.hold(status); // pointing at something comes before standing and talking
    };
    const write = (key: string, text: string, mine?: true) => {
      const id = this.liveLines.get(key);
      if (id) this.change(id, { text });
      else this.liveLines.set(key, this.add({ mine, text }));
    };
    try {
      const call = await this.parts.connect({
        status: (status) => { this.set({ status }); pose(); },
        you: (key, text) => {
          const id = this.liveLines.get(key);
          if (text === "" && id) { this.drop(id); this.liveLines.delete(key); } // a cough, or a door
          else if (text !== "") write(key, text ?? "…", true);
        },
        him: (key, text) => write(key, text),
        call: async (name, args) => {
          busy++;
          try { return await this.fromModel(name, args, () => { busy--; pose(); }); } catch { return "That did not work. Answer in words instead."; }
        },
        end: (why) => { release(); this.hangUp(why); },
      }, line.signal);
      if (line.signal.aborted) return call.end();
      this.call = call;
      this.parts.count?.("call");
      this.set({ live: true, muted: false, status: "listening" });
      pose();
    } catch (e) {
      release();
      if (line.signal.aborted) return;
      const why = e instanceof DOMException ? e.name : "";
      if (why === "NotAllowedError") return this.set({ status: "ready", trouble: "The microphone is blocked for this site. You can type instead." });
      if (why === "NotFoundError") return this.set({ status: "ready", trouble: "I cannot find a microphone. You can type instead." });
      // The service is down or used up, but the browser may be able to listen by itself.
      this.parts.service = { ...this.parts.service, voice: false };
      this.set({ status: "ready", mic: this.parts.can.listen });
      if (this.parts.can.listen) return this.mic();
      this.set({ trouble: `The live voice is not available right now. You can type instead, or write to ${content.profile.email}.` });
    }
  }

  /** Something the voice model wants done. It hears back as soon as that is under way, so that he does not fall silent. */
  private async fromModel(name: string, args: unknown, finished: () => void) {
    const { content, body } = this.parts;
    const call = check(name, args, content);
    if (!call) { finished(); return "That is not something you can do. Answer in words instead."; }
    if (call.tool === "start_quick_tour" || call.tool === "start_guided_tour") {
      finished();
      const stops = content.guide[call.tool === "start_quick_tour" ? "quickTour" : "fullTour"];
      return `Lead the tour yourself. At each stop call show_project or navigate_to_section first, then say the line in your own words, then go straight on to the next stop. Stop at once if the visitor speaks. Stops: ${JSON.stringify(stops)}`;
    }
    this.note([call]);
    const signal = this.run.signal;
    const work = body.act([call], signal).then(([worked]) => worked).finally(finished);
    const done = await Promise.race([work, sleep(1500, signal).then(() => true, () => false)]);
    return done ? `${receipt(call, content) ?? "Done"}. It is on the screen now.` : "That could not be shown. Answer in words instead.";
  }

  private hangUp(why: string | null) {
    const { call } = this;
    this.call = null;
    this.line.abort();
    this.liveLines.clear();
    call?.end();
    if (call) this.set({ live: false, muted: false, status: "ready", trouble: why, next: this.guide.openers({ ...this.parts.body.front(), asked: this.asked }) });
  }
}
