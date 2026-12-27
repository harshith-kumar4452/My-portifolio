import "server-only";

/** Reads what a form has sent: as JSON from the page itself, or as an ordinary form from a browser without JavaScript. */
export async function read(request: Request, most = 24_000) {
  const plain = !request.headers.get("content-type")?.includes("json"), body = await request.text();
  let all: Record<string, unknown> | null = null;
  try { all = body.length > most ? null : plain ? Object.fromEntries(new URLSearchParams(body)) : JSON.parse(body); } catch { /* not a form */ }
  const good = !!all && typeof all === "object" && !Array.isArray(all);
  return { good, plain, text: (name: string) => { const v = good ? all![name] : ""; return typeof v === "string" ? v.replace(/\r\n/g, "\n").trim() : ""; } };
}

/** The answer in the same way: for the page to show, or as a small page of its own. Going back from there keeps what was written. */
export function reply(plain: boolean, status: number, text: string) {
  const ok = status < 400, headers = { "cache-control": "no-store" };
  if (!plain) return Response.json(ok ? { ok } : { ok, error: text }, { status, headers });
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${ok ? "Thank you" : "Not sent"}</title>
<style>body{margin:0;min-height:100svh;display:grid;place-content:center;gap:1rem;padding:2rem;background:#101112;color:#f4f2ed;font:1.15rem/1.5 system-ui,sans-serif}h1{margin:0;font-size:2.4rem;line-height:1.1}p{margin:0;max-width:40ch}a{color:#c5f467}</style>
<h1>${ok ? "Thank you." : "That was not sent."}</h1><p>${text}</p><p><a href="/">Back to the site</a></p>`, { status, headers: { ...headers, "content-type": "text/html; charset=utf-8" } });
}
