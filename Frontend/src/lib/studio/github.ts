import "server-only";
import { z } from "zod";
import { GITHUB_OWNER, type GithubRepository } from "./github-review";

const Raw = z.object({ name: z.string().regex(/^[\w.-]{1,100}$/), owner: z.object({ login: z.string() }), private: z.literal(false), fork: z.literal(false), archived: z.literal(false), description: z.string().nullable(), homepage: z.string().nullable(), language: z.string().nullable() });
const clean = (value: string | null, max: number) => {
  const line = value?.replace(/\s+/g, " ").trim();
  return line ? (line.length > max ? `${line.slice(0, max - 1)}.` : line) : undefined;
};
function homepage(value: string | null) {
  if (!value || value.length > 300) return;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password && url.href.length <= 300) return url.href;
  } catch { /* Invalid or incomplete GitHub homepage. */ }
}
export function parseRepository(input: unknown): GithubRepository | undefined {
  const result = Raw.safeParse(input);
  if (!result.success) return;
  const r = result.data;
  if (r.owner.login.toLowerCase() !== GITHUB_OWNER || [GITHUB_OWNER, "my-portifolio", ".", ".."].includes(r.name.toLowerCase())) return;
  return { name: r.name, code: `https://github.com/${GITHUB_OWNER}/${r.name}`, summary: clean(r.description, 200), language: clean(r.language, 40), live: homepage(r.homepage) };
}

export async function listPublicRepositories(request: typeof fetch = fetch) {
  const repositories = new Map<string, GithubRepository>();
  const signal = AbortSignal.timeout(12000);
  for (let page = 1; page <= 3; page++) {
    const response = await request(`https://api.github.com/users/${GITHUB_OWNER}/repos?type=owner&per_page=100&page=${page}`, { cache: "no-store", redirect: "error", signal, headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2026-03-10", "User-Agent": "Portfolio-Studio" } });
    if (!response.ok) throw new Error(response.status === 403 || response.status === 429 ? "GitHub is limiting requests. Try again later." : "GitHub did not answer. Try again later.");
    const data: unknown = await response.json();
    if (!Array.isArray(data)) throw new Error("Unexpected GitHub response.");
    for (const item of data.slice(0, 100)) {
      const repo = parseRepository(item);
      if (repo) repositories.set(repo.code.toLowerCase(), repo);
    }
    if (data.length < 100 || !response.headers.get("link")?.includes('rel="next"')) return { repositories: [...repositories.values()], limited: false };
  }
  return { repositories: [...repositories.values()], limited: true };
}
