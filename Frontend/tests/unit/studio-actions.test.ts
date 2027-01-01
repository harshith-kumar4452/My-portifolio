import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { people, settings, start } from "../../supabase/local/server.mjs";
import { today } from "@/studio/visits";

/**
 * The Studio's own server code against a real Postgres with the real migration, as three people: someone who is not
 * signed in, someone with an account that owns nothing, and the owner. Only the browser's cookies are played here.
 */
const browser = vi.hoisted(() => ({ jar: new Map<string, string>(), draft: false, from: "203.0.113.1", refreshed: [] as string[] }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [...browser.jar].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string, o?: { maxAge?: number }) => { if (o?.maxAge === 0 || !value) browser.jar.delete(name); else browser.jar.set(name, value); },
  }),
  draftMode: async () => ({ isEnabled: browser.draft, enable: () => { browser.draft = true; }, disable: () => { browser.draft = false; } }),
  headers: async () => new Headers({ "x-forwarded-for": browser.from }),
}));
vi.mock("next/cache", () => ({ unstable_cache: (read: unknown) => read, updateTag: (tag: string) => browser.refreshed.push(tag), revalidatePath: (path: string) => browser.refreshed.push(path) }));

vi.mock("@/lib/studio/github", () => ({ listPublicRepositories: async () => ({ repositories: [], limited: false }) }));

const PORT = 4571;
let base: Awaited<ReturnType<typeof start>>, actions: typeof import("@/lib/studio/actions"), content: typeof import("@/lib/content"), own: typeof import("@/lib/studio/owner");
beforeAll(async () => {
  Object.assign(process.env, settings(PORT));
  base = await start({ port: PORT });
  [actions, content, own] = await Promise.all([import("@/lib/studio/actions"), import("@/lib/content"), import("@/lib/studio/owner")]);
}, 30_000);
afterAll(() => base.stop());
beforeEach(async () => {
  browser.jar.clear(); browser.draft = false; browser.refreshed.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => {});
  await base.db.query("truncate studio.limits"); // signing in this often would be stopped otherwise
});

const form = (email: string, password: string) => { const f = new FormData(); f.set("email", email); f.set("password", password); return f; };
/** Signs in through the front door. Success is a redirect, which arrives as an error. */
const enter = (who: "owner" | "stranger") => actions.signIn(null, form(people[who].email, people[who].password)).then((said) => said, (e: { digest?: string }) => e.digest ?? String(e));
const rows = async (table: string) => Number((await base.db.query<{ n: number }>(`select count(*)::int as n from studio.${table}`)).rows[0].n);
const yes = <T extends { ok: boolean }>(r: T) => { expect(r).toMatchObject({ ok: true }); return r as Extract<T, { ok: true }>; };
const webp = (() => { const b = new Uint8Array(40); b.set([..."RIFF"].map((c) => c.charCodeAt(0))); b.set([..."WEBPVP8X"].map((c) => c.charCodeAt(0)), 8); b.set([0x3f, 1, 0, 0xc7, 0, 0], 24); return b; })();
const pdf = (words = "x") => new TextEncoder().encode(`%PDF-1.7 ${words}`);

/** Sends a file the way the browser does: ask for an address, put the bytes there, have them checked. */
async function upload(kind: "picture" | "document" | "sound", bytes: Uint8Array<ArrayBuffer>, name: string) {
  const type = { picture: "image/webp", document: "application/pdf", sound: "audio/mpeg" }[kind];
  const to = yes(await actions.startUpload({ kind, type, name, bytes: bytes.length }));
  const sent = await fetch(to.url, { method: "PUT", headers: { "content-type": type }, body: bytes });
  expect(sent.status).toBe(200);
  return { path: to.path, done: await actions.finishUpload(to.path, name) };
}

