import { after } from "next/server";
import { getContent, visible } from "@/lib/content";
import { call, services } from "@/lib/guide/brief";
import { CALL_SECONDS } from "@/lib/guide/live";
import { fromHere, setting, spend, visitor } from "@/lib/limits";

export const maxDuration = 300;

const CALLS = "https://api.openai.com/v1/realtime/calls";
const no = (status: number, error: string) => Response.json({ error }, { status, headers: { "cache-control": "no-store" } });

/**
 * Opens a voice call. The browser sends its connection offer here, this server adds the key and the instructions, and
 * the sound then travels between the browser and OpenAI. The key never leaves the server.
 */
export async function POST(request: Request) {
  if (!fromHere(request)) return no(403, "Call from the site itself.");
  const c = visible(await getContent());
  if (!c.site.guide || !services(c).voice) return no(503, "This service is not set up.");
  const offer = await request.text();
  if (!offer.startsWith("v=0") || offer.length > 30_000) return no(400, "That is not a connection offer.");

  const who = visitor(request);
  const free = await spend([
    { key: `call:${who}`, most: 3, minutes: 10 }, { key: `call-day:${who}`, most: 8, minutes: 1440 },
    { key: "call-day", most: setting("GUIDE_DAILY_CALLS", 25), minutes: 1440 },
  ]);
  if (!free) return no(429, "That is a lot of calls. Try again later.");

  const headers = { authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "openai-safety-identifier": who };
  const form = new FormData();
  form.set("sdp", offer);
  form.set("session", JSON.stringify(call(c)));
  try {
    const r = await fetch(CALLS, { method: "POST", headers, body: form, signal: AbortSignal.timeout(12_000) });
    if (!r.ok) throw new Error(`status ${r.status}`);
    const id = r.headers.get("location")?.split("/").pop();
    // The page hangs up by itself. This makes sure of it, because a call left open costs money for up to an hour.
    if (id && /^[\w-]+$/.test(id)) after(async () => {
      await new Promise((done) => setTimeout(done, (CALL_SECONDS + 5) * 1000));
      await fetch(`${CALLS}/${id}/hangup`, { method: "POST", headers }).catch(() => {});
    });
    return new Response(await r.text(), { status: 201, headers: { "content-type": "application/sdp", "cache-control": "no-store" } });
  } catch (e) {
    console.error("guide: the voice call did not open,", e instanceof Error ? e.message : "unknown");
    return no(502, "The call did not open.");
  }
}
