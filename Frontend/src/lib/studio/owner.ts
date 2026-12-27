import "server-only";
import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import { bundled } from "@/lib/content/bundled";
import { complete } from "@/lib/content/complete";
import { fileAddress, filesIn, withFiles } from "@/lib/content/files";
import { Content } from "@/lib/content/schema";
import { address, connected, publicKey } from "./database";

const DAY = 86_400;
/** The database as whoever is signed in. What they get is decided there, not here. */
export const client = (store: CookieMethodsServer) => createServerClient(address(), publicKey(), {
  cookies: store,
  // Out of reach of scripts, because nothing in the browser needs it. Two weeks after the last visit, sign in again.
  cookieOptions: { httpOnly: true, sameSite: "lax", secure: address().startsWith("https:"), maxAge: 14 * DAY },
});

export async function signedIn() {
  const jar = await cookies();
  return client({
    getAll: () => jar.getAll(),
    // Pages cannot set cookies. proxy.ts has already renewed the session for them.
    setAll: (list) => { try { list.forEach(({ name, value, options }) => jar.set(name, value, options)); } catch {} },
  });
}

/** The owner's own way into the database, or null for everyone else. Everything in the Studio starts with this. */
export const owner = cache(async () => {
  if (!connected()) return null;
  const db = await signedIn();
  const { data } = await db.auth.getClaims();
  if (!data?.claims.sub) return null;
  const { data: owns } = await db.rpc("studio_owner");
  return owns === true ? { db, email: String(data.claims.email ?? "") } : null;
});
export type Owner = NonNullable<Awaited<ReturnType<typeof owner>>>;

type Saved = { content: unknown; saved_at: string };
type Live = { content: unknown; id: number; published_at: string };
export async function openStudio({ db }: Owner) {
  const { data, error } = await db.rpc("studio_open");
  if (error) throw new Error(`The Studio's database did not answer: ${error.message}`);
  return data as { draft: Saved | null; live: Live | null; waiting: number };
}

/** Private files, made reachable for a while for the person holding the address. */
export async function lend({ db }: Owner, names: string[], seconds = 12 * 3600) {
  if (!names.length) return {};
  const { data } = await db.storage.from("studio").createSignedUrls(names, seconds);
  return Object.fromEntries((data ?? []).flatMap((f) => (f.path && f.signedUrl ? [[f.path, f.signedUrl]] : []))) as Record<string, string>;
}

/** The draft as the site would show it. Null for anyone but the owner, and while it is not ready to be shown. */
export const draftForPreview = cache(async (): Promise<Content | null> => {
  const me = await owner();
  if (!me) return null;
  const { draft } = await openStudio(me);
  const c = draft && Content.safeParse(complete(draft.content, bundled));
  if (!c?.success) return null;
  const lent = await lend(me, filesIn(c.data));
  return withFiles(c.data, (name) => lent[name] ?? fileAddress(name));
});
