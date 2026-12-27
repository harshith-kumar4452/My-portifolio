import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { settings, start } from "../../supabase/local/server.mjs";

/** Questions for the jar and messages from the contact form: on their way into the inbox, and who may look into it. */
const PORT = 4574;
const server = { role: "service_role" } as const;
let base: Awaited<ReturnType<typeof start>>, owner: { role: "authenticated"; sub: string }, stranger: typeof owner;
let question: typeof import("@/app/api/question/route"), contact: typeof import("@/app/api/contact/route"), numbers: typeof import("@/app/api/numbers/route");
let log: ReturnType<typeof vi.spyOn>;

beforeAll(async () => {
  Object.assign(process.env, settings(PORT));
  base = await start({ port: PORT });
  owner = { role: "authenticated", sub: await base.person("inbox-owner@studio.test", true) };
  stranger = { role: "authenticated", sub: await base.person("inbox-stranger@studio.test") };
  [question, contact, numbers] = await Promise.all([import("@/app/api/question/route"), import("@/app/api/contact/route"), import("@/app/api/numbers/route")]);
}, 30_000);
afterAll(() => base.stop());
beforeEach(async () => { vi.unstubAllEnvs(); log = vi.spyOn(console, "error").mockImplementation(() => {}); log.mockClear(); await base.db.query("truncate studio.inbox, studio.counts, studio.limits"); });

let turn = 0;
const send = (path: string, body: BodyInit, headers: Record<string, string> = {}) => new Request(`https://site.test${path}`, {
  method: "POST", body, headers: { origin: "https://site.test", host: "site.test", "content-type": "application/json", "x-forwarded-for": `10.2.${Math.floor(++turn / 250)}.${turn % 250}`, ...headers },
});
const ask = (body: unknown, headers?: Record<string, string>) => question.POST(send("/api/question", JSON.stringify(body), headers));
const write = (body: unknown, headers?: Record<string, string>) => contact.POST(send("/api/contact", JSON.stringify(body), headers));
const kept = async () => (await base.db.query<Record<string, string>>("select kind, body, name, email, state from studio.inbox order by id")).rows;
const letter = { name: "Asha", email: "asha@example.com", message: "I liked the walk through your room." };

describe("a question", () => {
  it("lands in the inbox and in the number that anyone may see", async () => {
    const r = await ask({ question: "  How long did the planner take?\r\nAnd who tested it?  ", email: "", website: "" });
    expect([r.status, await r.json(), r.headers.get("cache-control")]).toEqual([200, { ok: true }, "no-store"]);
    await ask({ question: "Do you like tea?", email: "asha@example.com" });
    expect(await kept()).toEqual([
      { kind: "question", body: "How long did the planner take?\nAnd who tested it?", name: "", email: "", state: "new" },
      { kind: "question", body: "Do you like tea?", name: "", email: "asha@example.com", state: "new" },
    ]);
    expect(await (await numbers.GET()).json()).toEqual({ questions: 2 });
  });

  it("is refused with a reason when something is wrong with it, and then nothing is kept", async () => {
    const no = async (body: unknown, headers?: Record<string, string>) => { const r = await ask(body, headers); return [r.status, (await r.json()).error]; };
    expect(await no({ question: "a" })).toEqual([400, "A question has 3 to 500 characters."]);
    expect(await no({ question: "x".repeat(501) })).toEqual([400, "A question has 3 to 500 characters."]);
    expect(await no({ question: { $gt: "" } })).toEqual([400, "A question has 3 to 500 characters."]);
    expect(await no({ question: "Fine question", email: "not-an-address" })).toEqual([400, "This e-mail address is not complete."]);
    expect(await no([1, 2])).toEqual([400, "That is not a question."]);
    expect(await no({ question: "x".repeat(30_000) })).toEqual([400, "That is not a question."]);
    expect(await no({ question: "From another site" }, { origin: "https://elsewhere.test" })).toEqual([403, "Please write from the site itself."]);
    expect(await kept()).toEqual([]);
  });

  it("from a program that fills in the hidden field is thanked and thrown away", async () => {
    expect((await ask({ question: "Buy something", website: "http://spam.test" })).status).toBe(200);
    expect(await kept()).toEqual([]);
  });

  it("can be asked six times an hour, and by somebody else again", async () => {
    const same = { "x-forwarded-for": "10.9.9.9" }, all: number[] = [];
    for (let i = 0; i < 7; i++) all.push((await ask({ question: `Question ${i}` }, same)).status);
    expect(all).toEqual([200, 200, 200, 200, 200, 200, 429]);
    expect((await ask({ question: "Somebody else" })).status).toBe(200);
  });

  it("answers with a page of its own when the browser has no JavaScript", async () => {
    const form = (body: string) => question.POST(send("/api/question", body, { "content-type": "application/x-www-form-urlencoded" }));
    const r = await form("question=Does+this+work+without+scripts%3F&email=&website=");
    expect([r.status, r.headers.get("content-type")]).toEqual([200, "text/html; charset=utf-8"]);
    expect(await r.text()).toContain("Your question is in the jar.");
    const bad = await form("question=&email=%3Cscript%3E");
    expect(bad.status).toBe(400);
    const page = await bad.text();
    expect(page).toContain("A question has 3 to 500 characters."); expect(page).not.toContain("<script");
    expect((await kept()).map((x) => x.body)).toEqual(["Does this work without scripts?"]);
  });

  it("is never written into the log, not even when keeping it fails", async () => {
    vi.stubEnv("SUPABASE_URL", "http://127.0.0.1:9");
    const r = await ask({ question: "A private thing", email: "asha@example.com" });
    expect([r.status, (await r.json()).error]).toEqual([500, "The jar could not be opened just now."]);
    const told = JSON.stringify(log.mock.calls);
    expect(told).toContain("not kept"); expect(told).not.toMatch(/private|asha/);
  });
});

