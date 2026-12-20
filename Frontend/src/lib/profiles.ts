/**
 * Live coding-profile stats (GitHub, LeetCode, CodeChef).
 *
 * Fetched on the SERVER only and cached by Next.js for one hour (`next.revalidate`), so visitors never
 * hit these APIs directly, the browser makes no third-party requests (compatible with the CSP), and the
 * page stays statically served. If a platform is unreachable, the last known snapshot below is shown
 * and flagged as "snapshot" instead of "live".
 *
 * Handles come from `SITE` (src/lib/site.ts).
 */
import { SITE } from "./site";

const REVALIDATE = 3600; // seconds
const TIMEOUT_MS = 8000;
const UA = "portfolio-sync/1.0";

export type Synced<T> = T & { live: boolean; syncedAt: string };

/* ------------------------------------------------------------------ types */

export type ContribDay = { date: string; count: number; level: number };

export type GithubStats = {
  handle: string;
  url: string;
  repos: number;
  followers: number;
  following: number;
  joined: string;
  stars: number;
  languages: { name: string; count: number }[];
  topRepos: { name: string; description: string | null; language: string | null; stars: number; url: string; pushed: string }[];
  /** Last 365 days, oldest first. Empty when the contribution feed is unavailable. */
  days: ContribDay[];
  totalLastYear: number;
  activeDays: number;
  currentStreak: number;
  longestStreak: number;
  bestDay: { date: string; count: number } | null;
};

export type LeetcodeStats = {
  handle: string;
  url: string;
  solved: number;
  easy: number;
  medium: number;
  hard: number;
  totals: { easy: number; medium: number; hard: number };
  ranking: number | null;
  contestRating: number | null;
  contestsAttended: number;
  contestRank: number | null;
  topPercent: number | null;
  streak: number | null;
  activeDays: number | null;
};

export type CodechefStats = {
  handle: string;
  url: string;
  solved: number | null;
  rating: number | null;
  highestRating: number | null;
  stars: string | null;
  division: string | null;
  contests: number;
};

/* --------------------------------------------------------------- snapshots */
// Last values fetched successfully (20 Dec 2026). Used only when a live fetch fails.

const SNAP_AT = "2026-12-20T00:00:00.000Z";

const GITHUB_SNAPSHOT: Synced<GithubStats> = {
  handle: SITE.githubHandle,
  url: SITE.github,
  repos: 19,
  followers: 2,
  following: 5,
  joined: "2025-05-07T02:37:41Z",
  stars: 0,
  languages: [
    { name: "TypeScript", count: 8 },
    { name: "Python", count: 2 },
    { name: "HTML", count: 2 },
    { name: "JavaScript", count: 1 },
  ],
  topRepos: [],
  days: [],
  totalLastYear: 161,
  activeDays: 0,
  currentStreak: 0,
  longestStreak: 0,
  bestDay: null,
  live: false,
  syncedAt: SNAP_AT,
};

const LEETCODE_SNAPSHOT: Synced<LeetcodeStats> = {
  handle: SITE.leetcodeHandle,
  url: SITE.leetcode,
  solved: 123,
  easy: 48,
  medium: 60,
  hard: 15,
  totals: { easy: 900, medium: 1900, hard: 850 },
  ranking: 1505745,
  contestRating: 1612,
  contestsAttended: 10,
  contestRank: 204375,
  topPercent: 23.11,
  streak: null,
  activeDays: null,
  live: false,
  syncedAt: SNAP_AT,
};

const CODECHEF_SNAPSHOT: Synced<CodechefStats> = {
  handle: SITE.codechefHandle,
  url: SITE.codechef,
  solved: 3,
  rating: null,
  highestRating: null,
  stars: null,
  division: null,
  contests: 0,
  live: false,
  syncedAt: SNAP_AT,
};

/* ---------------------------------------------------------------- helpers */

