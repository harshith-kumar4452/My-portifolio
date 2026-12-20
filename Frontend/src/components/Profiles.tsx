import Link from "next/link";
import { CountUp, Stats } from "./Counters";
import { Heatmap } from "./Heatmap";
import { InView } from "./InView";
import { SecHead } from "./Sections";
import { ArrowIcon, ArrowUR, CodechefIcon, GithubIcon, LeetcodeIcon, SyncIcon } from "@/lib/icons";
import { getProfiles, type CodechefStats, type GithubStats, type LeetcodeStats, type Synced } from "@/lib/profiles";

const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const compact = (n: number) => n.toLocaleString("en-US");

/** "Live" when the numbers were just fetched from the platform; otherwise a dated snapshot. */
function Sync({ live, at }: { live: boolean; at: string }) {
  return (
    <span className={"sync" + (live ? " live" : "")} title={live ? "Fetched from the platform and refreshed hourly" : "Platform unreachable — showing the last known values"}>
      <i /> {live ? "Live" : `Snapshot · ${date(at)}`}
    </span>
  );
}

function Mini({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mini">
      <b className={typeof children === "string" ? "txt" : undefined}>{children}</b>
      <span>{label}</span>
    </div>
  );
}

function CardHead({ icon, name, handle, href, sync }: { icon: React.ReactNode; name: string; handle: string; href: string; sync: Synced<object> }) {
  return (
    <div className="pc-head">
      <a href={href} target="_blank" rel="noopener noreferrer" className="pc-id" aria-label={`${name} profile — ${handle}`}>
        <span className="pc-ico">{icon}</span>
        <span>
          <span className="h3 block">{name}</span>
          <span className="muted mono text-[12px]">@{handle}</span>
        </span>
        <span className="arrow ml-auto"><ArrowUR /></span>
      </a>
      <Sync live={sync.live} at={sync.syncedAt} />
    </div>
  );
}

function GithubCard({ g }: { g: Synced<GithubStats> }) {
  const total = g.languages.reduce((s, l) => s + l.count, 0) || 1;
  return (
    <InView as="article" className="card pcard tilt">
      <CardHead icon={<GithubIcon />} name="GitHub" handle={g.handle} href={g.url} sync={g} />
      <div className="pc-big">
        <CountUp to={g.totalLastYear} group />
        <span>contributions in the last year</span>
      </div>
      <div className="pc-minis">
        <Mini label="Public repos"><CountUp to={g.repos} /></Mini>
        <Mini label="Longest streak"><CountUp to={g.longestStreak} suffix="d" /></Mini>
        <Mini label="Followers"><CountUp to={g.followers} /></Mini>
      </div>
      {g.languages.length > 0 && (
        <>
          <div className="lang-bar" role="img" aria-label={`Languages: ${g.languages.map((l) => `${l.name} ${l.count}`).join(", ")}`}>
            {g.languages.map((l, i) => (
              <i key={l.name} data-c={i % 4} style={{ flexGrow: l.count / total }} title={`${l.name} · ${l.count} repos`} />
            ))}
          </div>
          <ul className="lang-legend">
            {g.languages.map((l, i) => (
              <li key={l.name}><i data-c={i % 4} />{l.name}<span>{Math.round((l.count / total) * 100)}%</span></li>
            ))}
          </ul>
        </>
      )}
    </InView>
  );
}

function LeetcodeCard({ l }: { l: Synced<LeetcodeStats> }) {
  const rows = [
    { name: "Easy", n: l.easy, of: l.totals.easy, c: "easy" },
    { name: "Medium", n: l.medium, of: l.totals.medium, c: "med" },
    { name: "Hard", n: l.hard, of: l.totals.hard, c: "hard" },
  ];
  return (
    <InView as="article" className="card pcard tilt" delay={1}>
      <CardHead icon={<LeetcodeIcon />} name="LeetCode" handle={l.handle} href={l.url} sync={l} />
      <div className="pc-big">
        <CountUp to={l.solved} />
        <span>problems solved</span>
      </div>
      <div className="pbars">
        {rows.map((r) => (
          <div className="pbar" data-c={r.c} key={r.name} style={{ "--w": `${Math.max(3, (r.n / Math.max(r.of, 1)) * 100)}%` } as React.CSSProperties}>
            <div className="pbar-top"><span>{r.name}</span><span className="mono">{r.n}<em> / {compact(r.of)}</em></span></div>
            <div className="pbar-track"><i /></div>
          </div>
        ))}
      </div>
      <div className="pc-minis">
        <Mini label="Contest rating">{l.contestRating ? <CountUp to={l.contestRating} /> : "—"}</Mini>
        <Mini label="Contests"><CountUp to={l.contestsAttended} /></Mini>
        <Mini label="Top">{l.topPercent ? <CountUp to={Number(l.topPercent.toFixed(1))} suffix="%" /> : "—"}</Mini>
      </div>
    </InView>
  );
}

