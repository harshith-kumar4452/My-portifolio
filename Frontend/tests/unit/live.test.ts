import { describe, expect, it, vi } from "vitest";
import { follow, type ServerEvent } from "@/lib/guide/live";

/** The other end of a call, as far as events go. */
function line(answer: (name: string, args: unknown) => Promise<string> | string = () => "Done.") {
  const heard: string[] = [], sent: Record<string, unknown>[] = [];
  const talk = follow({
    status: (s) => heard.push(s), you: (id, text) => heard.push(`you ${id}: ${text}`), him: (id, text) => heard.push(`him ${id}: ${text}`),
    call: async (name, args) => answer(name, args), end: (why) => heard.push(`end: ${why}`),
  }, (e) => sent.push(e));
  return { heard, sent, talk, play: async (...events: ServerEvent[]) => { for (const e of events) await talk.hear(e); } };
}
const asks = (...calls: { name: string; arguments: string }[]): ServerEvent =>
  ({ type: "response.done", response: { status: "completed", output: calls.map((c, i) => ({ type: "function_call", call_id: `c${i}`, ...c })) } });

describe("a live voice call", () => {
  it("follows whose turn it is and writes down both sides in order", async () => {
    const l = line();
    await l.play(
      { type: "input_audio_buffer.speech_started" }, { type: "input_audio_buffer.speech_stopped" }, { type: "input_audio_buffer.committed", item_id: "a" },
      { type: "response.created" }, { type: "output_audio_buffer.started" },
      { type: "response.output_audio_transcript.delta", item_id: "b", delta: "Maarg is " }, { type: "conversation.item.input_audio_transcription.completed", item_id: "a", transcript: " What is Maarg? " },
      { type: "response.output_audio_transcript.delta", item_id: "b", delta: "a project." }, { type: "response.done", response: { status: "completed", output: [] } }, { type: "output_audio_buffer.stopped" },
    );
    expect(l.heard).toEqual(["listening", "thinking", "you a: null", "speaking", "him b: Maarg is ", "you a: What is Maarg?", "him b: Maarg is a project.", "listening"]);
    expect(l.sent).toEqual([]);
  });

  it("runs the tools it is asked for, reports back and lets him carry on", async () => {
    const tool = vi.fn(() => "Went to Maarg.");
    const l = line(tool);
    await l.play(asks({ name: "show_project", arguments: '{"project_id":"maarg"}' }, { name: "open_resume", arguments: "" }));
    expect(tool.mock.calls).toEqual([["show_project", { project_id: "maarg" }], ["open_resume", {}]]);
    expect(l.sent.map((e) => e.type)).toEqual(["conversation.item.create", "conversation.item.create", "response.create"]);
    expect(l.sent[0].item).toEqual({ type: "function_call_output", call_id: "c0", output: "Went to Maarg." });
  });
  it("survives arguments that are not JSON", async () => {
    const tool = vi.fn(() => "No.");
    await line(tool).play(asks({ name: "show_project", arguments: "{oops" }));
    expect(tool).toHaveBeenCalledWith("show_project", null);
  });
  it("does not talk over a visitor who spoke while a tool was running", async () => {
    let finish: (text: string) => void = () => {};
    const l = line(() => new Promise<string>((done) => { finish = done; }));
    const work = l.play(asks({ name: "show_project", arguments: "{}" }));
    await l.play({ type: "input_audio_buffer.speech_started" });
    finish("Done.");
    await work;
    expect(l.sent.map((e) => e.type)).toEqual(["conversation.item.create"]);
  });
  it("ignores the tools of an answer that was cut short", async () => {
    const tool = vi.fn(() => "");
    const l = line(tool);
    await l.play({ type: "response.done", response: { status: "cancelled", output: [{ type: "function_call", name: "open_resume", call_id: "x", arguments: "{}" }] } });
    expect(tool).not.toHaveBeenCalled();
    expect(l.sent).toEqual([]);
  });

  it("lets a typed question interrupt him", async () => {
    const l = line();
    await l.play({ type: "response.created" }, { type: "output_audio_buffer.started" });
    l.talk.ask("What has he won?");
    expect(l.sent.map((e) => e.type)).toEqual(["response.cancel", "output_audio_buffer.clear", "conversation.item.create", "response.create"]);
    const quiet = line();
    quiet.talk.ask("What has he won?");
    expect(quiet.sent.map((e) => e.type)).toEqual(["conversation.item.create", "response.create"]);
  });

  it("ends when the service gives up, and says why in plain words", async () => {
    const l = line();
    await l.play({ type: "response.done", response: { status: "failed", status_details: { error: { code: "insufficient_quota" } } } });
    await l.play({ type: "error", error: { code: "session_expired" } }, { type: "error", error: { code: "something_small" } });
    expect(l.heard).toEqual(["end: The live voice is used up for now. You can type instead.", "end: null"]);
  });
});
