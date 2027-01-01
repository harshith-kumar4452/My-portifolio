# Portfolio / Studio technical decisions and test record

Living engineering reference. See [ACTIVITY_LOG.md](ACTIVITY_LOG.md) for dates and handoffs. Decisions below describe the existing implementation and the reasons it is useful; where an original decision rationale was not documented, the rationale is a current engineering assessment, not a claim about historical intent.

## Architecture / technology stack

| Area | Current choice | Why / trade-off |
| --- | --- | --- |
| App and rendering | Next.js 16, React 19, TypeScript 5; App Router | One app for public portfolio, private Studio, route handlers and server actions. Server rendering for crawlable pages, interactive client components only where needed; framework upgrades may break conventions. See installed Next docs before changes. |
| Styling and interaction | Tailwind CSS 4, custom CSS, Lucide, GSAP/ScrollTrigger, Lenis | Shared responsive styling and controlled scroll-driven experience without a separate native app. Complex animations require reduced-motion and performance checks. |
| 3D | Three.js, Blender-authored assets under `character/` and `workspace/` | Control over the room and avatar; defer heavy assets and preserve still/text fallbacks for weak devices. |
| Structured content | Zod 4, JSON document under `Frontend/src/lib/content/` | Shared runtime validation across Studio, public pages and guide. Fields must remain compatible with stored versions; use migrations only when needed. |
| Persistence | Supabase PostgreSQL, private `studio` schema, versioned JSON snapshots, SQL migration `Frontend/supabase/migrations/20261225120000_studio.sql` | Durable content updates without redeploying, atomic publication and historical recovery. Snapshot approach simplifies consistency; documents grow with content. |
| Owner access | Supabase Auth, `@supabase/ssr`, HTTP-only cookies, server-side owner lookup and RPCs with explicit authorization | Auth alone is not authorization. All private operations require owner status; do not expose secret key or turn on public Studio sign-ups. |
| Media | Private upload storage and validated public copies when published | Prevent draft media exposure and strip unneeded metadata; extra storage/validation steps. |
| Public content/guide | `getContent` -> one published source; Next cache tag invalidated on publication. Bundled baseline before first publication. Rules-based guide, optional server-side OpenAI integration | No duplicate content sources or key requirement for baseline guide; one verified answer source. Never embed live URLs into unrelated presentation components when the project already has a `live` field. |
| Contact | MongoDB integration; fallback email when not configured | Inherited independent contact flow. Do not assume a hosted MongoDB connection is configured. Evaluate consolidating later only if migration is justified. |
| Hosting | Vercel, root `Frontend/`; GitHub version control | Automatic builds with commit traceability. Keep secrets in environment configuration; verify actual production alias and commit after each release. |
| Test stack | Vitest, Playwright, PGlite local PostgreSQL stand-in | Fast unit/regression tests, real migration behavior and end-to-end owner/visitor workflow without touching production data. |

Exact dependency versions are authoritative in `Frontend/package-lock.json`. Local and deployed checkouts can differ: don't infer deployed packages from local uncommitted edits.

## Decision register

| ID | Decision | Rationale and alternatives | Consequences / revisit |
| --- | --- | --- | --- |
| D-001 | Keep Studio in the same application | Shared types, security checks and UI/content contracts; separate CMS would duplicate integration and hosting. | Revisit if access model or team size expands. |
| D-002 | Store draft and published versions separately | Owner can preview changes privately and restore old content. Direct edits to production JSON or bundled code for routine content bypass useful validation/history. | Use Studio publication workflow; don't mutate production tables for tests. |
| D-003 | Maintain one canonical `projects[].live` and `projects[].code` | Portfolio cards, case study, and guide can use one value. Bulk link editor writes into that same draft; no new API or table. | GitHub profile/README are separate external surfaces; review them explicitly rather than claiming automatic sync. |
| D-004 | Version content refresh using `contentRevision: 1` | Prior completion logic reapplied the Maarg refresh on every read, undoing new owner edits and re-adding deleted imports. Legacy unmarked records are upgraded on read, and the marker is stored on save/publish; marked records retain edits. | Old snapshots are not rewritten. If a new content migration is needed, increment version and test forward compatibility. Avoid unconditional overrides. |
| D-005 | Keep deployment descriptions factual | Maarg has a Vercel frontend and Supabase account verification, not a hosted Python recovery API. Avoid describing sample data as live. | Update all references when actual backend is deployed. |
| D-006 | Keep engineering logs in the repository | Versioned Markdown is easy for humans/assistants to read, diff and update without a separate permission/configuration dependency; not public site content. | Update on every work session. Actual Studio content history remains in Supabase. |
| D-007 | Read-only public GitHub metadata, explicit draft review | A fixed owner endpoint avoids storing GitHub tokens; owner-only server action, three refreshes per ten minutes, three pages maximum, one 12-second timeout. Only metadata is fetched, no repo code or private data. Match canonical repository URLs or a unique name/alias without a conflicting URL; require manual handling of ambiguity and archived projects. | Compare description and links one field at a time; never clear fields for missing metadata or infer a full tech stack. Exclude forks, archived repos, profile and portfolio repo. No automated publishing, deletion, deployment verification, or GitHub/README writes. Imports need tags and complete required details. |

