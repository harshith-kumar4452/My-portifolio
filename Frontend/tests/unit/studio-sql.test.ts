import { beforeAll, describe, expect, it } from "vitest";
import { open } from "../../supabase/local/database.mjs";

/** The real migration, run on a real Postgres, tried by everyone who could try it. */
type Base = Awaited<ReturnType<typeof open>>;
type Who = Parameters<Base["call"]>[0];
let base: Base, owner: Who, stranger: Who;
const visitor: Who = { role: "anon" }, server: Who = { role: "service_role" };
const TABLES = ["owners", "versions", "draft", "files", "inbox", "counts", "limits"];

/** What the database says, or the code of its refusal. */
const answer = (work: Promise<unknown>) => work.catch((e: { code: string }) => e.code);
const rows = (who: Who, sql: string, values: unknown[] = []) => answer(base.as(who, (tx) => tx.query(sql, values)).then((r) => r.rows));
const functions = async () => (await base.db.query<{ name: string; args: string[] | null }>(
  "select proname as name, proargnames[1:pronargs] as args from pg_proc where pronamespace = 'public'::regnamespace and proname ~ '^(studio|site)_' order by 1")).rows;
const REFUSED = "42501";
/** Calls a function with nothing in any of its arguments, which is enough to find out whether it may be called. */
const knock = (who: Who, f: { name: string; args: string[] | null }) => answer(base.call(who, f.name, Object.fromEntries((f.args ?? []).map((a) => [a, null]))));

beforeAll(async () => {
  base = await open();
  owner = { role: "authenticated", sub: await base.person("owner@studio.test", true) };
  stranger = { role: "authenticated", sub: await base.person("stranger@studio.test") };
  await base.call(owner, "studio_save", { content: { secret: "draft" } });
  await base.call(server, "site_count", { event: "visit" });
  await base.call(owner, "studio_file_add", { path: "cv-0123456789ab.pdf", kind: "document", name: "CV", bytes: 10 });
}, 60_000);

describe("who may do what", () => {
  it("lets a visitor's browser do nothing at all", async () => {
    for (const f of await functions()) expect([f.name, await knock(visitor, f)]).toEqual([f.name, REFUSED]);
    for (const t of TABLES) expect([t, await rows(visitor, `select * from studio.${t}`)]).toEqual([t, REFUSED]);
    expect(await rows(visitor, "select * from storage.objects")).toEqual([]);
  });

  it("lets an account that is not an owner do no more than that", async () => {
    for (const f of await functions()) expect([f.name, await knock(stranger, f)]).toEqual([f.name, f.name === "studio_owner" ? false : REFUSED]);
    // Past the functions, straight at the tables: they look empty, and nothing can be put in.
    for (const t of TABLES) expect([[], REFUSED]).toContainEqual(await rows(stranger, `select * from studio.${t}`));
    expect(await rows(stranger, "insert into studio.versions (content) values ('{}')")).toBe(REFUSED);
    expect(await rows(stranger, "insert into studio.owners (id) values ($1)", [stranger.sub])).toBe(REFUSED);
    expect(await rows(stranger, "update studio.draft set content = '{}' returning *")).toEqual([]);
    expect(await rows(stranger, "delete from studio.draft returning *")).toEqual([]);
    expect(await rows(stranger, "insert into storage.objects (bucket_id, name) values ('site', 'x.webp')")).toBe(REFUSED);
  });

  it("keeps drafts and files from the site's own server, which only reads what is published", async () => {
    for (const f of (await functions()).filter((x) => x.name.startsWith("studio_"))) expect([f.name, await knock(server, f)]).toEqual([f.name, REFUSED]);
    for (const t of ["owners", "draft", "files", "inbox"]) expect([t, await rows(server, `select * from studio.${t}`)]).toEqual([t, REFUSED]);
    expect(await base.call(server, "site_content")).toBeNull();
  });

  it("gives each function to exactly one of them", async () => {
    const { rows: given } = await base.db.query<{ name: string; to: string[] }>(`
      select p.proname as name, array_agg(r order by r) as to from pg_proc p, unnest(array['anon', 'authenticated', 'service_role']) r
      where p.pronamespace = 'public'::regnamespace and p.proname ~ '^(studio|site)_' and has_function_privilege(r, p.oid, 'execute') group by 1`);
    expect(given.length).toBe((await functions()).length);
    for (const f of given) expect(f).toEqual({ name: f.name, to: [f.name.startsWith("site_") ? "service_role" : "authenticated"] });
  });

  it("keeps uploads private, and lets only an owner publish them", async () => {
    const { rows: buckets } = await base.db.query("select id, public from storage.buckets order by id");
    expect(buckets).toEqual([{ id: "site", public: true }, { id: "studio", public: false }]);
    expect(await rows(owner, "insert into storage.objects (bucket_id, name) values ('studio', 'a.webp'), ('site', 'a.webp') returning name")).toHaveLength(2);
    expect(await rows(stranger, "select * from storage.objects")).toEqual([]);
    expect(await rows(stranger, "delete from storage.objects returning *")).toEqual([]);
  });
});

