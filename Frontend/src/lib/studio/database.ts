import "server-only";

/**
 * The Studio's database, as the site's own server sees it: it may read what is published, count events, keep limits, put
 * what a visitor wrote into the owner's inbox, and nothing else (see supabase/migrations). Without the three settings there
 * is no Studio, and the site shows the content that came with its code.
 */
const NAMES = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY"] as const;
const setting = (name: (typeof NAMES)[number]) => process.env[name]?.trim() ?? "";

export const missing = () => NAMES.filter((name) => !setting(name));
export const connected = () => missing().length === 0;
export const address = () => setting("SUPABASE_URL").replace(/\/+$/, "");
/** Allowed to be seen. By itself it opens nothing. */
export const publicKey = () => setting("SUPABASE_PUBLISHABLE_KEY");

async function ask<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const r = await fetch(`${address()}/rest/v1/rpc/${name}`, {
    method: "POST", headers: { apikey: setting("SUPABASE_SECRET_KEY"), "content-type": "application/json" },
    body: JSON.stringify(args), cache: "no-store", signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error(`status ${r.status}`);
  const text = await r.text();
  return (text ? JSON.parse(text) : null) as T;
}

/** The newest published version, or null before the first time. */
export async function readPublished() {
  try {
    return await ask<unknown>("site_content");
  } catch (e) {
    throw new Error(`The Studio's database did not answer (${e instanceof Error ? e.message : e}). If it is new, run the SQL in supabase/migrations first. If it has been paused, wake it at supabase.com. To use the content in the code instead, remove SUPABASE_URL.`);
  }
}

export const keepStored = (letter: { kind: string; body: string; name: string; email: string }) => ask<null>("site_keep", letter);
/** How many visitors and questions there have been so far. */
export const readNumbers = () => ask<{ visitors: number; questions: number }>("site_numbers");
export const addCounts = (list: { event: string; subject: string; times: number }[]) => ask<null>("site_count", { list });
export const spendStored = (limits: { key: string; most: number; minutes: number }[]) => ask<boolean>("site_spend", { limits });

/** Where the public copy of an uploaded file is. */
export const publicFile = (name: string) => `${address()}/storage/v1/object/public/site/${name}`;
