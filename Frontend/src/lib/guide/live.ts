import type { LiveCall, LiveEvents } from "./session";
import type { Mouth } from "@/lib/mini/face";

/**
 * A live voice conversation in the browser, over WebRTC with OpenAI's Realtime API. The microphone opens only when this
 * is called, and closes with the call: when the visitor ends it, leaves the page, goes quiet, or after four minutes.
 */
export const CALL_SECONDS = 240;
const QUIET_SECONDS = 45;

type Part = { type?: string; name?: string; call_id?: string; arguments?: string };
/** The fields used here, of the many a server event can have. */
export type ServerEvent = {
  type: string; item_id?: string; delta?: string; transcript?: string;
  response?: { status?: string; output?: Part[]; status_details?: { error?: { code?: string } } };
  error?: { code?: string; message?: string };
};
type Send = (event: Record<string, unknown>) => void;

/** Turns the stream of events into a conversation. Kept apart from the connection so that it can be tested. */
export function follow(on: LiveEvents, send: Send) {
  const said = new Map<string, string>();
  let speaking = false, answering = false, turn = 0;
  const answer = () => { answering = true; send({ type: "response.create" }); };

  const hear = async (e: ServerEvent) => {
    switch (e.type) {
      case "response.created": answering = true; return;
      case "input_audio_buffer.speech_started": speaking = false; turn++; return on.status("listening");
      case "input_audio_buffer.speech_stopped": return on.status("thinking");
      // The place for the visitor's words is kept now, because they often arrive after his answer has begun.
      case "input_audio_buffer.committed": return on.you(e.item_id!, null);
      case "conversation.item.input_audio_transcription.completed": return on.you(e.item_id!, e.transcript?.trim() ?? "");
      case "conversation.item.input_audio_transcription.failed": return on.you(e.item_id!, "");
      case "output_audio_buffer.started": speaking = true; return on.status("speaking");
      case "output_audio_buffer.stopped": case "output_audio_buffer.cleared": speaking = false; return on.status("listening");
      case "response.output_audio_transcript.delta": {
        const text = (said.get(e.item_id!) ?? "") + (e.delta ?? "");
        said.set(e.item_id!, text);
        return on.him(e.item_id!, text);
      }
      case "response.done": {
        answering = false;
        const { status, output = [], status_details } = e.response ?? {};
        if (status === "failed") return on.end(/quota|billing|rate_limit/.test(status_details?.error?.code ?? "") ? "The live voice is used up for now. You can type instead." : "The call broke off. You can type instead, or try again.");
        if (status === "cancelled") return;
        const calls = output.filter((x) => x.type === "function_call" && x.call_id), now = turn;
        for (const x of calls) {
          let args: unknown = null;
          try { args = JSON.parse(x.arguments || "{}"); } catch {}
          send({ type: "conversation.item.create", item: { type: "function_call_output", call_id: x.call_id, output: await on.call(x.name ?? "", args) } });
        }
        if (!calls.length) { if (!speaking) on.status("listening"); }
        else if (now === turn) answer(); // if the visitor has spoken since, their words get the answer
        return;
      }
      case "error": if (/session_expired|session_not_found/.test(e.error?.code ?? "")) on.end(null);
    }
  };
  return {
    hear,
    /** Something typed during a call. */
    ask(text: string) {
      if (answering) send({ type: "response.cancel" });
      if (speaking) send({ type: "output_audio_buffer.clear" });
      send({ type: "conversation.item.create", item: { type: "message", role: "user", content: [{ type: "input_text", text }] } });
      answer();
    },
    /** So that the visitor hears that the call is open. */
    hello() {
      answering = true;
      send({ type: "response.create", response: { instructions: "Say hello in one short sentence and ask what the visitor would like to see. Do not call a tool." } });
    },
  };
}

