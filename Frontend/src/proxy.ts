import { NextResponse, type NextRequest } from "next/server";
import { connected } from "@/lib/studio/database";
import { client } from "@/lib/studio/owner";

/**
 * Renews the owner's session before a Studio page or a preview is made, and sends anyone who is not signed in to the
 * sign-in page. This is a convenience, not the lock: every page and action asks the database who is there (owner.ts).
 */
export async function proxy(request: NextRequest) {
  if (!connected()) return NextResponse.next();
  let response = NextResponse.next({ request });
  const { data } = await client({
    getAll: () => request.cookies.getAll(),
    setAll: (list, headers) => {
      list.forEach(({ name, value }) => request.cookies.set(name, value));
      response = NextResponse.next({ request });
      list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
    },
  }).auth.getClaims();

  // Only pages are sent on. An action says itself that the session has ended, so that nothing typed is lost.
  const { pathname } = request.nextUrl;
  if (!data && request.method !== "POST" && pathname.startsWith("/admin") && pathname !== "/admin/sign-in") {
    const to = NextResponse.redirect(new URL("/admin/sign-in", request.url));
    response.cookies.getAll().forEach((cookie) => to.cookies.set(cookie));
    return to;
  }
  return response;
}

export const config = {
  matcher: [
    "/admin/:path*",
    // Ordinary pages only while they are being previewed. Visitors never pass through here.
    { source: "/((?!_next/|api/|assets/|character/|work/|admin).*)", has: [{ type: "cookie", key: "__prerender_bypass" }] },
    { source: "/api/guide", has: [{ type: "cookie", key: "__prerender_bypass" }] },
  ],
};