/** Everything the Studio can do, as an address that anyone could call. */
const doors = () => ({
  githubRepositories: () => actions.githubRepositories(),
  preview: () => actions.preview(true), save: () => actions.save(content.bundled, null), reload: () => actions.reload(), discard: () => actions.discard(),
  publish: () => actions.publish(new Date().toISOString(), ""), past: () => actions.past(), version: () => actions.version(1), restore: () => actions.restore(1),
  startUpload: () => actions.startUpload({ kind: "picture", type: "image/webp", name: "x", bytes: 10 }), finishUpload: () => actions.finishUpload("x-000000000000.webp", "x"),
  renameFile: () => actions.renameFile("x-000000000000.webp", "y"), removeFile: () => actions.removeFile("x-000000000000.webp"),
  letters: () => actions.letters(null), markLetter: () => actions.markLetter(1, "read"), seeLetters: () => actions.seeLetters(1), removeLetter: () => actions.removeLetter(1),
  tryModel: () => actions.tryModel(content.bundled, "Hello?"), numbers: () => actions.numbers([{ a: "2026-01-01", b: "2026-01-02" }]),
});

describe("who may come in", () => {
  it("allows the owner to refresh public GitHub metadata without creating a draft, with a rate limit", async () => {
    await enter("owner");
    const before = await rows("draft");
    for (let i = 0; i < 3; i++) expect(await actions.githubRepositories()).toEqual({ ok: true, repositories: [], limited: false });
    expect(await actions.githubRepositories()).toMatchObject({ ok: false });
    expect(await rows("draft")).toBe(before);
  });
  it("has every action behind the same door", async () => {
    const open = ["signIn", "signOut"];
    expect(Object.keys(actions).filter((k) => !open.includes(k)).sort()).toEqual(Object.keys(doors()).sort());
  });

  it("refuses everything to someone who is not signed in", async () => {
    for (const [name, knock] of Object.entries(doors())) expect(await knock(), name).toMatchObject({ ok: false, why: "signed out" });
    expect(browser.draft).toBe(false);
    expect([await rows("draft"), await rows("versions"), await rows("files")]).toEqual([0, 0, 0]);
  });

  it("refuses everything to an account that owns nothing, even with a valid session", async () => {
    const { error } = await (await own.signedIn()).auth.signInWithPassword(people.stranger);
    expect(error).toBeNull();
    expect(browser.jar.size).toBeGreaterThan(0);
    for (const [name, knock] of Object.entries(doors())) expect(await knock(), name).toMatchObject({ ok: false, why: "signed out" });
    browser.draft = true; // even if they could set the preview cookie
    expect(await content.getContent()).toEqual(content.bundled);
    expect([await rows("draft"), await rows("versions"), await rows("files")]).toEqual([0, 0, 0]);
  });

  it("does not take a session that was altered", async () => {
    await enter("owner");
    for (const [name, value] of browser.jar) {
      const raw = JSON.parse(Buffer.from(value.replace("base64-", ""), "base64url").toString()), [head, body, sign] = raw.access_token.split(".");
      const claims = { ...JSON.parse(Buffer.from(body, "base64url").toString()), email: "other@studio.test" };
      raw.access_token = [head, Buffer.from(JSON.stringify(claims)).toString("base64url"), sign].join(".");
      browser.jar.set(name, `base64-${Buffer.from(JSON.stringify(raw)).toString("base64url")}`);
    }
    expect(await own.owner()).toBeNull();
  });

  it("signs the owner in, and nobody else", async () => {
    expect(await enter("stranger")).toBe("This account does not own the Studio.");
    expect(browser.jar.size).toBe(0);
    expect(await actions.signIn(null, form(people.owner.email, "wrong"))).toBe("That email address and password do not go together.");
    expect(await actions.signIn(null, form("not an address", "x"))).toBe("Enter your email address and your password.");
    expect(await enter("owner")).toMatch(/^NEXT_REDIRECT.*\/admin;/);
    expect((await own.owner())?.email).toBe(people.owner.email);
    await actions.signOut().catch(() => {});
    expect(browser.jar.size).toBe(0);
    expect(await own.owner()).toBeNull();
  });

  it("stops someone who keeps guessing, and only them", async () => {
    browser.from = "203.0.113.66";
    const said = [];
    for (let i = 0; i < 9; i++) said.push(await actions.signIn(null, form(people.owner.email, `guess ${i}`)));
    expect(said.slice(0, 8).every((s) => s?.startsWith("That email"))).toBe(true);
    expect(said[8]).toMatch(/^Too many attempts/);
    expect(await enter("owner")).toMatch(/^Too many attempts/); // also with the right password
    browser.from = "203.0.113.1";
    expect(await enter("owner")).toMatch(/^NEXT_REDIRECT/);
  });
});

