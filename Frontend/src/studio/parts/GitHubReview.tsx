"use client";

import { useState } from "react";
import { githubRepositories } from "@/lib/studio/actions";
import { applyRepositoryChange, importRepository, reviewRepositories, type GithubRepository } from "@/lib/studio/github-review";
import { Go } from "../Shell";
import { call, useStudio } from "../store";

const labels = { summary: "Summary", code: "Repository URL", live: "Live URL (GitHub homepage)" };

export function GitHubReview() {
  const s = useStudio();
  const [repos, setRepos] = useState<GithubRepository[] | null>(null), [limited, setLimited] = useState(false), [loading, setLoading] = useState(false), [error, setError] = useState(""), [search, setSearch] = useState(""), [filter, setFilter] = useState("suggestions");
  const reviews = reviewRepositories(repos ?? [], s.draft.projects);
  const suggestions = reviews.filter(r => r.kind !== "matched" || r.changes.length);
  const shown = (filter === "all" ? reviews : suggestions).filter(r => r.repo.name.toLowerCase().includes(search.trim().toLowerCase()));
  async function refresh() {
    setLoading(true); setError("");
    const result = await call(githubRepositories());
    if (result.ok) { setRepos(result.repositories); setLimited(result.limited); }
    else setError(result.error);
    setLoading(false);
  }
  return <section className="project-links" aria-label="GitHub review">
    <div className="group"><header><h2>GitHub repository review</h2></header>
      <p>Compare public repositories with your current draft. Accept only the changes you want. Nothing is sent to GitHub or published automatically.</p>
      <p className="help">Forks, archived repositories, the profile README and portfolio repository are excluded. GitHub homepage links are not verified deployments. Missing metadata never removes existing content.</p>
      <button type="button" className="button main" disabled={loading} onClick={refresh}>{loading ? "Checking GitHub." : repos ? "Refresh repositories" : "Check GitHub repositories"}</button>
      {error && <p role="alert" className="aside bad">{error}{repos ? " Showing the previous snapshot." : ""}</p>}
      {limited && <p className="aside">Only the first 300 repositories were checked.</p>}
    </div>
    {repos && <>
      <div className="link-filters"><div className="field"><label htmlFor="github-search">Search repositories</label><input id="github-search" type="search" value={search} onChange={e => setSearch(e.target.value)} /></div><div className="field"><label htmlFor="github-filter">Show</label><select id="github-filter" value={filter} onChange={e => setFilter(e.target.value)}><option value="suggestions">Needs review</option><option value="all">All checked</option></select></div></div>
      <p className="help" role="status">{repos.length} eligible repositories checked � {suggestions.length} need review � {shown.length} shown</p>
      {shown.map(r => <div className="group" key={r.repo.code}>
        <header><h2>{r.repo.name}</h2><a href={r.repo.code} target="_blank" rel="noreferrer">Open repository</a>{r.projectId && <Go to={`projects/${r.projectId}`}>Edit project</Go>}</header>
        {r.repo.language && <p className="help">Primary language: {r.repo.language}</p>}
        {r.kind === "conflict" ? <p className="aside">An archived or ambiguous project matches this name or repository. Resolve it manually in Projects before importing.</p> : r.kind === "new" ? <>
          <p>{r.repo.summary || "No GitHub description."}</p>{r.repo.live && <p>Homepage: {r.repo.live}</p>}
          <p className="help">Adds an unfinished, non-featured project to the private draft. Review its details, tags and technology stack before publishing.</p>
          <button type="button" className="button" disabled={s.draft.projects.length >= 40 || loading} onClick={() => { s.edit(d => ({ ...d, projects: importRepository(d.projects, r.repo) })); s.say("Repository added to the draft. Complete its project details before publishing."); }}>Add to draft</button>
          {s.draft.projects.length >= 40 && <p className="help">The draft has reached its 40-project limit.</p>}
        </> : r.changes.length ? r.changes.map(c => <div className="field" key={c.field}>
          <strong>{labels[c.field]}</strong><p>Current: {c.before || "Not set"}</p><p>GitHub: {c.after}</p>
          <button type="button" className="button" disabled={loading} onClick={() => { s.edit(d => ({ ...d, projects: applyRepositoryChange(d.projects, r.repo, r.projectId!, c) })); s.say("Suggestion reviewed in the draft. Save and publish when ready."); }}>Use GitHub {labels[c.field].toLowerCase()}</button>
        </div>) : <p className="help">No suggested changes.</p>}
      </div>)}
      {!shown.length && <p className="empty">No repositories match this view.</p>}
    </>}
  </section>;
}
