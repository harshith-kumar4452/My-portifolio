import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { open } from "./database.mjs";

/**
 * A small stand-in for a Supabase project, so that the Studio can be tried and tested without an account or a network.
 * It answers the same addresses as the real one for the few things the Studio uses: signing in, calling the functions
 * in the migrations, and storing files. The rules about who may do what are the migrations' own, run on a real Postgres.
 * Everything is kept in memory and is gone when it stops.
 */
export const KEYS = { publishable: "local-publishable-key", secret: "local-secret-key" };
export const people = JSON.parse(readFileSync(new URL("people.json", import.meta.url), "utf8"));

const { subtle } = globalThis.crypto;
const encode = (value) => Buffer.from(typeof value === "string" ? value : JSON.stringify(value)).toString("base64url");
const seconds = () => Math.floor(Date.now() / 1000);

export async function start({ port = 4577, session = 3600 } = {}) {
  const { db, as, call, person } = await open();
  const accounts = [];
  for (const [who, { email, password }] of Object.entries(people)) if (email) accounts.push({ id: await person(email, who === "owner"), email, password });
  const origin = `http://127.0.0.1:${port}`;

  // Sign-in tokens are signed and checked the way new projects do it, with a key pair.
  const pair = await subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const jwk = { ...(await subtle.exportKey("jwk", pair.publicKey)), kid: "local", alg: "ES256", use: "sig" };
  const method = { name: "ECDSA", hash: "SHA-256" };
  const renewals = new Map();
  const signIn = async (account) => {
    const user = { id: account.id, email: account.email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
    const words = `${encode({ alg: "ES256", typ: "JWT", kid: "local" })}.${encode({ iss: `${origin}/auth/v1`, sub: account.id, aud: "authenticated", role: "authenticated", email: account.email, iat: seconds(), exp: seconds() + session, session_id: randomBytes(8).toString("hex") })}`;
    const access_token = `${words}.${Buffer.from(await subtle.sign(method, pair.privateKey, Buffer.from(words))).toString("base64url")}`;
    const refresh_token = randomBytes(12).toString("base64url");
    renewals.set(refresh_token, { account, used: 0 });
    return { access_token, token_type: "bearer", expires_in: session, expires_at: seconds() + session, refresh_token, user };
  };
  const claims = async (token) => {
    const [head, body, signature] = token.split(".");
    if (!signature || !(await subtle.verify(method, pair.publicKey, Buffer.from(signature, "base64url"), Buffer.from(`${head}.${body}`)))) return null;
    const said = JSON.parse(Buffer.from(body, "base64url").toString());
    return said.exp > seconds() ? said : null;
  };

  const files = new Map(), lent = new Map(); // bucket/name -> { bytes, type }, token -> what it opens
  const lend = (what, life) => { const token = randomBytes(18).toString("base64url"); lent.set(token, { what, until: Date.now() + life * 1000 }); return token; };
  const opens = (token, what) => { const l = lent.get(token); return !!l && l.what === what && l.until > Date.now(); };
  const bucket = async (id) => (await db.query("select * from storage.buckets where id = $1", [id])).rows[0];
  const add = (who, id, name) => as(who, (tx) => tx.query("insert into storage.objects (bucket_id, name) values ($1, $2)", [id, name]));

  async function respond(request, url, body) {
    const say = (status, value, headers = {}) => ({ status, headers: { "content-type": "application/json", ...headers }, body: value === undefined ? "" : JSON.stringify(value) });
    const path = url.pathname, json = () => JSON.parse(body.toString() || "{}");
    const key = request.headers.apikey, token = /^Bearer (.+)$/.exec(request.headers.authorization ?? "")?.[1];
    const signed = token && token !== key ? await claims(token) : null;
    const who = key === KEYS.secret ? { role: "service_role" } : signed ? { role: "authenticated", sub: signed.sub } : { role: "anon" };

    if (path === "/auth/v1/.well-known/jwks.json") return say(200, { keys: [jwk] });
    // Not in the real one: tests set the scene through this, with the stand-in's own secret key.
    if (path === "/local/query" && key === KEYS.secret) { const { sql, values } = json(); return say(200, (await db.query(sql, values)).rows); }
    const file = /^\/storage\/v1\/object\/(public|sign|upload\/sign)\/([\w-]+)\/(.+)$/.exec(path);
    if (request.method === "GET" && file && file[1] !== "upload/sign") {
      const [, how, id, name] = file, found = files.get(`${id}/${name}`);
      if (!found || (how === "public" ? !(await bucket(id)).public : !opens(url.searchParams.get("token"), `read ${id}/${name}`))) return say(400, { statusCode: "404", error: "not_found", message: "Object not found" });
      const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? ""), size = found.bytes.length;
      const from = range ? Number(range[1]) : 0, to = Math.min(range?.[2] ? Number(range[2]) : size - 1, size - 1);
      return { status: range ? 206 : 200, headers: { "content-type": found.type, "accept-ranges": "bytes", "cache-control": "max-age=3600", ...(range && { "content-range": `bytes ${from}-${to}/${size}` }) }, body: found.bytes.subarray(from, to + 1) };
    }
    if (request.method === "PUT" && file?.[1] === "upload/sign") {
      const [, , id, name] = file, { file_size_limit: most, allowed_mime_types: kinds } = await bucket(id), type = request.headers["content-type"] ?? "";
      if (!opens(url.searchParams.get("token"), `write ${id}/${name}`)) return say(400, { statusCode: "400", error: "InvalidJWT", message: "The upload address has expired" });
      if (!kinds.includes(type)) return say(400, { statusCode: "415", error: "invalid_mime_type", message: `mime type ${type} is not supported` });
      if (body.length > Number(most)) return say(400, { statusCode: "413", error: "Payload too large", message: "The object exceeded the maximum allowed size" });
      if (files.has(`${id}/${name}`)) return say(400, { statusCode: "409", error: "Duplicate", message: "The resource already exists" });
      await db.query("insert into storage.objects (bucket_id, name) values ($1, $2)", [id, name]);
      files.set(`${id}/${name}`, { bytes: body, type });
      return say(200, { Key: `${id}/${name}` });
    }

    if (key !== KEYS.publishable && key !== KEYS.secret) return say(401, { message: "Invalid API key" });
    if (path === "/auth/v1/token") {
      const kind = url.searchParams.get("grant_type"), given = json();
      if (kind === "password") {
        const account = accounts.find((a) => a.email === given.email && a.password === given.password);
        return account ? say(200, await signIn(account)) : say(400, { code: "invalid_credentials", error_code: "invalid_credentials", msg: "Invalid login credentials" });
      }
      const old = renewals.get(given.refresh_token);
      if (!old || (old.used && Date.now() - old.used > 10_000)) return say(400, { code: "refresh_token_not_found", error_code: "refresh_token_not_found", msg: "Invalid Refresh Token: Refresh Token Not Found" });
      old.used ||= Date.now();
      return say(200, await signIn(old.account));
    }
    if (path === "/auth/v1/user") return signed ? say(200, { id: signed.sub, email: signed.email, aud: "authenticated", role: "authenticated" }) : say(403, { code: "bad_jwt", msg: "invalid JWT" });
    if (path === "/auth/v1/logout") { for (const [t, r] of renewals) if (r.account.id === signed?.sub) renewals.delete(t); return { status: 204, headers: {}, body: "" }; }

    if (path.startsWith("/rest/v1/rpc/")) {
      try {
        const answer = await call(who, path.slice(13), json());
        return answer === null ? { status: 204, headers: {}, body: "" } : say(200, answer);
      } catch (e) {
        return say(e.code === "42501" ? (who.role === "anon" ? 401 : 403) : e.code === "PGRST202" ? 404 : 400, { code: e.code, message: e.message, details: null, hint: null });
      }
    }

    // What is left is storage with a signed-in account. Its rows decide what that account may do.
    const refused = say(400, { statusCode: "403", error: "Unauthorized", message: "new row violates row-level security policy" });
    const upload = /^\/storage\/v1\/object\/upload\/sign\/([\w-]+)\/(.+)$/.exec(path), sign = /^\/storage\/v1\/object\/sign\/([\w-]+)$/.exec(path);
    const list = /^\/storage\/v1\/object\/list\/([\w-]+)$/.exec(path), one = /^\/storage\/v1\/object\/(?:authenticated\/)?([\w-]+)(?:\/(.+))?$/.exec(path);
    const names = async (id) => (await as(who, (tx) => tx.query("select name, created_at from storage.objects where bucket_id = $1 order by name", [id]))).rows;
    if (request.method === "POST" && upload) {
      const [, id, name] = upload;
      if (files.has(`${id}/${name}`)) return say(400, { statusCode: "409", error: "Duplicate", message: "The resource already exists" });
      // Tried and taken back: whether this account may add the file is decided now, not when it arrives.
      const may = await as(who, async (tx) => { await tx.query("insert into storage.objects (bucket_id, name) values ($1, $2)", [id, name]); await tx.rollback(); return true; }).catch(() => false);
      return may === false ? refused : say(200, { url: `/object/upload/sign/${id}/${name}?token=${lend(`write ${id}/${name}`, 7200)}` });
    }
    if (request.method === "POST" && sign) {
      const { paths, expiresIn } = json(), seen = new Set((await names(sign[1])).map((r) => r.name));
      return say(200, paths.map((name) => (seen.has(name) ? { error: null, path: name, signedURL: `/object/sign/${sign[1]}/${name}?token=${lend(`read ${sign[1]}/${name}`, expiresIn)}` } : { error: "Either the object does not exist or you do not have access to it", path: name, signedURL: null })));
    }
    if (request.method === "POST" && list) return say(200, (await names(list[1])).map((r) => ({ ...r, id: r.name, metadata: { size: files.get(`${list[1]}/${r.name}`)?.bytes.length } })));
    if (request.method === "POST" && path === "/storage/v1/object/copy") {
      const { bucketId, sourceKey, destinationKey, destinationBucket = bucketId } = json(), from = files.get(`${bucketId}/${sourceKey}`);
      if (!from || !(await names(bucketId)).some((r) => r.name === sourceKey)) return say(400, { statusCode: "404", error: "not_found", message: "Object not found" });
      try { await add(who, destinationBucket, destinationKey); } catch (e) { return e.code === "23505" ? say(400, { statusCode: "409", error: "Duplicate", message: "The resource already exists" }) : refused; }
      files.set(`${destinationBucket}/${destinationKey}`, from);
      return say(200, { Key: `${destinationBucket}/${destinationKey}` });
    }
    if (request.method === "DELETE" && one) {
      const { rows } = await as(who, (tx) => tx.query("delete from storage.objects where bucket_id = $1 and name = any($2) returning name", [one[1], json().prefixes]));
      rows.forEach((r) => files.delete(`${one[1]}/${r.name}`));
      return say(200, rows);
    }
    if (request.method === "GET" && one?.[2]) {
      const found = (await names(one[1])).some((r) => r.name === one[2]) && files.get(`${one[1]}/${one[2]}`);
      return found ? { status: 200, headers: { "content-type": found.type }, body: found.bytes } : say(400, { statusCode: "404", error: "not_found", message: "Object not found" });
    }
    return say(404, { message: `The stand-in has nothing at ${request.method} ${path}` });
  }

  const server = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const open = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    if (request.method === "OPTIONS") return response.writeHead(204, open).end();
    try {
      const { status, headers, body } = await respond(request, new URL(request.url, origin), Buffer.concat(chunks));
      response.writeHead(status, { ...open, ...headers }).end(body);
    } catch (e) {
      console.error("stand-in:", e);
      response.writeHead(500, open).end(JSON.stringify({ message: "The stand-in failed" }));
    }
  });
  await new Promise((done, fail) => server.once("error", fail).listen(port, "127.0.0.1", done));
  return { origin, db, as, call, person, files, stop: () => new Promise((done) => server.close(done)) };
}

/** The settings that make the site use it. */
export const settings = (port = 4577) => ({ SUPABASE_URL: `http://127.0.0.1:${port}`, SUPABASE_PUBLISHABLE_KEY: KEYS.publishable, SUPABASE_SECRET_KEY: KEYS.secret });