describe("draft, publish, restore", () => {
  const headline = async () => (await content.getLive()).profile.headline;
  const draftWith = (text: string) => ({ ...content.bundled, profile: { ...content.bundled.profile, headline: text } });
  beforeEach(async () => { await base.db.query("truncate studio.draft, studio.versions restart identity"); await enter("owner"); });

  it("keeps a draft to the owner until it is published", async () => {
    const { saved_at } = yes(await actions.save(draftWith("Draft words"), null));
    expect(await headline()).toBe(content.bundled.profile.headline);
    expect((await content.getContent()).profile.headline).toBe(content.bundled.profile.headline);
    browser.draft = true;
    expect((await content.getContent()).profile.headline).toBe("Draft words"); // the owner, previewing
    const mine = new Map(browser.jar); browser.jar.clear();
    expect((await content.getContent()).profile.headline).toBe(content.bundled.profile.headline); // someone else with the same address
    mine.forEach((v, k) => browser.jar.set(k, v));

    const { version } = yes(await actions.publish(saved_at, "First"));
    expect(await headline()).toBe("Draft words");
    expect(browser.refreshed).toEqual([content.CONTENT, "/"]);
    const { versions } = yes(await actions.past());
    expect(versions.map((v) => v.note)).toEqual(["First", "As it was before the Studio"]);
    expect(versions[0].id).toBe(version);
    expect(yes(await actions.reload()).draft).toBeNull();
  });

  it("does not overwrite a draft that was saved from somewhere else", async () => {
    const first = yes(await actions.save(draftWith("One"), null));
    const second = yes(await actions.save(draftWith("Two"), first.saved_at));
    expect(await actions.save(draftWith("Three"), first.saved_at)).toMatchObject({ ok: false, why: "saved elsewhere" });
    expect(await actions.publish(first.saved_at, "")).toMatchObject({ ok: false, why: "saved elsewhere" });
    yes(await actions.publish(second.saved_at, ""));
    expect(await headline()).toBe("Two");
  });

  it("lets an unfinished draft be saved, but not shown or published", async () => {
    const { saved_at } = yes(await actions.save(draftWith(""), null));
    expect(await actions.publish(saved_at, "")).toMatchObject({ ok: false, error: expect.stringMatching(/^The draft is not ready/) });
    browser.draft = true;
    expect((await content.getContent()).profile.headline).toBe(content.bundled.profile.headline);
    expect(await headline()).toBe(content.bundled.profile.headline);
  });

  it("publishes an earlier version again and leaves the draft alone", async () => {
    yes(await actions.publish(yes(await actions.save(draftWith("One"), null)).saved_at, "One"));
    yes(await actions.publish(yes(await actions.save(draftWith("Two"), null)).saved_at, "Two"));
    yes(await actions.save(draftWith("Three, not ready"), null));
    const one = yes(await actions.past()).versions.find((v) => v.note === "One")!;
    yes(await actions.restore(one.id));
    expect(await headline()).toBe("One");
    expect(yes(await actions.reload()).draft?.content).toMatchObject({ profile: { headline: "Three, not ready" } });
    expect(yes(await actions.past()).versions[0].note).toBe(`Restored version ${one.id}`);
    expect(await actions.restore(9999)).toMatchObject({ ok: false });
    yes(await actions.discard());
    expect(yes(await actions.reload()).draft).toBeNull();
  });

  it("refuses more than it should ever have to hold", async () => {
    expect(await actions.save({ profile: "x".repeat(1_000_000) }, null)).toMatchObject({ ok: false });
    expect(await actions.save("text", null)).toMatchObject({ ok: false });
  });
});