## Test inventory and commands

Run in `Frontend/`; tests must not use production secrets. The Playwright config sets service variables empty for its local servers and the Studio fixture uses the isolated stand-in; verify no real environment is targeted before executing mutating tests.

| Command / suite | Coverage |
| --- | --- |
| `npm run typecheck` | TypeScript contracts and component/server action interfaces |
| `npm run lint` | ESLint rules; record baseline errors separately |
| `npm test` | All Vitest suites: content/schema, guide/voice/service/session, demos, architecture/drawing, workspace/avatar, Studio path/word helpers, uploads, actions, SQL and site behavior |
| `npm run build` | Production Next build and prerender/type checks |
| `npx playwright test --project=studio` | `doors`, `files`, `projects`, `publish`, `settings`: authorization, media, draft/preview/publish, history, validation, persistence, responsive settings |
| `npx playwright test --project=site` | `explore`, `guide`, `mini`, `pages`, `voice`: public navigation, 3D/fallback, case studies, guide, microphone/voice workflows |
| Production smoke check | HTTP response, latest Vercel commit/alias, public page/links, unauthenticated Studio sign-in; real owner actions only with permission |

### Test runs

| Date | Scope | Result / evidence |
| --- | --- | --- |
| 25-28 Dec 2026 | Earlier baseline | [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) reports 269 unit, 41 site browser, 24 Studio browser tests at Stage 8; this is historical, not the present tree. Physical phone and real Supabase were not tested then. |
| 1 Jan 2027 | Maarg direct integration | Four Python migration tests on draft branch, JS syntax, mocked authentication/DB verification/sign-out, database privilege inspection, Vercel production asset HTTP 200. Real owner account sign-in and live recovery engine remained unverified. |
| 1 Jan 2027 | Portfolio repository/link refresh | `npm run typecheck` passed; `npm test -- tests/unit/content.test.ts tests/unit/guide.test.ts` initially failed 2 assertions due to changed Maarg facts, updated assertions, rerun 107/107 passed. Production case study HTTP 200 and current link/Supabase note verified. |
| 1 Jan 2027 | Studio quick links and migration marker | Local typecheck passed; `npm test` passed 322/322 across 16 suites. Targeted ESLint on schema, completion, project editor, and two test files passed. `npm run build` failed at Turbopack Windows junction creation (access denied). `npm run build -- --webpack` failed from unmatched App Router pages, including Studio catch-all/sign-in. Playwright browser regression added but not executed because local production build did not complete. Vercel preview `fdf091a561922d9cf1550dc2c28e3542361d4338` READY; case study HTTP 200/current URL and note; `/admin` HTTP 200 but preview not configured with Supabase. |
| 1 Jan 2027 | GitHub review | `npm run typecheck` passed; `npm test` passed 332/332 across 17 suites; targeted `npx eslint` on seven touched TS/TSX files passed. New tests exercise public-only metadata parsing, safe URL and text bounds, fetch/pagination, rate limiting, owner authorization, matching, individual field updates, stale changes, duplicates and unfinished draft import. Mocked API/local database only. Local production build not repeated due to recorded Windows errors. Preview and production Vercel builds READY (`644527109e8ad11cce13fef412599357509cbc11`); production `/admin` and `/projects/maarg` HTTP 200; current Maarg link present; 15-minute deployment error/fatal scan returned no logs; no drains configured. Browser/real owner workflow not executed. |
| 1-2 Jan 2027 | Maarg README refresh (documentation only) | Inspected actual frontend build/config, auth, SQL function, backend requirements, routes and engine descriptions. Checked five relative repository links, 18 balanced code fences, exact GitHub readback, and HTTP 200 for public home/login and portfolio case study. Post-release home and login also HTTP 200. Vercel production READY for `a38d800f0515eb61347fa98aed307fa13a496491`. No code, database or environment changes; full functional tests and real sign-in not rerun. |

### Open testing gaps

- Production deployment `fdf091a561922d9cf1550dc2c28e3542361d4338` READY; live `/projects/maarg` HTTP 200 with correct URL and sample-data note; `/admin` HTTP 200 with sign-in screen. This smoke check did not sign in or publish changes.

- Real authenticated owner end-to-end workflow after latest release; physical mobile devices.
- Live OpenAI/voice providers and actual Maarg sign-in with user's own account; don't create fake accounts or consume paid services for routine checks.
- GitHub metadata import implemented; real owner API refresh and interactive draft review remain unverified. Link-health checks and external README synchronization are not implemented yet.

## Every future change

Append decision ID/date if architecture changes; record task, exact commands, environment, pass/fail/skip counts, failures and how they were fixed. If a test was not run, say so. Never treat a passing mock as a production verification.
