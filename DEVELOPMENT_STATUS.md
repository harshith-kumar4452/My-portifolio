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
| 6 | Interactive skills and project pages | Done |
| 7 | AI portfolio guide (text and voice) | Done. The two paid OpenAI services are written and tested against a stand-in, not yet against OpenAI |
| 8 | Portfolio Studio (`/admin`) and database | Not started |
| 9 | Security, performance, accessibility, release | Not started |

The written brief ends partway through Stage 5. Stages 5 to 9 are derived from its sections 9 to 23.

## Stage 1: decisions

| Topic | Decision | Why |
|---|---|---|
| Framework | Keep Next.js, React and TypeScript in `Frontend/` | Already deployed. Gives project routes, server endpoints and `/admin` without a second app. |
| Motion | GSAP with ScrollTrigger, and Lenis | One scroll system. No second animation library. |
| 3D | Three.js everywhere, and Rapier physics for the skills | React Three Fiber was built in and then taken out: one mesh and three lights did not need a second React renderer. It cost 400 KB of script and about 160 ms to start. |
| Character | Built by Python scripts in Blender 5.3, exported to GLB | Repeatable, editable, and works on a laptop without a graphics card. |
| Content | One published-content module with one zod schema, read by pages, guide and (Stage 8) the studio | The guide cannot drift from the site. |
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
- 270 KB for computers and 155 KB for phones. The files are stored packed, because Vercel does not compress 3D models itself. No photograph is stored in the repository's character folder or in the models.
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

## Stage 6: checks run

**Skills.** 36 technologies as balls that fall, collide, can be thrown, and line up by group. Choosing one shows what it is, where it was used and what it goes with. A skill with no public project says so.

- The physics runs without a screen, so it is tested on its own (9 tests): balls stay inside, line up on their names, never get stuck behind one another, come to rest, survive a change of window size.
- The engine (583 KB sent) is fetched only on large screens, only as the section comes near. Phones, slow connections and data saving get a plain list and a button to ask for 3D. Reduced motion gets the list. If the engine fails to load, the list takes over.
- Setting it up blocked the page for about 1,040 ms in five pieces at first, and now for one piece of 63 ms. Once the balls settle, nothing is drawn.
- 60 frames a second at 1440 px while balls are thrown. Checked at 360, 390, 820, 1024 and 1440 px: no skill's details touch the pile.

**Projects.** `/projects` lists everything with filters for type and technology that live in the address. Four case studies cover problem, approach, features, architecture, a working demo, decisions, difficulties, current state and next steps.

- Each demo runs the project's own logic: Maarg's delay formula, GenSathi's duplicate check by distance, AgriChain's record fingerprint, Wanderly's guide without its language model. 10 unit tests.
- Every claim was checked against the repositories. Weak points are stated on the page, such as Maarg's risk model being a weak predictor so far.
- 38 unit and 24 browser tests pass. No console errors, broken pictures or sideways overflow at 360, 390 and 1440 px.
- Not tested on a physical phone.

## Stage 7: checks run

Mini Harshith answers questions, moves the page and points. He is a labelled AI guide, not Harshith.

- **What he knows** is the published content and nothing else, read from the same source as the pages. He says so when something is not on the site. The owner's private settings are not sent to the browser.
- **What he can do** is a list of 13 actions. Every argument is checked against the content, whoever asks: the rules, the language model or the voice model. There is no action that changes, deletes or signs in.
- **Without a key** he works by rules and the browser's own voice, for free. 85 tests cover questions, follow-ups, orders, misspellings, tricks and questions with no answer.
- **With a key**, questions the rules are unsure of go to a language model on the server. An answer with a number, address or claim that is not on the site is thrown out. Voice calls go straight from the browser to OpenAI; the key never leaves the server.
- **Limits**: 12 questions in 10 minutes and 60 a day per visitor, 600 a day for the site; 3 calls in 10 minutes and 8 a day per visitor, 25 a day for the site; four minutes a call, ended early after 45 quiet seconds. Until Stage 8 each server counts for itself, so the budget set at OpenAI is the only hard stop.
- **Privacy**: a note says where the sound goes before the microphone is opened, once for each service. Nothing said or typed is stored or logged here.
- 189 unit and 41 browser tests pass, among them: the example in the brief, a tour that waits when the visitor scrolls, keyboard only, phone, reduced motion, no 3D, a blocked microphone, and a live call with a second endpoint in place of OpenAI, checking that the microphone closes with it.
- Not checked: real OpenAI answers, a real voice call, a physical phone, a real microphone.

## Content audit

| Item | Source | State |
|---|---|---|
| B.Tech CSE (Honors), Data Science, 2024 to 2028, CGPA 9.1 | Résumé and old site | Verified |
| IIT Madras online B.S. | Résumé | Verified. Level and CGPA are not, so they are not shown |
| Maarg, Wanderly, AgriChain, GenSathi, Learning Hub, Campus Pocket, Campus Vehicle, Knowledge Assistant | Repositories read | Verified against code |
| Three awards | Brief and old site | Owner's statement. Not on the résumé |
| Three leadership roles | Brief | Owner's statement. Not on the résumé |
| Java, C, C++, MySQL, Docker, XGBoost, LightGBM | Brief | Owner's statement. No public project found, and the site says so |
| Certifications, work experience | None found | Sections stay hidden until there is content |

## Needs the owner

Collected here as work proceeds, and handled at the end.

1. Reference photographs: none arrived with the brief. The character uses the portrait already on the site.
2. An up-to-date résumé.
3. Supabase project, for Stage 8.
4. OpenAI key with a spending limit, for Stage 7 voice.
5. Vercel sign-in, and approval to replace the live site.
