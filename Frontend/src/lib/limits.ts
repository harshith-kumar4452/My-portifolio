import "server-only";
import { createHmac, randomBytes } from "node:crypto";

/**
 * Keeps one visitor, or all of them together, from using something too much.
 * Counted in this server's memory. A busy site runs on several servers, so the real ceiling can be a few times higher:
 * for anything that costs money the hard stop is the monthly budget set with the provider.
 */
export type Limit = { key: string; most: number; minutes: number };

const counts = new Map<string, { used: number; until: number }>();

/** Counts one use against every limit. If any of them is used up, nothing is counted and the answer is no. */
export function spend(limits: Limit[], now = Date.now()) {
  if (counts.size > 5000) for (const [key, c] of counts) if (c.until <= now) counts.delete(key);
  const open = limits.map(({ key, most, minutes }) => {
    const c = counts.get(key);
    return { key, most, count: c && c.until > now ? c : { used: 0, until: now + minutes * 60_000 } };
  });
  if (open.some(({ count, most }) => count.used >= most)) return false;
  for (const { key, count } of open) counts.set(key, { ...count, used: count.used + 1 });
  return true;
}

const salt = randomBytes(24).toString("hex");
/** Tells visitors apart without keeping an address: a one-way code that only this server could make. */
export const visitor = (request: Request) =>
  createHmac("sha256", process.env.OPENAI_API_KEY || salt)
    .update(request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown").digest("hex").slice(0, 40);

/** Whether a page of this site sent the request, and not another site using a visitor's browser. */
export function fromHere(request: Request) {
  const origin = request.headers.get("origin"), host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  return !!origin && !!host && URL.canParse(origin) && new URL(origin).host === host;
}

/** A whole number from the settings, or the usual one. */
export const setting = (name: string, usual: number) => {
  const n = Number(process.env[name]);
  return process.env[name]?.trim() && Number.isInteger(n) && n >= 0 ? n : usual;
};
