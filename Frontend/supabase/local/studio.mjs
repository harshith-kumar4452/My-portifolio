import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { settings, start } from "./server.mjs";

/**
 * Runs the whole site with a stand-in for Supabase, to try the Studio without an account:
 *   npm run studio
 * Nothing leaves this computer, and everything made in it is gone when it stops.
 */
const site = Number(process.env.PORT ?? 4320), store = site + 1, how = process.argv[2] ?? "dev";
await start({ port: store });
const next = fileURLToPath(new URL("../../node_modules/next/dist/bin/next", import.meta.url));
const clock = `--import=${new URL("./clock.mjs", import.meta.url)}`;
const child = spawn(process.execPath, [next, how, "-p", String(site)], {
  stdio: "inherit", cwd: fileURLToPath(new URL("../..", import.meta.url)),
  env: { ...process.env, ...settings(store), NODE_OPTIONS: [process.env.NODE_OPTIONS, clock].filter(Boolean).join(" ") },
});
child.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
console.log(`\n  The Studio is at http://localhost:${site}/admin\n  Sign in as the owner in supabase/local/people.json. Everything here is gone when this stops.\n`);
