import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

/**
 * A real Postgres inside Node, with the parts of Supabase that the migrations lean on: its three roles, auth.uid(),
 * its two storage tables, and its habit of letting everyone call new functions. The migrations are run as they are,
 * so what is tested here is what protects the real project.
 */
const SURROUNDINGS = `
  create role anon nologin noinherit;
  create role authenticated nologin noinherit;
  create role service_role nologin noinherit bypassrls;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

  create schema auth;
  grant usage on schema auth to anon, authenticated, service_role;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text unique not null);
  create function auth.uid() returns uuid language sql stable as
    $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;

  create schema storage;
  grant usage on schema storage to anon, authenticated, service_role;
  create table storage.buckets (id text primary key, name text not null, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (
    id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets, name text, metadata jsonb,
    created_at timestamptz default now(), unique (bucket_id, name)
  );
  alter table storage.buckets enable row level security;
  alter table storage.objects enable row level security;
  grant all on storage.buckets, storage.objects to anon, authenticated, service_role;
`;

/** @typedef {{ role: "anon" | "authenticated" | "service_role", sub?: string }} Who */

export async function open() {
  const db = await PGlite.create();
  await db.exec(SURROUNDINGS);
  const folder = new URL("../migrations/", import.meta.url);
  for (const file of (await readdir(folder)).sort()) await db.exec(await readFile(new URL(file, folder), "utf8"));

  /** Runs something as one of Supabase's roles, the way its web interface does: one request, one transaction. */
  const as = (/** @type {Who} */ who, /** @type {(tx: import("@electric-sql/pglite").Transaction) => Promise<any>} */ run) => db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true), set_config('role', $2, true)", [JSON.stringify(who), who.role]);
    return run(tx);
  });

  /** Calls a function by name with named arguments, as POST /rest/v1/rpc/<name> does. */
  const call = async (/** @type {Who} */ who, /** @type {string} */ name, /** @type {Record<string, unknown>} */ args = {}) => {
    const { rows: [f] } = await db.query(
      "select proretset as many, prorettype = 'void'::regtype as nothing, proargnames as names, (select array_agg(t::regtype::text) from unnest(proargtypes) t) as types from pg_proc where proname = $1 and pronamespace = 'public'::regnamespace",
      [name],
    );
    const given = Object.keys(args);
    if (!f || given.some((a) => !f.names?.includes(a))) throw Object.assign(new Error(`Could not find the function public.${name}(${given}) in the schema cache`), { code: "PGRST202" });
    const list = given.map((a, i) => `"${a}" => $${i + 1}::text::${f.types[f.names.indexOf(a)]}`).join(", ");
    const values = given.map((a) => (args[a] === null || typeof args[a] === "string" && !/^jsonb?$/.test(f.types[f.names.indexOf(a)]) ? args[a] : JSON.stringify(args[a])));
    const { rows } = await as(who, (tx) => tx.query(f.many
      ? `select coalesce(jsonb_agg(to_jsonb(r)), '[]') as answer from (select * from public."${name}"(${list}) limit 1000) r` // as many rows as Supabase sends at most
      : `select ${f.nothing ? `null from public."${name}"(${list})` : `to_jsonb(public."${name}"(${list})) as answer`}`, values));
    return rows[0]?.answer ?? null;
  };

  /** Adds an account, as an owner or as nobody in particular. */
  const person = async (/** @type {string} */ email, owner = false) => {
    const { rows: [{ id }] } = await db.query("insert into auth.users (email) values ($1) returning id", [email]);
    if (owner) await db.query("insert into studio.owners (id) values ($1)", [id]);
    return /** @type {string} */ (id);
  };

  return { db, as, call, person };
}
