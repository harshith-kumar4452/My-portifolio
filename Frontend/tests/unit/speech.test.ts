import { afterEach, describe, expect, it, vi } from "vitest";
import { choose, forSpeech, say, sentences, shapeOf } from "@/lib/guide/speech";

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("reading an answer aloud", () => {
  it("does not spell out addresses", () => {
    expect(forSpeech("Use the form, or email at someone@example.com. He is also on GitHub.")).toBe("Use the form, or email. He is also on GitHub.");
    expect(forSpeech("Write to someone@example.com today.")).toBe("Write to the address on screen today.");
    expect(forSpeech("It is live at https://example.com/a?b=1 now.")).toBe("It is live at the link on screen now.");
  });
  it("says names the way he does", () => {
    expect(forSpeech("GenSathi and AgriChain")).toBe("Gen Saathi and Agri Chain");
    expect(forSpeech("CONVERGENCE 2K25, a B.Tech at VNR VJIET")).toBe("CONVERGENCE 2 K 25, a B Tech at VNR V J I E T");
  });
  it("splits at the ends of sentences and nowhere else", () => {
    expect(sentences("Next.js runs it. His CGPA is 9.1. Ready?")).toEqual(["Next.js runs it.", "His CGPA is 9.1.", "Ready?"]);
    expect(sentences("No full stop")).toEqual(["No full stop"]);
    expect(sentences("")).toEqual([]);
  });
  it("prefers an Indian English voice, then other English ones, and never another language", () => {
    const v = (name: string, lang: string) => ({ name, lang, localService: true });
    expect(choose([v("Zira", "en-US"), v("Heera", "en-IN"), v("Ravi", "en-IN")])?.name).toBe("Ravi");
    expect(choose([v("Zira", "en-US"), v("Ryan", "en-GB")])?.name).toBe("Ryan");
    expect(choose([v("Hedda", "de-DE")])).toBeUndefined();
  });
});

describe("his mouth", () => {
  it("opens for vowels and closes between words", () => {
    expect(shapeOf("a").aa).toBeGreaterThan(0.7);
    expect(shapeOf("O").oh).toBeGreaterThan(0.7);
    expect(shapeOf(" ")).toEqual({ aa: 0, ee: 0, oh: 0 });
    expect(shapeOf()).toEqual({ aa: 0, ee: 0, oh: 0 });
  });
  it("moves without sound, and shuts as soon as he is interrupted", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("requestAnimationFrame", (fn: () => void) => setTimeout(fn, 16));
    vi.stubGlobal("cancelAnimationFrame", clearTimeout);
    const mouth = { aa: 0, ee: 0, oh: 0 }, stop = new AbortController();
    let done = false;
    const talk = say("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", false, () => mouth, stop.signal).then(() => { done = true; });
    await vi.advanceTimersByTimeAsync(400);
    expect(mouth.aa).toBeGreaterThan(0.7);
    stop.abort();
    await talk;
    expect(done).toBe(true);
    expect(mouth).toEqual({ aa: 0, ee: 0, oh: 0 });
  });
});