describe("files", () => {
  beforeEach(async () => { await base.db.query("truncate studio.draft, studio.versions, studio.files restart identity"); await base.db.query("delete from storage.objects"); base.files.clear(); await enter("owner"); });
  const open = (bucket: string, path: string) => fetch(`${base.origin}/storage/v1/object/public/${bucket}/${path}`).then((r) => r.status);

  it("takes a picture in, privately, and reads its size from the picture", async () => {
    const { path, done } = await upload("picture", webp, "Résumé screen (final).webp");
    const { file, url } = yes(done);
    expect(path).toMatch(/^r-sum-screen-final-[0-9a-f]{12}\.webp$/);
    expect(file).toMatchObject({ kind: "picture", name: "Résumé screen (final).webp", width: 320, height: 200, bytes: 40 });
    expect(await open("studio", path)).toBe(400);
    expect((await fetch(url)).status).toBe(200);
    expect((await fetch(url.replace(/token=.*/, "token=guess"))).status).toBe(400);
  });

  it("throws away what is not what it says", async () => {
    const { path, done } = await upload("document", new TextEncoder().encode("<script>alert(1)</script>"), "cv.pdf");
    expect(done).toMatchObject({ ok: false, error: expect.stringContaining("not a PDF") });
    expect(base.files.has(`studio/${path}`)).toBe(false);
    expect(await rows("files")).toBe(0);
  });

  it("refuses kinds and sizes before anything is sent", async () => {
    const ask = (o: object) => actions.startUpload({ kind: "picture", type: "image/webp", name: "x", bytes: 10, ...o } as never);
    expect(await ask({ type: "image/svg+xml" })).toMatchObject({ ok: false });
    expect(await ask({ type: "text/html" })).toMatchObject({ ok: false });
    expect(await ask({ bytes: 5 * 1024 * 1024 })).toMatchObject({ ok: false, error: expect.stringContaining("at most 4 MB") });
    expect(await ask({ kind: "program" })).toMatchObject({ ok: false });
    expect(await actions.finishUpload("../../etc/passwd", "x")).toMatchObject({ ok: false });
    expect(await actions.finishUpload("not-there-000000000000.webp", "x")).toMatchObject({ ok: false });
  });

  it("makes a file public when it is published, and private again when nothing uses it", async () => {
    const { path } = await upload("document", pdf("one"), "One.pdf"), other = (await upload("document", pdf("two"), "Two.pdf")).path;
    const withResume = (p: string) => ({ ...content.bundled, profile: { ...content.bundled.profile, resume: `/files/${p}` } });
    const { saved_at } = yes(await actions.save(withResume(path), null));
    expect(await open("site", path)).toBe(400);
    expect(await actions.removeFile(path)).toMatchObject({ ok: false, error: expect.stringContaining("draft uses") });

    yes(await actions.publish(saved_at, ""));
    expect(await open("site", path)).toBe(200);
    expect((await content.getLive()).profile.resume).toBe(`${base.origin}/storage/v1/object/public/site/${path}`);
    expect(await actions.removeFile(path)).toMatchObject({ ok: false, error: expect.stringContaining("published site uses") });

    yes(await actions.publish(yes(await actions.save(withResume(other), null)).saved_at, ""));
    expect([await open("site", path), await open("site", other)]).toEqual([400, 200]);
    yes(await actions.removeFile(path));
    expect(base.files.has(`studio/${path}`)).toBe(false);

    // The version that used it can no longer go out, and says why.
    const first = yes(await actions.past()).versions.at(-2)!;
    expect(await actions.restore(first.id)).toMatchObject({ ok: false, error: expect.stringContaining("no longer in the library") });
    expect(await open("site", other)).toBe(200);
  });

  it("takes the owner's own recordings, and plays them to visitors once they are published", async () => {
    const mp3 = new Uint8Array(400); mp3.set([0x49, 0x44, 0x33, 4]);
    const { path, done } = await upload("sound", mp3, "home.mp3"), { file } = yes(done);
    expect(path).toMatch(/^home-[0-9a-f]{12}\.mp3$/);
    expect(file).toMatchObject({ kind: "sound", name: "home.mp3", bytes: 400 });
    const own = { ...content.bundled, voice: { ...content.bundled.voice, own: [{ key: "0a1b2c3d", src: `/files/${path}` }] } };
    expect(await open("site", path)).toBe(400);
    yes(await actions.publish(yes(await actions.save(own, null)).saved_at, ""));
    expect(await open("site", path)).toBe(200);
    expect((await content.getLive()).voice.own[0].src).toBe(`${base.origin}/storage/v1/object/public/site/${path}`);
    expect((await upload("sound", new TextEncoder().encode("MZ a program"), "home.mp3")).done).toMatchObject({ ok: false, error: expect.stringContaining("not a recording") });
  });

  it("renames a file without changing its address", async () => {
    const { path } = await upload("document", pdf(), "a.pdf");
    yes(await actions.renameFile(path, "  Résumé, December "));
    expect((await base.db.query("select path, name from studio.files")).rows).toEqual([{ path, name: "Résumé, December" }]);
    expect(await actions.renameFile(path, " ")).toMatchObject({ ok: false });
  });
});

