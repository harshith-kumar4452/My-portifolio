"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath, updateTag } from "next/cache";
import { draftMode, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { bundled, CONTENT, visible } from "@/lib/content";
import { complete } from "@/lib/content/complete";
import { filesIn } from "@/lib/content/files";
import { Content, Id } from "@/lib/content/schema";
import { services } from "@/lib/guide/brief";
import { consult } from "@/lib/guide/model";
import { spend, visitor } from "@/lib/limits";
import type { Counted } from "@/studio/visits";
import { address, publicKey } from "./database";
import { listPublicRepositories } from "./github";
import { lend, openStudio, owner, signedIn, type Owner } from "./owner";
import { inspect, KINDS, MB, type Kind, type StoredFile } from "./uploads";

/**
 * Everything the Studio can do. Each of these can be called by anyone who finds its address, so each one starts by
 * asking the database whether an owner is calling, and the database checks again for every row it touches.
 */
export type No = { ok: false; error: string; why?: "signed out" | "saved elsewhere" };
export type Yes<T = object> = { ok: true } & T;
const no = (error: string, why?: No["why"]): No => ({ ok: false, error, why });

async function asOwner<T extends object>(work: (me: Owner) => Promise<Yes<T> | No>): Promise<Yes<T> | No> {
  const me = await owner();
  if (!me) return no("You are signed out. Sign in again in another tab, then come back: what you typed is still here.", "signed out");
  try {
    return await work(me);
  } catch (e) {
    console.error("studio:", e instanceof Error ? e.message : e);
    return no("The database did not answer. Nothing was changed. Try again in a moment.");
  }
}
/** Turns the database's refusal into an error, so that nothing goes on after it. */
function must<T>({ data, error }: { data: T; error: { message: string } | null }) {
  if (error) throw new Error(error.message);
  return data;
}

// Coming and going --------------------------------------------------------------------------------------------------

export async function signIn(_: string | null, form: FormData): Promise<string | null> {
  const given = z.object({ email: z.email().max(200), password: z.string().min(1).max(200) }).safeParse({ email: form.get("email"), password: form.get("password") });
  if (!given.success) return "Enter your email address and your password.";
  if (!(await spend([{ key: `sign-in:${visitor({ headers: await headers() })}`, most: 8, minutes: 15 }]))) return "Too many attempts. Wait a quarter of an hour and try again.";
  const db = await signedIn();
  const { error } = await db.auth.signInWithPassword(given.data);
  if (error) return error.code === "invalid_credentials" ? "That email address and password do not go together." : "The sign-in service did not answer. Try again in a moment.";
  const { data: owns } = await db.rpc("studio_owner");
  if (owns !== true) {
    await db.auth.signOut({ scope: "local" });
    return "This account does not own the Studio.";
  }
  redirect("/admin");
}

export async function signOut() {
  (await draftMode()).disable();
  await (await signedIn()).auth.signOut({ scope: "local" });
  redirect("/admin/sign-in");
}

/** Lets the owner's browser see the draft on the site itself. The site still asks who they are for every page. */
export async function preview(on: boolean) {
  return asOwner(async () => {
    const mode = await draftMode();
    if (on) mode.enable(); else mode.disable();
    return { ok: true };
  });
}

// Draft, publish, history -------------------------------------------------------------------------------------------

export async function githubRepositories() {
  return asOwner<Awaited<ReturnType<typeof listPublicRepositories>>>(async () => {
    if (!(await spend([{ key: "studio:github-sync", most: 3, minutes: 10 }]))) return no("Too many GitHub refreshes. Wait ten minutes and try again.");
    try { return { ok: true, ...(await listPublicRepositories()) }; }
    catch { return no("GitHub could not be reached or is limiting requests. Try again later. No draft was changed."); }
  });
}

const Loose = z.record(z.string(), z.unknown());
const SAVED = "The draft was saved from somewhere else in the meantime.";

export async function save(content: unknown, seen: string | null) {
  return asOwner<{ saved_at: string }>(async ({ db }) => {
    const c = Loose.safeParse(content);
    if (!c.success || JSON.stringify(c.data).length > 900_000) return no("That is too much to save at once.");
    const saved_at = must(await db.rpc("studio_save", { content: c.data, seen })) as string | null;
    return saved_at ? { ok: true, saved_at } : no(SAVED, "saved elsewhere");
  });
}

/** What is stored now, for when the page has fallen behind. */
export async function reload() {
  return asOwner<Awaited<ReturnType<typeof openStudio>>>(async (me) => ({ ok: true, ...(await openStudio(me)) }));
}

export async function discard() {
  return asOwner(async ({ db }) => { must(await db.rpc("studio_discard")); return { ok: true }; });
}

/** Makes content public: its files first, then the content, and only then are files that nothing uses any more taken away. */
async function release(me: Owner, content: Content, note: string, seen: string | null, first: boolean): Promise<Yes<{ version: number }> | No> {
  const names = filesIn(content), known = new Set((must(await me.db.rpc("studio_files")) as StoredFile[]).map((f) => f.path));
  const lost = names.filter((n) => !known.has(n));
  if (lost.length) return no(`This uses files that are no longer in the library: ${lost.join(", ")}. Choose others and publish again.`);

  const shelf = me.db.storage.from("site");
  const there = (must(await shelf.list("", { limit: 1000 })) ?? []).map((f) => f.name);
  const fresh = names.filter((n) => !there.includes(n));
  const takeBack = async () => { if (fresh.length) await shelf.remove(fresh); };
  const copied = await Promise.all(fresh.map((n) => me.db.storage.from("studio").copy(n, n, { destinationBucket: "site" })));
  if (copied.some((c) => c.error)) {
    await takeBack();
    return no("A file could not be made public, so nothing was published. Try again in a moment.");
  }
  const { data, error } = await me.db.rpc("studio_publish", { content, note, seen, before: first ? bundled : null });
  if (error || data === null) {
    await takeBack();
    return error ? no("The database did not accept it, so nothing was published. Try again in a moment.") : no(SAVED, "saved elsewhere");
  }
  updateTag(CONTENT); // what the pages and the guide read
  revalidatePath("/", "layout"); // and every page made from it, also those made before there was a database
  const unused = there.filter((n) => !names.includes(n));
  if (unused.length) await shelf.remove(unused);
  return { ok: true, version: data as number };
}

/** Publishes the draft that was saved at that moment, if it is complete. What is checked here is what goes out. */
export async function publish(seen: string, note: string) {
  return asOwner<{ version: number }>(async (me) => {
    const { draft, live } = await openStudio(me);
    if (draft?.saved_at !== seen) return no(SAVED, "saved elsewhere");
    const c = Content.safeParse(complete(draft.content, bundled));
    if (!c.success) return no(`The draft is not ready: ${c.error.issues[0].message}.`);
    return release(me, c.data, note.slice(0, 300), seen, !live);
  });
}

export type Past = { id: number; note: string; published_at: string };
export async function past() {
  return asOwner<{ versions: Past[] }>(async ({ db }) => ({ ok: true, versions: must(await db.rpc("studio_history")) as Past[] }));
}

export async function version(id: number) {
  return asOwner<{ content: unknown }>(async ({ db }) => {
    const content = must(await db.rpc("studio_version", { version: z.int().parse(id) }));
    return content ? { ok: true, content } : no("That version is not there.");
  });
}

/** Publishes an earlier version again, as a new one. A draft that is being worked on stays as it is. */
export async function restore(id: number) {
  return asOwner<{ version: number }>(async (me) => {
    const was = must(await me.db.rpc("studio_version", { version: z.int().parse(id) })), c = was ? Content.safeParse(complete(was, bundled)) : null;
    if (!c) return no("That version is not there.");
    if (!c.success) return no("The site has changed since that version was made. Open it as a draft, fix what is marked, and publish it.");
    return release(me, c.data, `Restored version ${id}`, null, false);
  });
}

// Files -------------------------------------------------------------------------------------------------------------

const slug = (name: string) => name.toLowerCase().replace(/\.[a-z0-9.]+$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "file";
const Start = z.object({ kind: z.enum(Object.keys(KINDS) as [Kind, ...Kind[]]), type: z.string().max(60), name: z.string().trim().min(1).max(120), bytes: z.int().positive() });

/** Gives the browser an address that takes this one file. The bytes do not pass through this server. */
export async function startUpload(file: z.infer<typeof Start>) {
  return asOwner<{ path: string; url: string }>(async ({ db }) => {
    const { kind, type, name, bytes } = Start.parse(file), rule = KINDS[kind];
    const ending = (rule.types as Record<string, string>)[type];
    if (!ending) return no(`That is not a ${rule.label} the site can use.`);
    if (bytes > rule.most * MB) return no(`A ${rule.label} can be at most ${rule.most} MB. This one is ${(bytes / MB).toFixed(1)} MB.`);
    const path = `${slug(name)}-${randomBytes(6).toString("hex")}.${ending}`;
    return { ok: true, path, url: must(await db.storage.from("studio").createSignedUploadUrl(path))!.signedUrl };
  });
}

/** Looks at what arrived, and either adds it to the library or throws it away. */
export async function finishUpload(path: string, name: string) {
  return asOwner<{ file: StoredFile; url: string }>(async (me) => {
    const { db } = me, ending = path.slice(path.indexOf(".") + 1);
    const kind = (Object.keys(KINDS) as Kind[]).find((k) => Object.values(KINDS[k].types).includes(ending as never));
    if (!kind || !/^[a-z0-9-]+\.[a-z0-9.]+$/.test(path)) return no("That is not a file the site can use.");
    const { data } = await db.auth.getSession();
    const r = await fetch(`${address()}/storage/v1/object/authenticated/studio/${path}`, {
      headers: { apikey: publicKey(), authorization: `Bearer ${data.session?.access_token}`, range: "bytes=0-65535" }, cache: "no-store",
    });
    if (!r.ok) return no("The file did not arrive. Try again.");
    const start = new Uint8Array(await r.arrayBuffer()), bytes = Number(r.headers.get("content-range")?.split("/")[1] ?? start.length);
    const [type] = Object.entries(KINDS[kind].types).find(([, e]) => e === ending)!;
    const seen = bytes <= KINDS[kind].most * MB ? inspect(kind, type, start) : null;
    if (!seen) {
      await db.storage.from("studio").remove([path]);
      return no(`That file is not a ${KINDS[kind].label}, whatever its name says. It was not kept.`);
    }
    const [file] = must(await db.rpc("studio_file_add", { path, kind, name: name.trim().slice(0, 120) || path, bytes, ...seen })) as StoredFile[];
    return { ok: true, file, url: (await lend(me, [path]))[path] };
  });
}

export async function renameFile(path: string, name: string) {
  return asOwner(async ({ db }) => { must(await db.rpc("studio_file_rename", { path, name: z.string().trim().min(1).max(120).parse(name) })); return { ok: true }; });
}

/** Deletes a file for good, unless the site or the draft still uses it. */
export async function removeFile(path: string) {
  return asOwner(async (me) => {
    const { draft, live } = await openStudio(me);
    if (filesIn(live?.content).includes(path)) return no("The published site uses this file. Replace it there and publish first.");
    if (filesIn(draft?.content).includes(path)) return no("The draft uses this file. Replace it there and save first.");
    must(await me.db.storage.from("studio").remove([path]));
    must(await me.db.rpc("studio_file_remove", { path }));
    return { ok: true };
  });
}

// Trying the guide --------------------------------------------------------------------------------------------------

/** How the language model would answer with the draft as it stands. Costs the same as a visitor's question. */
export async function tryModel(content: unknown, question: string, page?: string) {
  return asOwner<{ text: string; calls: string[] }>(async () => {
    const c = Content.safeParse(content), asked = z.string().trim().min(1).max(400).safeParse(question);
    if (!c.success || !asked.success) return no("Fix what is marked in the draft first.");
    if (!services(c.data).text) return no("The language model is off: there is no key on the server, or it is switched off above.");
    if (!(await spend([{ key: "studio-ask", most: 60, minutes: 60 }]))) return no("That is a lot of questions. Try again in an hour.");
    const said = await consult(visible(c.data), { question: asked.data, history: [], page: Id.safeParse(page).data }, "studio").catch(() => undefined);
    if (said === undefined) return no("The language model did not answer. Check the key and its budget with OpenAI.");
    return said ? { ok: true, text: said.text, calls: said.calls.map((x) => ("value" in x ? `${x.tool}: ${x.value}` : x.tool)) } : no("It gave an answer that is not allowed, so a visitor would hear the rules’ answer.");
  });
}

// What visitors wrote -----------------------------------------------------------------------------------------------

export type Letter = { id: number; kind: "question" | "message"; body: string; name: string; email: string; state: "new" | "read" | "answered"; sent_at: string };
/** Questions from the jar and messages from the contact form, newest first, two hundred at a time. */
export async function letters(before: number | null) {
  return asOwner<{ letters: Letter[] }>(async ({ db }) => ({ ok: true, letters: must(await db.rpc("studio_inbox", { before: z.int().nullable().parse(before) })) as Letter[] }));
}
export async function markLetter(id: number, state: Letter["state"]) {
  return asOwner(async ({ db }) => { must(await db.rpc("studio_inbox_mark", { id: z.int().parse(id), state: z.enum(["new", "read", "answered"]).parse(state) })); return { ok: true }; });
}
export async function seeLetters(upto: number) {
  return asOwner(async ({ db }) => { must(await db.rpc("studio_inbox_seen", { upto: z.int().parse(upto) })); return { ok: true }; });
}
export async function removeLetter(id: number) {
  return asOwner(async ({ db }) => { must(await db.rpc("studio_inbox_remove", { id: z.int().parse(id) })); return { ok: true }; });
}

// Visits ------------------------------------------------------------------------------------------------------------

const Spans = z.array(z.strictObject({ a: z.iso.date(), b: z.iso.date() }).refine((s) => s.a <= s.b)).min(1).max(80);
/** What was counted in the days from "a" to "b" of each of these, written 2026-12-25. They touch, and are the columns of a chart. */
export async function numbers(spans: { a: string; b: string }[]) {
  return asOwner<{ numbers: Counted }>(async ({ db }) => ({ ok: true, numbers: must(await db.rpc("studio_numbers", { spans: Spans.parse(spans) })) as Counted }));
}