describe("a message", () => {
  it("lands in the same inbox, and is not counted as a question", async () => {
    expect(await (await write(letter)).json()).toEqual({ ok: true });
    expect(await kept()).toEqual([{ kind: "message", body: letter.message, name: "Asha", email: "asha@example.com", state: "new" }]);
    expect((await (await numbers.GET()).json()).questions).toBe(0);
  });
  it("needs a name, a whole address and a few words", async () => {
    const no = async (change: object) => { const r = await write({ ...letter, ...change }); return [r.status, (await r.json()).error]; };
    expect(await no({ name: "A" })).toEqual([400, "Please enter your name (2 to 100 characters)."]);
    expect(await no({ email: "asha@" })).toEqual([400, "Please enter a complete e-mail address."]);
    expect(await no({ message: "Hi" })).toEqual([400, "A message has 10 to 5000 characters."]);
    expect(await kept()).toEqual([]);
  });
});

describe("without a database", () => {
  it("both say that they are not connected, and there are no numbers", async () => {
    for (const name of ["SUPABASE_URL", "SUPABASE_SECRET_KEY", "SUPABASE_PUBLISHABLE_KEY", "MONGODB_URI"]) vi.stubEnv(name, "");
    expect((await ask({ question: "Anyone there?" })).status).toBe(503);
    expect((await write(letter)).status).toBe(503);
    expect((await numbers.GET()).status).toBe(204);
  });
});

describe("the inbox", () => {
  it("is for the owner alone", async () => {
    await base.call(server, "site_keep", { kind: "question", body: "Who are you?" });
    const refused = (work: Promise<unknown>) => work.then(() => "allowed", (e: { code: string }) => e.code);
    const look = (who: Parameters<typeof base.as>[0]) => base.as(who, (tx) => tx.query("select * from studio.inbox")).then((r) => r.rows.length, (e: { code: string }) => e.code);
    expect(await look(server)).toBe("42501"); // it can put something in, and not look
    expect(await look({ role: "anon" })).toBe("42501");
    expect(await look(stranger)).toBe(0);
    expect(await look(owner)).toBe(1);
    for (const who of [stranger, server, { role: "anon" } as const]) for (const [name, args] of [["studio_inbox", {}], ["studio_inbox_mark", { id: 1, state: "read" }], ["studio_inbox_seen", { upto: 1 }], ["studio_inbox_remove", { id: 1 }]] as const) expect(await refused(base.call(who, name, args))).toBe("42501");
    expect(await refused(base.call(stranger, "site_keep", { kind: "question", body: "Me too" }))).toBe("42501");
  });

  it("can be read, marked and emptied by them, and the number of questions stays", async () => {
    for (const body of ["First", "Second", "Third"]) await base.call(server, "site_keep", { kind: "question", body });
    const all = await base.call(owner, "studio_inbox");
    expect(all.map((x: { body: string }) => x.body)).toEqual(["Third", "Second", "First"]);
    expect((await base.call(owner, "studio_inbox", { before: all[1].id })).map((x: { body: string }) => x.body)).toEqual(["First"]);
    expect((await base.call(owner, "studio_open")).waiting).toBe(3);
    await base.call(owner, "studio_inbox_mark", { id: all[0].id, state: "answered" });
    await base.call(owner, "studio_inbox_remove", { id: all[1].id });
    expect((await base.call(owner, "studio_open")).waiting).toBe(1);
    expect((await base.call(owner, "studio_inbox")).map((x: { body: string; state: string }) => [x.body, x.state])).toEqual([["Third", "answered"], ["First", "new"]]);
    expect(await base.call(server, "site_numbers")).toEqual({ visitors: 0, questions: 3 });
  });
});
