# HARSHITH: development status

Branch: `feat/portfolio-2`. The live site is built from `main` and is not touched until the owner approves.
A stage is marked **Done** only after its checks have been run. Anything unverified says so.

| Stage | Scope | State |
|---|---|---|
| 1 | Discovery and architecture | Done |
| 2 | Design system and responsive foundation | Done |
| 3 | Cinematic opening and scrolling | Done |
| 4 | Mini Harshith, made in Blender | Not started |
| 5 | Character behaviour on the site | Not started |
| 6 | Interactive skills and project pages | Not started |
| 7 | AI portfolio guide (text and voice) | Not started |
| 8 | Portfolio Studio (`/admin`) and database | Not started |
| 9 | Security, performance, accessibility, release | Not started |

The written brief ends partway through Stage 5. Stages 5 to 9 are derived from its sections 9 to 23.

## Stage 1: decisions

| Topic | Decision | Why |
|---|---|---|
| Framework | Keep Next.js, React and TypeScript in `Frontend/` | Already deployed. Gives project routes, server endpoints and `/admin` without a second app. |
| Motion | GSAP with ScrollTrigger, and Lenis | One scroll system. No second animation library. |
| 3D | Three.js. React Three Fiber and Rapier for the skills scene | The cube already runs on plain Three.js and stays that way. |
| Character | Built by Python scripts in Blender 5.3, exported to GLB | Repeatable, editable, and works on a laptop without a graphics card. |
| Content | One published-content module, read by both pages and guide | The guide cannot drift from the site. |
| Database | Supabase (Postgres, Auth, Storage) with row level security | As briefed. The site falls back to bundled content when it is not configured. |
| Contact form | Keep the existing MongoDB endpoint | It works in production. |
| Guide | Allowlisted, validated tools. Rule-based first, language model when a key is present | Works with no key and no cost. The model can never call anything outside the list. |
| LangGraph | Not used unless guided tours outgrow a small state machine | The brief asks to avoid unnecessary frameworks. |
| Voice | Browser speech first. OpenAI Realtime once a key and spending limit exist | Free fallback, no surprise bills. |

## Stages 2 and 3: checks run

Production build, Chrome, at 1440, 820 and 390 px wide.

- No console errors, no sideways overflow, no touch target under 32 px.
- Every menu link lands on its section, including from a case study. Old addresses redirect.
- Opening: skippable by button or key, once per session. Measured from page start to fully gone: 2.2 s here, 3.7 s with the processor slowed four times. Not shown with reduced motion, without JavaScript, or on deep links.
- Maarg's held section steps 0 to 4 going down and back up again. On phones and with reduced motion it is an ordinary list.
- Not tested on a physical phone.

## Content audit

| Item | Source | State |
|---|---|---|
| B.Tech CSE (Honors), Data Science, 2024 to 2028, CGPA 9.1 | Résumé and old site | Verified |
| IIT Madras online B.S. | Résumé | Verified. Level and CGPA are not, so they are not shown |
| Maarg, Wanderly, AgriChain, GenSathi, Learning Hub, Campus Pocket | Repositories read | Verified against code |
| Three awards | Brief and old site | Owner's statement. Not on the résumé |
| Three leadership roles | Brief | Owner's statement. Not on the résumé |
| Java, C++, MySQL | Brief | Owner's statement. No public project found |
| Certifications, work experience | None found | Sections stay hidden until there is content |

## Needs the owner

Collected here as work proceeds, and handled at the end.

1. Reference photographs: none arrived with the brief. The character uses the portrait already on the site.
2. An up-to-date résumé.
3. Supabase project, for Stage 8.
4. OpenAI key with a spending limit, for Stage 7 voice.
5. Vercel sign-in, and approval to replace the live site.
