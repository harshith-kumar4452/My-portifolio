# HARSHITH: development status

Branch: `feat/portfolio-2`. The live site is built from `main` and is not touched until the owner approves.
A stage is marked **Done** only after its checks have been run. Anything unverified says so.

| Stage | Scope | State |
|---|---|---|
| 1 | Discovery and architecture | Done |
| 2 | Design system and responsive foundation | Done |
| 3 | Cinematic opening and scrolling | Done |
| 4 | Mini Harshith, made in Blender | Done |
| 5 | Character behaviour on the site | Done |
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

## Stage 4: checks run

Source, rebuild steps and reference sheets are in [`character/`](character/README.md).

- Looked at from the front, three-quarter, side and back; eight expressions; all 23 movements frame by frame; close-ups of the hands.
- Both models load on the site with their joints, movements and face shapes intact. Blinking and lip shapes seen working in the browser.
- 278 KB for computers and 161 KB for phones, as sent. No photograph is stored in the repository's character folder or in the models.
- Likeness was matched to the one portrait available. The reference sheets are renders of the model, not separate concept drawings.

## Stage 5: checks run

- A state machine with 13 moods decides what he does, on the visitor's device, with no network calls. 12 unit tests cover choice, repetition, pauses and who may interrupt whom.
- Browser tests on desktop, tablet and phone sizes: wherever he stops, no word, link or button is behind him, and nothing is blocked. On crowded phone screens he waits out of sight.
- Watched on the page: flying in, landing, waving, walking, dribbling, kicking, juggling, dancing, jumping, working on a laptop, sitting on the edge of a picture, pointing, thumbs-up.
- Can be greeted, dragged, kept still, hidden for good and brought back. With reduced motion or without 3D he is a picture and no model is downloaded.
- 60 frames a second at 1440 px while playing and while scrolling. On a phone-sized screen with the processor slowed four times, 35 while playing; scrolling is 29 with him and 27 without, so the page and not the character sets that pace.
- Waiting for every shader before the first frame cut the longest freeze while he loads from 1,055 ms to 167 ms.
- Found and fixed on the way: the redirect for old case-study addresses also caught the picture files in `public/work`. Now tested.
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