function CodechefCard({ c }: { c: Synced<CodechefStats> }) {
  const rated = c.rating != null;
  return (
    <InView as="article" className="card pcard tilt" delay={2}>
      <CardHead icon={<CodechefIcon />} name="CodeChef" handle={c.handle} href={c.url} sync={c} />
      <div className="pc-big">
        {c.solved != null ? <CountUp to={c.solved} /> : <span className="big-dash">—</span>}
        <span>problems solved</span>
      </div>
      <div className="pc-minis">
        <Mini label="Rating">{rated ? <CountUp to={c.rating!} /> : "Unrated"}</Mini>
        <Mini label="Contests"><CountUp to={c.contests} /></Mini>
        <Mini label={c.division ? "Division" : "Stars"}>{c.division ?? c.stars ?? "—"}</Mini>
      </div>
      {!rated && <p className="pc-note">No rated contests yet — the rating appears here automatically after the first one.</p>}
    </InView>
  );
}

function ActivityCard({ g }: { g: Synced<GithubStats> }) {
  return (
    <InView className="card heat-card">
      <div className="heat-head">
        <div>
          <p className="muted mono m-0 text-[12px]">GitHub activity · last 12 months</p>
          <p className="heat-total"><CountUp to={g.totalLastYear} group /> <span>contributions</span></p>
        </div>
        <ul className="heat-stats">
          <li><b>{g.currentStreak}d</b><span>Current streak</span></li>
          <li><b>{g.longestStreak}d</b><span>Longest streak</span></li>
          <li><b>{g.activeDays}</b><span>Active days</span></li>
          {g.bestDay && <li><b>{g.bestDay.count}</b><span>Best day</span></li>}
        </ul>
      </div>
      {g.days.length > 0 ? (
        <Heatmap days={g.days} />
      ) : (
        <p className="gh-fallback" style={{ display: "block" }}>
          The contribution calendar couldn&apos;t be loaded right now — <a className="text-link" href={g.url} target="_blank" rel="noopener noreferrer">see it on GitHub</a>.
        </p>
      )}
    </InView>
  );
}

function Repos({ g }: { g: Synced<GithubStats> }) {
  if (!g.topRepos.length) return null;
  return (
    <div className="repos">
      <p className="muted mono m-0 mb-1 text-[12px]">Recently pushed repositories</p>
      {g.topRepos.map((r, i) => (
        <InView as="a" key={r.name} className="link-row" delay={(i % 3) as 0 | 1 | 2} href={r.url} target="_blank" rel="noopener noreferrer">
          <div>
            <div className="meta">{r.language} · pushed {date(r.pushed)}{r.stars > 0 ? ` · ★ ${r.stars}` : ""}</div>
            <div className="title">{r.name}</div>
            {r.description && <p className="muted m-0 mt-1 text-[14px]">{r.description}</p>}
          </div>
          <span className="arrow"><ArrowUR /></span>
        </InView>
      ))}
    </div>
  );
}

/** Full dashboard (About page): three platform cards, GitHub heatmap and recent repos. */
export async function CodingProfiles() {
  const { github, leetcode, codechef } = await getProfiles();
  const allLive = github.live && leetcode.live && codechef.live;
  return (
    <section className="section" id="profiles">
      <div className="container">
        <SecHead eyebrow="Practice · synced hourly" link={{ href: github.url, label: "GitHub profile", external: true, icon: <ArrowUR /> }}>
          Coding profiles.
        </SecHead>
        <p className="sync-note">
          <SyncIcon /> {allLive ? "Every number here is pulled straight from the platforms and refreshes automatically." : "Some platforms couldn’t be reached just now; those cards show their last known values."}
        </p>
        <div className="grid-3 profiles">
          <GithubCard g={github} />
          <LeetcodeCard l={leetcode} />
          <CodechefCard c={codechef} />
        </div>
        <ActivityCard g={github} />
        <Repos g={github} />
      </div>
    </section>
  );
}

/** Compact 4-up strip (Home page) that links to the full dashboard. */
export async function ProfilesStrip() {
  const { github, leetcode } = await getProfiles();
  const items = [
    { to: leetcode.solved, label: "LeetCode problems solved", group: true },
    { to: leetcode.contestRating ?? 0, label: "LeetCode contest rating" },
    { to: github.totalLastYear, label: "GitHub contributions · 1 yr", group: true },
    { to: github.repos, label: "Public GitHub repos" },
  ];
  return (
    <section className="section pt-0" id="live-stats">
      <div className="container">
        <SecHead eyebrow="Practice · synced hourly" link={{ href: "/about#profiles", label: "Full breakdown" }}>
          Coding, <em>in numbers.</em>
        </SecHead>
        <Stats items={items} tour="profiles" />
        <p className="sync-note mt-4">
          <SyncIcon /> Pulled live from GitHub, LeetCode and CodeChef — <Link className="text-link" href="/about#profiles">see the full dashboard <ArrowIcon /></Link>
        </p>
      </div>
    </section>
  );
}
