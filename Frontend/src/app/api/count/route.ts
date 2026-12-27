import { z } from "zod";
import { getLive, visible } from "@/lib/content";
import type { Content } from "@/lib/content/schema";
import { EVENTS, LINKS, LONGEST, MOST, type Event } from "@/lib/count";
import { fromHere, spendHere, visitor } from "@/lib/limits";
import { addCounts, connected } from "@/lib/studio/database";
import { browserOf, DEVICES, SOURCE } from "@/lib/visit";

const Told = z.strictObject({ events: z.array(z.tuple([z.enum(EVENTS), z.string().max(60), z.int().min(1).max(LONGEST)])).min(1).max(MOST) });
/** These describe the beginning of a visit, so a message holds each of them once at most. */
const ARRIVAL: Event[] = ["visit", "visitor", "source", "device"];

/** Only things that exist on the published site can be counted, so the numbers cannot be filled with nonsense. */
function real(c: Content, event: Event, subject: string) {
  const among = (list: { id: string }[], id = subject) => list.some((x) => x.id === id);
  switch (event) {
    case "visitor": return /^(new|[1-9]\d{0,3})$/.test(subject);
    case "source": return SOURCE.test(subject);
    case "device": return (DEVICES as readonly string[]).includes(subject);
    case "link": return (LINKS as readonly string[]).includes(subject);
    case "view": return ["home", "projects", "privacy"].includes(subject) || among(c.projects);
    case "section": return subject === "home" || among(c.sections);
    case "seen": case "project": case "diagram": case "demo": case "code": return among(c.projects);
    case "asked": { const [kind, id] = subject.split("/"); return among({ section: c.sections, project: c.projects, skill: c.skills }[kind] ?? [], id); }
    default: return subject === "";
  }
}

/** Adds to the sums of the day. Whoever sent it always gets the same empty answer. */
export async function POST(request: Request) {
  const nothing = new Response(null, { status: 204 });
  const { headers } = request, agent = headers.get("user-agent") ?? "bot";
  if (!connected() || !fromHere(request) || (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production")) return nothing;
  if (/bot|crawl|spider|slurp|lighthouse|headless/i.test(agent)) return nothing;
  if (/\bsb-[\w-]*auth-token/.test(headers.get("cookie") ?? "")) return nothing; // the owner, looking at the site
  const body = await request.text();
  if (body.length > 4000) return nothing;
  let told: z.infer<typeof Told>;
  try { told = Told.parse(JSON.parse(body)); } catch { return nothing; }
  // Counted in memory only, so that nothing about a visitor is stored for the sake of a number.
  const who = visitor(request);
  if (!spendHere([{ key: `count:${who}`, most: 240, minutes: 60 }])) return nothing;
  try {
    const c = visible(await getLive());
    if (!c.site.counting) return nothing;
    const seen = new Set<Event>(), list = told.events.filter(([event, subject, times]) => {
      if (!real(c, event, subject) || (times > 1 && event !== "seconds") || (ARRIVAL.includes(event) && seen.has(event))) return false;
      seen.add(event);
      return true;
    }).map(([event, subject, times]) => ({ event: event as string, subject, times }));
    // Who arrives forty times in an hour is not a visitor.
    const arrived = seen.has("visit") && spendHere([{ key: `visits:${who}`, most: 40, minutes: 60 }]), counted = arrived ? list : list.filter((x) => !ARRIVAL.includes(x.event as Event));
    if (arrived) {
      const country = headers.get("x-vercel-ip-country") ?? "";
      counted.push({ event: "browser", subject: browserOf(agent), times: 1 });
      if (/^[A-Z]{2}$/.test(country)) counted.push({ event: "country", subject: country, times: 1 });
    }
    if (counted.length) await addCounts(counted);
  } catch (e) {
    console.error("count:", e instanceof Error ? e.message : "unknown");
  }
  return nothing;
}
