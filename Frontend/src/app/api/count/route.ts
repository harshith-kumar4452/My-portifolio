import { z } from "zod";
import { getLive, visible } from "@/lib/content";
import type { Content } from "@/lib/content/schema";
import { EVENTS, type Event } from "@/lib/count";
import { fromHere, spendHere, visitor } from "@/lib/limits";
import { addCount, connected } from "@/lib/studio/database";

const Told = z.strictObject({ event: z.enum(EVENTS), subject: z.string().max(60) });

/** Only things that exist on the published site can be counted, so the numbers cannot be filled with nonsense. */
function real(c: Content, event: Event, subject: string) {
  if (event === "project" || event === "diagram") return c.projects.some((p) => p.id === subject);
  if (event === "resume") return subject === "opened" || subject === "downloaded";
  if (event !== "asked") return subject === "";
  const [kind, id] = subject.split("/");
  const known = { section: c.sections, project: c.projects, skill: c.skills }[kind];
  return !!known?.some((x) => x.id === id);
}

/** Adds one to a number. Whoever sent it always gets the same empty answer. */
export async function POST(request: Request) {
  const nothing = new Response(null, { status: 204 });
  const { headers } = request;
  if (!connected() || !fromHere(request) || (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production")) return nothing;
  if (/bot|crawl|spider|slurp|lighthouse|headless/i.test(headers.get("user-agent") ?? "bot")) return nothing;
  if (/\bsb-[\w-]*auth-token/.test(headers.get("cookie") ?? "")) return nothing; // the owner, looking at the site
  const body = await request.text();
  if (body.length > 200) return nothing;
  let told: z.infer<typeof Told>;
  try { told = Told.parse(JSON.parse(body)); } catch { return nothing; }
  // Counted in memory only, so that nothing about a visitor is stored for the sake of a number.
  if (!spendHere([{ key: `count:${visitor(request)}`, most: 120, minutes: 60 }])) return nothing;
  try {
    const c = visible(await getLive());
    if (c.site.counting && real(c, told.event, told.subject)) await addCount(told.event, told.subject);
  } catch (e) {
    console.error("count:", e instanceof Error ? e.message : "unknown");
  }
  return nothing;
}