async function request(url: string, init: RequestInit = {}) {
  const res = await fetch(url, {
    ...init,
    headers: { "user-agent": UA, ...(init.headers as Record<string, string> | undefined) },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    next: { revalidate: REVALIDATE },
  });
  if (!res.ok) throw new Error(`${new URL(url).host} responded ${res.status}`);
  return res;
}

const now = () => new Date().toISOString();

/* ----------------------------------------------------------------- GitHub */

function streaks(days: ContribDay[]) {
  let longest = 0;
  let run = 0;
  for (const d of days) {
    run = d.count > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  // Current streak: walk back from today; today having no commits yet doesn't break it.
  let current = 0;
  let i = days.length - 1;
  if (i >= 0 && days[i].count === 0) i--;
  for (; i >= 0 && days[i].count > 0; i--) current++;
  return { current, longest };
}

export async function getGithub(): Promise<Synced<GithubStats>> {
  const h = SITE.githubHandle;
  const auth: Record<string, string> = { accept: "application/vnd.github+json" };
  // Optional: a read-only token lifts the 60 requests/hour unauthenticated limit. Never exposed to the browser.
  if (process.env.GITHUB_TOKEN) auth.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  try {
    const [user, repos, contrib] = await Promise.all([
      request(`https://api.github.com/users/${h}`, { headers: auth }).then((r) => r.json()),
      request(`https://api.github.com/users/${h}/repos?per_page=100&sort=pushed`, { headers: auth }).then((r) => r.json()),
      // Public contribution calendar (the REST API doesn't expose it without a token). Optional: failure keeps the rest.
      request(`https://github-contributions-api.jogruber.de/v4/${h}?y=last`).then((r) => r.json()).catch(() => null),
    ]);

    const own = (repos as Array<Record<string, unknown>>).filter((r) => !r.fork);
    const langs = new Map<string, number>();
    for (const r of own) if (typeof r.language === "string") langs.set(r.language, (langs.get(r.language) ?? 0) + 1);

    const days: ContribDay[] = Array.isArray(contrib?.contributions)
      ? contrib.contributions.map((d: ContribDay) => ({ date: d.date, count: d.count, level: d.level }))
      : [];
    const { current, longest } = streaks(days);
    const best = days.reduce<ContribDay | null>((b, d) => (!b || d.count > b.count ? d : b), null);

    return {
      handle: h,
      url: SITE.github,
      repos: user.public_repos,
      followers: user.followers,
      following: user.following,
      joined: user.created_at,
      stars: own.reduce((s, r) => s + (Number(r.stargazers_count) || 0), 0),
      languages: [...langs].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
      topRepos: own
        .filter((r) => r.language && r.name !== h) // skip the profile-README repo and empty/notes repos
        .slice(0, 4)
        .map((r) => ({
        name: String(r.name),
        description: (r.description as string | null) ?? null,
        language: (r.language as string | null) ?? null,
        stars: Number(r.stargazers_count) || 0,
        url: String(r.html_url),
        pushed: String(r.pushed_at),
        })),
      days,
      totalLastYear: contrib?.total?.lastYear ?? days.reduce((s, d) => s + d.count, 0),
      activeDays: days.filter((d) => d.count > 0).length,
      currentStreak: current,
      longestStreak: longest,
      bestDay: best && best.count > 0 ? { date: best.date, count: best.count } : null,
      live: true,
      syncedAt: now(),
    };
  } catch (err) {
    console.error("profiles: github fetch failed, using snapshot —", err instanceof Error ? err.message : err);
    return GITHUB_SNAPSHOT;
  }
}

/* --------------------------------------------------------------- LeetCode */

const LC_QUERY = `query($u:String!){
  allQuestionsCount{difficulty count}
  matchedUser(username:$u){
    profile{ranking}
    submitStatsGlobal{acSubmissionNum{difficulty count}}
    userCalendar{streak totalActiveDays}
  }
  userContestRanking(username:$u){rating globalRanking attendedContestsCount topPercentage}
}`;

export async function getLeetcode(): Promise<Synced<LeetcodeStats>> {
  try {
    const res = await request("https://leetcode.com/graphql", {
      method: "POST",
      headers: { "content-type": "application/json", referer: "https://leetcode.com" },
      body: JSON.stringify({ query: LC_QUERY, variables: { u: SITE.leetcodeHandle } }),
    });
    const { data } = await res.json();
    const u = data?.matchedUser;
    if (!u) throw new Error("user not found");

    const ac = (d: string) => (u.submitStatsGlobal.acSubmissionNum as { difficulty: string; count: number }[]).find((x) => x.difficulty === d)?.count ?? 0;
    const all = (d: string) => (data.allQuestionsCount as { difficulty: string; count: number }[]).find((x) => x.difficulty === d)?.count ?? 0;
    const c = data.userContestRanking;

    return {
      handle: SITE.leetcodeHandle,
      url: SITE.leetcode,
      solved: ac("All"),
      easy: ac("Easy"),
      medium: ac("Medium"),
      hard: ac("Hard"),
      totals: { easy: all("Easy"), medium: all("Medium"), hard: all("Hard") },
      ranking: u.profile?.ranking ?? null,
      contestRating: c ? Math.round(c.rating) : null,
      contestsAttended: c?.attendedContestsCount ?? 0,
      contestRank: c?.globalRanking ?? null,
      topPercent: c?.topPercentage ?? null,
      streak: u.userCalendar?.streak ?? null,
      activeDays: u.userCalendar?.totalActiveDays ?? null,
      live: true,
      syncedAt: now(),
    };
  } catch (err) {
    console.error("profiles: leetcode fetch failed, using snapshot —", err instanceof Error ? err.message : err);
    return LEETCODE_SNAPSHOT;
  }
}

/* --------------------------------------------------------------- CodeChef */
// CodeChef has no public API, so this reads the public profile page. It is best-effort by design:
// any parse miss falls back to the snapshot rather than showing wrong numbers.

export async function getCodechef(): Promise<Synced<CodechefStats>> {
  try {
    const html = await (await request(`https://www.codechef.com/users/${SITE.codechefHandle}`)).text();
    if (!html.includes(`/users/${SITE.codechefHandle}`) && !html.toLowerCase().includes(SITE.codechefHandle.toLowerCase())) throw new Error("profile not found");

    const solved = html.match(/Total Problems Solved[^0-9]{0,200}?(\d+)/i);
    const rating = html.match(/rating-number[^>]*>\s*(\d{3,4})/i);
    const highest = html.match(/Highest Rating[^0-9]{0,80}?(\d{3,4})/i);
    const stars = html.match(/rating-star[^>]*>\s*((?:<[^>]+>|\s|★|&#9733;)*?)(\d)\s*(?:<[^>]+>|\s)*★/i) ?? html.match(/(\d)\s*★/);
    const division = html.match(/\(\s*(Div\s*\d)\s*\)/i);
    const contests = html.match(/Contests\s*\((\d+)\)/i);
    if (!solved) throw new Error("layout changed (solved count not found)");

    return {
      handle: SITE.codechefHandle,
      url: SITE.codechef,
      solved: Number(solved[1]),
      rating: rating ? Number(rating[1]) : null,
      highestRating: highest ? Number(highest[1]) : null,
      stars: stars ? `${stars[stars.length - 1]}★` : null,
      division: division ? division[1] : null,
      contests: contests ? Number(contests[1]) : 0,
      live: true,
      syncedAt: now(),
    };
  } catch (err) {
    console.error("profiles: codechef fetch failed, using snapshot —", err instanceof Error ? err.message : err);
    return CODECHEF_SNAPSHOT;
  }
}

export async function getProfiles() {
  const [github, leetcode, codechef] = await Promise.all([getGithub(), getLeetcode(), getCodechef()]);
  return { github, leetcode, codechef };
}
