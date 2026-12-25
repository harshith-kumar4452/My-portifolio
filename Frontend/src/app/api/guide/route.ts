import { z } from "zod";
import { getContent, visible } from "@/lib/content";
import { Id } from "@/lib/content/schema";
import { accept, request as compose, services } from "@/lib/guide/brief";
import { fromHere, setting, spend, visitor } from "@/lib/limits";

export const maxDuration = 20;

const no = (status: number, error: string) => Response.json({ error }, { status, headers: { "cache-control": "no-store" } });

/** What the guide knows: the same published content the pages show. How he should sound is for the model, so it stays here. */
export async function GET() {
  const c = visible(await getContent());
  const { tone, service, ...guide } = c.guide;
  void tone; void service;
  return Response.json({ content: { ...c, guide }, service: services(c) });
}

const Asked = z.strictObject({
  question: z.string().trim().min(1).max(400),
  history: z.array(z.strictObject({ you: z.string().max(400), him: z.string().max(1200) })).max(6).default([]),
  page: Id.optional(),
});

/** Asks the language model a question the rules cannot answer. Anything but a clean answer means the rules' own is used. */
export async function POST(request: Request) {
  if (!fromHere(request)) return no(403, "Ask from the site itself.");
  const c = visible(await getContent());
  if (!services(c).text) return no(503, "This service is not set up.");
  const body = await request.text();
  if (body.length > 12_000) return no(413, "That is too long.");
  let asked: z.infer<typeof Asked>;
  try { asked = Asked.parse(JSON.parse(body)); } catch { return no(400, "That is not a question."); }

  const who = visitor(request);
  const free = spend([
    { key: `ask:${who}`, most: 12, minutes: 10 }, { key: `ask-day:${who}`, most: 60, minutes: 1440 },
    { key: "ask-day", most: setting("GUIDE_DAILY_LIMIT", 600), minutes: 1440 },
  ]);
  if (!free) return no(429, "That is a lot of questions. Try again in a few minutes.");

  try {
    const r = await fetch("https://api.openai.com/v1/responses", {
      method: "POST", headers: { authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify(compose(c, asked, who)), signal: AbortSignal.any([request.signal, AbortSignal.timeout(12_000)]),
    });
    if (!r.ok) throw new Error(`status ${r.status}`);
    const { output } = (await r.json()) as { output?: { type: string; content?: { type: string; text?: string }[] }[] };
    const text = output?.flatMap((o) => (o.type === "message" ? (o.content ?? []) : [])).filter((x) => x.type === "output_text").map((x) => x.text ?? "").join("");
    const answer = accept(text, c, asked);
    return answer ? Response.json(answer, { headers: { "cache-control": "no-store" } }) : no(502, "No usable answer.");
  } catch (e) {
    // Never the question: conversations are not kept.
    if (!request.signal.aborted) console.error("guide: the language model did not answer,", e instanceof Error ? e.message : "unknown");
    return no(502, "No answer.");
  }
}
