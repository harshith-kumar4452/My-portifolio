import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { connected, spendStored } from "@/lib/studio/database";

/**
 * Keeps one visitor, or all of them together, from using something too much.
 * With the Studio's database the counts are kept there and hold for the whole site. Without it, or if it does not
 * answer, each server counts in its own memory, and a busy site runs on several: the real ceiling can then be a few
 * times higher. For anything that costs money the hard stop is the monthly budget set with the provider.
 */
export type Limit = { key: string; most: number; minutes: number };

const counts = new Map<string, { used: number; until: number }>();

/** Counts one use against every limit, in this server's memory. If any of them is used up, nothing is counted and the answer is no. */
export function spendHere(limits: Limit[], now = Date.now()) {
  if (counts.size > 5000) for (const [key, c] of counts) if (c.until <= now) counts.delete(key);
  const open = limits.map(({ key, most, minutes }) => {
    const c = counts.get(key);
    return { key, most, count: c && c.until > now ? c : { used: 0, until: now + minutes * 60_000 } };
  });
  if (open.some(({ count, most }) => count.used >= most)) return false;
  for (const { key, count } of open) counts.set(key, { ...count, used: count.used + 1 });
  return true;
}

/** The same, for the whole site at once where that is possible. */
export async function spend(limits: Limit[]) {
  if (connected()) {
    try { return await spendStored(limits); } catch (e) { console.error("limits: counting in memory,", e instanceof Error ? e.message : "unknown"); }
  }
  return spendHere(limits);
}

const salt = randomBytes(24).toString("hex");
type Sender = { headers: { get(name: string): string | null } };
/** Tells visitors apart without keeping an address: a one-way code that only this server could make. */
export const visitor = ({ headers }: Sender) =>
  createHmac("sha256", process.env.OPENAI_API_KEY || process.env.SUPABASE_SECRET_KEY || salt)
    .update(headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown").digest("hex").slice(0, 40);

/** Whether a page of this site sent the request, and not another site using a visitor's browser. */
export function fromHere({ headers }: Sender) {
  const origin = headers.get("origin"), host = headers.get("x-forwarded-host") ?? headers.get("host");
  return !!origin && !!host && URL.canParse(origin) && new URL(origin).host === host;
}

/** A whole number from the settings, or the usual one. */
export const setting = (name: string, usual: number) => {
  const n = Number(process.env[name]);
  return process.env[name]?.trim() && Number.isInteger(n) && n >= 0 ? n : usual;
};
