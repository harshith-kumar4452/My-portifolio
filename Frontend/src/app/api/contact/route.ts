import { contactMessages } from "@/lib/mongodb";

export const runtime = "nodejs";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_BODY_BYTES = 12_000;

// Per-instance, per-IP limit: 5 messages per hour. Cheap first line of defence.
const hits = new Map<string, number[]>();
const WINDOW_MS = 60 * 60 * 1000;
const MAX_HITS = 5;
// Cross-instance guard (serverless instances don't share memory): cap total saved messages per hour.
const MAX_SAVED_PER_HOUR = 40;

function limited(ip: string) {
  const now = Date.now();
  // Drop stale entries so the map can't grow without bound on a long-lived instance.
  if (hits.size > 500) {
    for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k);
  }
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_HITS) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  return false;
}

const bad = (error: string, status = 400) => Response.json({ ok: false, error }, { status });

/** Only accept requests that come from this site's own pages (blocks cross-site form/fetch abuse). */
function sameOrigin(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = request.headers.get("origin");
  if (!origin) return true; // non-browser client; nothing cross-site about it
  try {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    return !!host && new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Collapse control characters (e.g. newlines in a name, which can be used for header/log injection). */
const clean = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");

export async function POST(request: Request) {
  if (!sameOrigin(request)) return bad("Forbidden.", 403);
  // A JSON content-type can't be sent cross-site without a CORS preflight, which this route never approves.
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return bad("Unsupported content type.", 415);

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) return bad("Request too large.", 413);

  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) return bad("Request too large.", 413);
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return bad("Invalid request.");
    body = parsed as Record<string, unknown>;
  } catch {
    return bad("Invalid request.");
  }

  // Honeypot: bots fill the hidden field. Pretend success so they don't retry.
  if (typeof body.website === "string" && body.website) return Response.json({ ok: true });

  const name = typeof body.name === "string" ? clean(body.name).trim() : "";
  const email = typeof body.email === "string" ? clean(body.email).trim() : "";
  const message = typeof body.message === "string" ? body.message.replace(/\u0000/g, "").trim() : "";

  if (name.length < 2 || name.length > 100) return bad("Please enter your name (2–100 characters).");
  if (!EMAIL_RE.test(email) || email.length > 200) return bad("Please enter a valid email address.");
  if (message.length < 10 || message.length > 5000) return bad("Your message should be 10–5000 characters.");

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (limited(ip)) return bad("Too many messages. Please try again later.", 429);

  try {
    const col = await contactMessages();
    const recentSaved = await col.countDocuments({ createdAt: { $gt: new Date(Date.now() - WINDOW_MS) } });
    if (recentSaved >= MAX_SAVED_PER_HOUR) return bad("Too many messages right now. Please email me directly instead.", 429);
    await col.insertOne({ name, email, message, createdAt: new Date(), userAgent: (request.headers.get("user-agent") ?? "").slice(0, 300) || null });
    return Response.json({ ok: true });
  } catch (err) {
    console.error("contact: failed to save message", err instanceof Error ? err.message : err);
    return bad("Couldn't save your message right now.", 500);
  }
}
