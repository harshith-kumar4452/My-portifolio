import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { settings, start } from "../../supabase/local/server.mjs";

/** The public site with the Studio's database behind it: what it shows, what it counts, and what it does without. */
const PORT = 4572, CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
const server = { role: "service_role" } as const;
let base: Awaited<ReturnType<typeof start>>, content: typeof import("@/lib/content"), limits: typeof import("@/lib/limits");
beforeAll(async () => {
  Object.assign(process.env, settings(PORT), { OPENAI_API_KEY: "sk-test-not-a-real-key" });
  base = await start({ port: PORT });
  [content, limits] = await Promise.all([import("@/lib/content"), import("@/lib/limits")]);
}, 30_000);
afterAll(() => base.stop());
beforeEach(async () => { vi.spyOn(console, "error").mockImplementation(() => {}); vi.unstubAllEnvs(); await base.db.query("truncate studio.versions, studio.counts, studio.limits"); });

/** Puts something on the site the way the database holds it. */
const publish = (change: object) => base.db.query("insert into studio.versions (content) values ($1)", [JSON.stringify({ ...content.bundled, ...change })]);
let turn = 0;
const from = (path: string, body: unknown, headers: Record<string, string> = {}) => new Request(`https://site.test${path}`, {
  method: "POST", body: JSON.stringify(body),
  headers: { origin: "https://site.test", host: "site.test", "user-agent": CHROME, "x-forwarded-for": `10.1.${Math.floor(++turn / 250)}.${turn % 250}`, ...headers },
});

describe("what is published", () => {
  it("is the content in the code until something is published, and then that", async () => {
    expect(await content.getLive()).toEqual(content.bundled);
    await publish({ profile: { ...content.bundled.profile, headline: "From the database", resume: "/files/cv-0123456789ab.pdf" } });
    const live = await content.getLive();
    expect(live.profile.headline).toBe("From the database");
    expect(live.profile.resume).toBe(`${base.origin}/storage/v1/object/public/site/cv-0123456789ab.pdf`);
    const { GET } = await import("@/app/api/guide/route");
    expect((await (await GET()).json()).content.profile.headline).toBe("From the database"); // the guide reads the same
  });

  it("fills in what the site has gained since it was published", async () => {
    const older = structuredClone(content.bundled) as Record<string, unknown> & typeof content.bundled;
    older.profile.headline = "Older";
    delete (older as Partial<typeof older>).site;
    delete (older.avatar as Partial<typeof older.avatar>).greeting;
    await base.db.query("insert into studio.versions (content) values ($1)", [JSON.stringify(older)]);
    expect(await content.getLive()).toEqual({ ...content.bundled, profile: { ...content.bundled.profile, headline: "Older" } });
  });

  it("stops rather than show something broken", async () => {
    await publish({ projects: [{ id: "half" }] });
    await expect(content.getLive()).rejects.toThrow();
  });

  it("does not tell the guide about archived projects and hidden sections", async () => {
    await publish({ projects: content.bundled.projects.map((p) => (p.id === "maarg" ? { ...p, archived: true } : p)), guide: { ...content.bundled.guide, quickTour: content.bundled.guide.quickTour.filter((t) => t.project !== "maarg"), fullTour: content.bundled.guide.fullTour.filter((t) => t.project !== "maarg") } });
    const { GET } = await import("@/app/api/guide/route"), told = JSON.stringify((await (await GET()).json()).content.projects);
    expect(told).not.toContain('"id":"maarg"');
    expect(told).toContain('"id":"wanderly"');
  });

  it("closes the paid services when the guide is switched off", async () => {
    const openai = vi.fn(); // nothing may reach it
    await publish({ site: { ...content.bundled.site, guide: false } });
    const real = globalThis.fetch;
    vi.stubGlobal("fetch", (url: string, init: RequestInit) => (String(url).includes("openai") ? openai() : real(url, init)));
    const [text, voice] = await Promise.all([import("@/app/api/guide/route"), import("@/app/api/guide/voice/route")]);
    expect((await text.POST(from("/api/guide", { question: "Hello" }))).status).toBe(503);
    expect((await voice.POST(from("/api/guide/voice", "v=0"))).status).toBe(503);
    expect(openai).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe("counting", () => {
  const count = async (body: unknown, headers?: Record<string, string>) => { const { POST } = await import("@/app/api/count/route"), r = await POST(from("/api/count", body, headers)); expect(r.status).toBe(204); return kept(); };
  const kept = async () => (await base.db.query<{ line: string }>("select event || ' ' || subject || ' ' || times as line from studio.counts order by 1")).rows.map((r) => r.line);

  it("adds one to the day’s number, and keeps nothing else", async () => {
    await count({ event: "visit", subject: "" });
    await count({ event: "visit", subject: "" });
    await count({ event: "project", subject: "maarg" });
    await count({ event: "resume", subject: "downloaded" });
    expect(await count({ event: "asked", subject: "section/contact" })).toEqual(["asked section/contact 1", "project maarg 1", "resume downloaded 1", "visit  2"]);
    const columns = (await base.db.query<{ name: string }>("select column_name as name from information_schema.columns where table_schema = 'studio' and table_name = 'counts' order by 1")).rows.map((r) => r.name);
    expect(columns).toEqual(["day", "event", "subject", "times"]);
  });

  it("takes only what exists on the site", async () => {
    for (const body of [{ event: "project", subject: "nothing" }, { event: "visit", subject: "x" }, { event: "asked", subject: "project/nothing" }, { event: "asked", subject: "constructor/x" }, { event: "hello", subject: "" }, { event: "visit" }, { event: "visit", subject: "", more: 1 }, "x".repeat(300)]) {
      expect(await count(body), JSON.stringify(body)).toEqual([]);
    }
  });

  it("leaves out robots, other sites, the owner and trial copies of the site", async () => {
    const visit = { event: "visit", subject: "" };
    for (const agent of ["Googlebot/2.1", "HeadlessChrome/140", "Mozilla/5.0 Chrome-Lighthouse"]) expect(await count(visit, { "user-agent": agent })).toEqual([]);
    expect(await count(visit, { origin: "https://elsewhere.test" })).toEqual([]);
    expect(await count(visit, { cookie: "sb-abc-auth-token.0=x" })).toEqual([]);
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(await count(visit)).toEqual([]);
    vi.unstubAllEnvs();
    await publish({ site: { ...content.bundled.site, counting: false } });
    expect(await count(visit)).toEqual([]);
  });

  it("cannot be filled up by one visitor", async () => {
    for (let i = 0; i < 125; i++) await count({ event: "visit", subject: "" }, { "x-forwarded-for": "10.9.9.9" });
    expect(await kept()).toEqual(["visit  120"]);
  });
});

describe("limits", () => {
  const limit = (key: string, most = 3) => ({ key, most, minutes: 10 });
  it("hold for the whole site, not for one server", async () => {
    expect(await limits.spend([limit("a")])).toBe(true);
    // Another server of the same site has used the rest.
    await base.call(server, "site_spend", { limits: [limit("a")] });
    await base.call(server, "site_spend", { limits: [limit("a")] });
    expect(await limits.spend([limit("a")])).toBe(false);
    expect(await limits.spend([limit("b"), limit("a")])).toBe(false);
    expect((await base.db.query("select 1 from studio.limits where key = 'b'")).rows).toHaveLength(0); // refused, so not counted
  });

  it("still hold when the database does not answer", async () => {
    vi.stubEnv("SUPABASE_URL", "http://127.0.0.1:9");
    expect([await limits.spend([limit("c", 1)]), await limits.spend([limit("c", 1)])]).toEqual([true, false]);
  });
});
