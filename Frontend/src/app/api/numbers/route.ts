import { connected, readNumbers } from "@/lib/studio/database";

/** The numbers that anyone may see. Without a database there are none, and the site shows none. */
export async function GET() {
  if (!connected()) return new Response(null, { status: 204 });
  try {
    return Response.json(await readNumbers(), { headers: { "cache-control": "public, max-age=60, s-maxage=120, stale-while-revalidate=3600" } });
  } catch (e) {
    console.error("numbers:", e instanceof Error ? e.message : "unknown");
    return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
  }
}
