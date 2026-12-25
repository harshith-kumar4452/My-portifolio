import "server-only";
import type { Content } from "@/lib/content/schema";
import { accept, request as compose, type Asked } from "./brief";

/** Puts one question to the language model. Null means it said nothing that may be shown; no answer at all is an error. */
export async function consult(c: Content, asked: Asked, who: string, signal?: AbortSignal) {
  const limit = AbortSignal.timeout(12_000);
  const r = await fetch("https://api.openai.com/v1/responses", {
    method: "POST", headers: { authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify(compose(c, asked, who)), signal: signal ? AbortSignal.any([signal, limit]) : limit,
  });
  if (!r.ok) throw new Error(`status ${r.status}`);
  const { output } = (await r.json()) as { output?: { type: string; content?: { type: string; text?: string }[] }[] };
  const text = output?.flatMap((o) => (o.type === "message" ? (o.content ?? []) : [])).filter((x) => x.type === "output_text").map((x) => x.text ?? "").join("");
  return accept(text, c, asked);
}