describe("what visitors wrote", () => {
  it("reaches the owner, who can mark it, answer it and throw it away", async () => {
    await base.db.query("truncate studio.inbox restart identity");
    await enter("owner");
    const server = { role: "service_role" } as const;
    await base.call(server, "site_keep", { kind: "question", body: "Is Maarg live?" });
    await base.call(server, "site_keep", { kind: "message", body: "I would like to talk about a job.", name: "Ada", email: "ada@example.com" });
    const { letters } = yes(await actions.letters(null));
    expect(letters).toMatchObject([
      { id: 2, kind: "message", body: "I would like to talk about a job.", name: "Ada", email: "ada@example.com", state: "new" },
      { id: 1, kind: "question", body: "Is Maarg live?", name: "", email: "", state: "new" },
    ]);
    expect(yes(await actions.letters(2)).letters.map((l) => l.id)).toEqual([1]);
    const states = async () => (await base.db.query<{ state: string }>("select state from studio.inbox order by id")).rows.map((r) => r.state);
    yes(await actions.markLetter(2, "answered"));
    // One that arrives while the owner is reading is still new afterwards.
    await base.call(server, "site_keep", { kind: "question", body: "And Wanderly?" });
    yes(await actions.seeLetters(2));
    expect(await states()).toEqual(["read", "answered", "new"]);
    yes(await actions.removeLetter(1));
    expect(await states()).toEqual(["answered", "new"]);
    for (const wrong of [actions.markLetter(2, "burned" as never), actions.markLetter("2; drop table" as never, "read"), actions.letters("x" as never), actions.seeLetters(1.5), actions.removeLetter(null as never)]) expect(await wrong).toMatchObject({ ok: false });
  });
});

describe("visits and the guide", () => {
  it("gives the owner the totals", async () => {
    await base.db.query("truncate studio.counts");
    await enter("owner");
    await base.call({ role: "service_role" }, "site_count", { list: [{ event: "visit", subject: "", times: 1 }, { event: "visitor", subject: "new", times: 1 }, { event: "source", subject: "linkedin", times: 1 }] });
    const now = today(), { numbers } = yes(await actions.numbers([{ a: now, b: now }]));
    expect(numbers).toEqual({ all: { visit: 1, visitor: 1, new: 1, source: 1 }, before: { visitor: 0, new: 0 }, columns: [{ visit: 1, visitor: 1, new: 1, source: 1 }], subjects: [["source", "linkedin", 1]], ever: 1, since: now });
    for (const wrong of ["yesterday", [], [{ a: "yesterday", b: now }], [{ a: now, b: "2020-01-01" }], Array(81).fill({ a: now, b: now })]) expect(await actions.numbers(wrong as never)).toMatchObject({ ok: false });
  });

  it("says so when there is no key for the language model", async () => {
    await enter("owner");
    vi.stubEnv("OPENAI_API_KEY", "");
    expect(await actions.tryModel(content.bundled, "Hello?")).toMatchObject({ ok: false, error: expect.stringContaining("language model is off") });
    vi.unstubAllEnvs();
  });
});