describe("the draft", () => {
  it("is never written over by someone who has not seen it", async () => {
    const { draft } = await base.call(owner, "studio_open");
    expect(draft.content).toEqual({ secret: "draft" });
    expect(await base.call(owner, "studio_save", { content: { n: 1 } })).toBeNull(); // believes there is none
    expect(await base.call(owner, "studio_save", { content: { n: 1 }, seen: "2020-01-01T00:00:00Z" })).toBeNull();
    const later = await base.call(owner, "studio_save", { content: { n: 1 }, seen: draft.saved_at });
    expect(later > draft.saved_at).toBe(true);
    expect(await base.call(owner, "studio_save", { content: { n: 2 }, seen: draft.saved_at })).toBeNull();
    expect((await base.call(owner, "studio_open")).draft).toEqual({ content: { n: 1 }, saved_at: later });
  });

  it("is published only as it was checked, and is used up by that", async () => {
    const { draft } = await base.call(owner, "studio_open");
    expect(await base.call(owner, "studio_publish", { content: { n: 9 }, seen: "2020-01-01T00:00:00Z", before: { old: true } })).toBeNull();
    expect(await base.call(server, "site_content")).toBeNull();

    const first = await base.call(owner, "studio_publish", { content: { n: 1 }, note: "First", seen: draft.saved_at, before: { old: true } });
    expect(await base.call(server, "site_content")).toEqual({ n: 1 });
    expect((await base.call(owner, "studio_open"))).toMatchObject({ draft: null, live: { id: first, content: { n: 1 } } });
    expect((await base.call(owner, "studio_history")).map((v: { note: string }) => v.note)).toEqual(["First", "As it was before the Studio"]);
  });

  it("stays when an earlier version is restored, and nothing already published can be changed", async () => {
    const saved = await base.call(owner, "studio_save", { content: { n: 5 } });
    const [, oldest] = await base.call(owner, "studio_history");
    const content = await base.call(owner, "studio_version", { version: oldest.id });
    expect(content).toEqual({ old: true });
    await base.call(owner, "studio_publish", { content, note: "Restored", before: { never: true } });
    expect(await base.call(server, "site_content")).toEqual({ old: true });
    expect((await base.call(owner, "studio_open")).draft.saved_at).toBe(saved);
    expect((await base.call(owner, "studio_history"))).toHaveLength(3);
    expect(await rows(owner, "update studio.versions set content = '{}'")).toBe(REFUSED);
    expect(await rows(owner, "delete from studio.versions")).toBe(REFUSED);
    await base.call(owner, "studio_discard");
    expect((await base.call(owner, "studio_open")).draft).toBeNull();
  });
});

describe("counts and limits", () => {
  it("add up by day, event and subject", async () => {
    for (const subject of ["maarg", "maarg", "wanderly"]) await base.call(server, "site_count", { event: "project", subject });
    const seen = await base.call(owner, "studio_counts", { since: "2020-01-01" });
    expect(seen.map(({ event, subject, times }: Record<string, unknown>) => [event, subject, times])).toEqual(expect.arrayContaining([["visit", "", 1], ["project", "maarg", 2], ["project", "wanderly", 1]]));
    expect(await base.call(owner, "studio_counts", { since: "2999-01-01" })).toEqual([]);
    expect(await answer(base.call(server, "site_count", { event: "DROP TABLE" }))).toBe("23514");
  });

  it("count a use against every limit, or against none", async () => {
    const spend = (most: number) => base.call(server, "site_spend", { limits: [{ key: "one", most: 2, minutes: 5 }, { key: "all", most, minutes: 5 }] });
    const used = async () => Object.fromEntries((await base.db.query<{ key: string; used: number }>("select key, used from studio.limits order by key")).rows.map((r) => [r.key, r.used]));
    expect([await spend(9), await spend(9), await spend(9)]).toEqual([true, true, false]);
    expect(await used()).toEqual({ all: 2, one: 2 });
    await base.db.query("update studio.limits set until = now() - interval '1 second'");
    expect(await spend(9)).toBe(true); // the time is over, so it starts again
    expect(await used()).toEqual({ all: 1, one: 1 });
  });
});