/** Opens his mouth with the sound of his voice: low notes open it, higher ones widen it. */
function lipSync(stream: MediaStream, mouth: () => Mouth | undefined) {
  const audio = new AudioContext(), ear = audio.createAnalyser();
  ear.fftSize = 512;
  audio.createMediaStreamSource(stream).connect(ear);
  const bins = new Uint8Array(ear.frequencyBinCount), step = audio.sampleRate / ear.fftSize;
  const level = (from: number, to: number) => {
    let sum = 0;
    const a = Math.floor(from / step), b = Math.ceil(to / step);
    for (let i = a; i < b; i++) sum += bins[i];
    return sum / (b - a) / 255;
  };
  let frame = 0;
  const tick = () => {
    ear.getByteFrequencyData(bins);
    const low = level(200, 700), mid = level(700, 1800), high = level(1800, 3600), loud = Math.min(1, Math.max(0, (low + mid) * 1.1 - 0.25));
    const his = mouth();
    if (his) Object.assign(his, { AA: loud * 0.9, EE: Math.min(1, loud * high * 1.6), OH: Math.max(0, loud * (low - mid) * 1.5) });
    frame = requestAnimationFrame(tick);
  };
  tick();
  return () => {
    cancelAnimationFrame(frame);
    const his = mouth();
    if (his) Object.assign(his, { AA: 0, EE: 0, OH: 0 });
    void audio.close();
  };
}

/** Opens a call. Fails if the microphone is refused or the call cannot be set up. */
export async function connect(on: LiveEvents, mouth: () => Mouth | undefined, signal: AbortSignal): Promise<LiveCall> {
  const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const peer = new RTCPeerConnection(), channel = peer.createDataChannel("oai-events"), speaker = new Audio();
  speaker.autoplay = true;
  let open = true, hushLips = () => {}, quiet = 0, limit = 0;
  const end = (why: string | null = null, tell = false) => {
    if (!open) return;
    open = false;
    clearTimeout(quiet); clearTimeout(limit);
    signal.removeEventListener("abort", left);
    document.removeEventListener("visibilitychange", away);
    removeEventListener("pagehide", left);
    mic.getTracks().forEach((t) => t.stop());
    hushLips();
    speaker.srcObject = null;
    channel.close();
    peer.close();
    if (tell) on.end(why);
  };
  const left = () => end();
  const away = () => { if (document.hidden) end("The call ended when you left the page.", true); };
  const stir = () => {
    clearTimeout(quiet);
    quiet = window.setTimeout(() => end("The call ended because it went quiet. Press the microphone to carry on.", true), QUIET_SECONDS * 1000);
  };
  signal.addEventListener("abort", left, { once: true });
  document.addEventListener("visibilitychange", away);
  addEventListener("pagehide", left);

  try {
    signal.throwIfAborted();
    mic.getAudioTracks().forEach((t) => peer.addTrack(t, mic));
    peer.ontrack = ({ streams: [voice] }) => {
      speaker.srcObject = voice;
      try { hushLips(); hushLips = lipSync(voice, mouth); } catch {} // he can be heard without moving his lips
    };
    const ready = new Promise<void>((done, fail) => {
      const wait = setTimeout(() => fail(new Error("no connection")), 15_000);
      channel.onopen = () => { clearTimeout(wait); done(); };
    });
    ready.catch(() => {}); // also reported below, unless something earlier failed first
    const talk = follow({ ...on, end: (why) => end(why, true) }, (event) => { if (channel.readyState === "open") channel.send(JSON.stringify(event)); });
    channel.onmessage = ({ data }) => {
      const event = JSON.parse(String(data)) as ServerEvent;
      if (/speech_started|transcript|output_audio_buffer|response\.created/.test(event.type)) stir();
      void talk.hear(event);
    };
    peer.onconnectionstatechange = () => { if (peer.connectionState === "failed") end("The connection was lost. You can type instead, or try again.", true); };

    await peer.setLocalDescription();
    const r = await fetch("/api/guide/voice", { method: "POST", headers: { "content-type": "application/sdp" }, body: peer.localDescription!.sdp, signal });
    if (!r.ok) throw new Error(`status ${r.status}`);
    await peer.setRemoteDescription({ type: "answer", sdp: await r.text() });
    await ready;
    signal.throwIfAborted();
    stir();
    limit = window.setTimeout(() => end("That was the four-minute limit. Press the microphone to carry on, or type.", true), CALL_SECONDS * 1000);
    talk.hello();
    return { ask: (text) => { stir(); talk.ask(text); }, mute: (off) => mic.getAudioTracks().forEach((t) => { t.enabled = !off; }), end: () => end() };
  } catch (e) {
    end();
    throw e;
  }
}
