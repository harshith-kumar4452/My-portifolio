# HARSHITH: development status

29 December 2026. Vercel deployed ef5c310 from main after the connected preview, GitHub Actions and local checks passed. Verified the live visitor count, jar submission and cleanup, restored content, public case studies, clock, theme persistence and signed-out Studio redirect. See [the release report](FINAL_REPORT.md).

Branch: `feat/workspace`. The live site is built from `main`. On 27 December 2026 the owner asked for everything finished so
far to go live: phases 1 to 4 below, with the guide. The site before that is kept on `backup/live-2026-11-27`. Later the same
day phases 5 to 6b went live too. The version between the two is kept on `backup/live-2026-12-27`.
A stage is marked **Done** only after its checks have been run. Anything unverified says so.

## The interactive workspace

The public site now offers a saved light or dark theme. The header clock shows local time, including on small screens where the 3D wall clock is out of view. GitHub Actions checks the site on software-rendered Chromium. See [the release report](FINAL_REPORT.md) for results and limitations.

The owner's brief of 25 December 2026. The plan is in [WORKSPACE_PLAN.md](WORKSPACE_PLAN.md). Every task that is still open is in
[REMAINING_TASKS.md](REMAINING_TASKS.md).

| Phase | Scope | State |
|---|---|---|
| 1 | Audit and plan | Done |
| 2 | Whole journey in simple shapes, with the projects gallery | Done |
| 3 | Room, light and Mini Harshith in it | Done |
| 4 | Case studies with interactive architecture | Done |
| 5 | Voice, lip sync, captions | Done |
| 5b | A box for questions: what a visitor writes becomes a paper and drops into a jar | Done |
| 6 | Visitors: counting, the owner's numbers, the public number, a privacy page | Done |
| 6b | Messages, avatar and voice in the Studio | Verified in Chrome with the local Studio database |
| 7 | Phones and speed, and the owner's 20 points as a repeatable check | 44 addresses at seven widths. See [report](FINAL_REPORT.md) for manual checks |
| 8 | Tests, three review rounds, report | Released. See the [report](FINAL_REPORT.md) for checks, retries and manual follow-up. |

### Phase 2: checks run

The home page is one walk through a room. Scrolling moves the camera, the time of day and the person; the words are ordinary
page text next to it. Room and person are still stand-ins in simple shapes.

- **Scenes**: opening, about, skills, education, leadership, results, projects, contact. Each holds still while its section is read and the way to the next is exactly one window long, so links and the menu land where they say.
- **Projects** hang on the long wall as large curved screens that slide past while the page scrolls, by drag, by button or by key. The wall takes the colour of the project, and each screen opens the case study.
- **Without 3D** (no WebGL, no JavaScript, reduced motion) the same page works as text and pictures. Reduced motion gets one still picture of the room for each scene.
- **The guide** and Mini Harshith work on top of it. While his window is open the picture is framed for the part above it, down to 640 px of window height.
- 300 unit tests, 46 browser tests of the site and 24 of the Studio pass. The walk was looked at in pictures at 1440, 1280, 1024, 960 and 390 px.
- Found and fixed on the way: the camera could jump at a section as tall as the window; scenes reached by a link stopped 67 px early; the page could be scrolled sideways; the guide covered the project buttons in low windows; the build depended on a font server.
- Taken out, because the room replaces them: the opening titles, the skills as balls to throw, and the physics engine behind them.
- Not checked: a physical phone.

### Phase 3: the room

The room is modelled and lit in Blender by the scripts in [`workspace/`](workspace/README.md). Its light is worked out once
and stored in five groups, so the evening can pass while the page is scrolled and the wall can take a project's colour.

- Looked at in all eight scenes at 1440 x 900 and 390 x 844.
- 3.2 MB for computers and 2.3 MB for phones, without him. It loads after the words of the page.
- Measured in Chrome on this laptop (Intel Iris Xe), development version, at 1440 x 900: 60 frames a second standing still and 57 while scrolling through the whole page. At phone size on the same laptop 60 and 59. One hitch of about 0.2 s on the way is still there.
- Not checked: a physical phone.

**Mini Harshith lives in it.** The brief asked for a realistic person. The owner decided on 27 December 2026 that his own
cartoon is the only character of the site, and the realistic one was taken out before it was ever published.

- He types with his back to the visitor, looks round and waves, gets up, walks or jogs to the next place, shows the shelf, the frames, the posters and the projects, and sits down again at the end.
- Five new movements, checked by numbers (his soles stay on the floor while he gets up, his hands reach the keys) and looked at frame by frame.
- He points at the thing itself: the whole arm is turned to it, with the arm on that side of him.
- There is one of him. When the guide is opened he leaves his chair, flies out of the room and lands on the guide's window.
- A soft light follows him, because his black clothes vanished in front of the dark walls.
- It costs 227 KB on computers and 146 KB on phones, the same file as the guide. The stand-in needed 797 KB of its own.
- 320 unit tests, 57 browser tests of the site and 26 of the Studio pass on the production build. While scrolling through the whole page at 1440 x 900: 57 frames a second on this laptop, with another test running beside it, and one hitch of 0.3 s.
- Twice, with two test browsers busy at the same time, the room had not appeared after 30 s. Graphics cards take a page's drawing surface away now and then, and the room then waited for an answer that could never come. It is now built again, up to three times. A test takes the surface away while the room is being built and once more afterwards.
- Once, he had not come onto the guide's window after 20 s. It could not be brought about again in 76 tries. Three weak points that fit were removed: the room and the guide fetched his model at the same time (it is now fetched once and shared), a failed start was final (it is now tried up to three times), and when no place was free he looked again only after scrolling. Which of them it was is not proven.
- Found and fixed on the way: he pointed with the wrong arm when he had not finished turning; he could land behind the guide's window; his empty chair went on turning; he went on waving in front of a headline when the page was scrolled at once; the guide's button covered the edge of "Résumé" on phones; Escape pressed in the very moment a case study appeared was lost.

### Phase 4: checks run

Maarg, Wanderly, AgriChain, GenSathi and the Learning Hub have a full case study each: overview, problem, solution, an
architecture drawing to explore, what it is built with, a working demo, what was hard, decisions, state, next steps and who made what.

- **Opened from the room**, a case study lies over it, and closing it leads back to exactly the same place. Opened by its address it is a page of its own. Both are the same page.
- **The drawings are drawn from data**, not pictures. Parts can be pressed, requests followed step by step, the drawing moved and enlarged, by mouse, finger or keyboard. Without JavaScript the drawing and every explanation are still there.
- **Only what is in the code** is drawn. What is planned looks different and says so: Maarg's Route Fusion and AgriChain's contract are written, but nothing calls them yet.
- **The guide** works inside a case study: he moves the page, marks the right heading and points at it.
- **The Studio** has a form for every text of a case study, and an editor for the drawing with a live preview. Looked at at 1440 and 390 px.
- 320 unit tests, 55 browser tests of the site and 26 of the Studio pass on the production build. No sideways scrolling and no page errors at 1440 x 900 and 390 x 844.
- Found and fixed on the way: after "Next project" and closing, the room came back at the wrong project; whoever arrived directly at a section after sunset got no room at all, because a picture for the sun's shadow was missing; AgriChain's text said more than its code does.
- Not checked: a physical phone, the hosted preview.

### Phase 5: his voice

He introduces every scene and every featured project in his own words, once somebody asks him to. The voice is made by a
computer (Kokoro, Apache 2.0), says so on the page, and will be replaced by the owner's own. How to do that is in
[`voice/README.md`](voice/README.md).

- **Nothing starts by itself.** An invitation in the first scene, a button in the menu and "Listen" in the case studies start him. Before that, no sound, script or file of his voice is fetched.
- **One voice at a time.** A new line starts only after the last one has faded, by the clock of the sound itself. When the visitor scrolls on he stops, and speaks again once the page has been still for half a second. Each scene is introduced once. He is quiet while the guide, the cube, a video or another tab has the visitor's attention, and when somebody begins to write.
- **Pause, go on, skip, say it again, mute, captions, stop**, by mouse, finger or keyboard. The choice of sound and captions is remembered on the device. He never talks again by himself on the next visit.
- **His mouth follows the sounds.** Each recording comes with the moment of every word and every sound of the mouth. Measured against the recordings, the mouth is between 10 ms early and 20 ms late. In a film of 57 pictures a second his lips close on every m, b and p.
- **13 lines in three voices** (Fenrir, George, Omega), 39 files. A speech recogniser wrote down what it heard: 4.0 % of Fenrir's words and 4.8 % of George's were not recognised, nearly all of them names.
- **Without sound**, without the 3D room, with reduced motion or when a file is missing, the captions carry the line.
- 357 unit tests. 16 browser tests of the voice, among them a check at five window sizes that no word of the page lies under his captions on computers.
- Found and fixed on the way: a sleeping sound device needs up to 3.5 s on this laptop before anything can be heard, and he claimed to be speaking meanwhile; after a pause of more than four seconds he could not go on; after a while without a word he came back with captions only; "Listen" stopped at once in a case study that was opened by its address; whoever pressed the invitation with the keyboard lost their place.
- Not checked: how natural the voices sound to a person (they were only measured), a physical phone, wireless headphones.

### Phase 5b: the jar of questions

Between the projects and the contact form stands a glass jar. Whoever writes a question sees the sheet leave the page, fold
itself twice and drop into it.

- **Seven papers are in it from the start**, one for each question that already has an answer in the guide's texts. "Pull one out" opens one on the page, "Put it back" returns it.
- **Nothing is lost.** The paper falls only once the server has said that the question is kept. Otherwise it comes back, unfolds, and the words are still there, with the way by e-mail next to them.
- **Kept privately.** Questions and contact messages go into one inbox that only the owner can read. Visitors get a number and nothing else. Limits: 6 questions and 5 messages an hour for one visitor, 400 a day for everybody, and a hidden field that catches simple robots.
- **Without a database**, as on the live site until the owner connects one, the visitor's mail app opens with the question in it, and the page says so before. The contact form does the same instead of failing.
- **Without 3D, movement or JavaScript** the same form works. So does the keyboard alone.
- **The guide** offers "Write it down for the jar" when he cannot answer a question about Harshith. It is then on the paper, and goes no further until the visitor drops it.
- Two new spoken lines in all three voices: the invitation, and a thank you after a paper has landed.
- Found and fixed on the way: pressed in the same moment as another scroll, the page stopped in the section before; his captions covered his face on phones, so the camera now steps back while he talks.
- Also found: on a server that had been running for a quarter of an hour, a change published in the Studio did not always show on the site. Next compares the wall clock with the running clock of its process, and the two drift apart on a computer that keeps correcting its time. The local Studio now keeps them together (`supabase/local/clock.mjs`). Proven with a clock two seconds behind: the same three tests fail without it and pass with it. Vercel has a store of its own and does not use this comparison.
- **Tests:** 387 unit tests. In Chrome, on a production build: 8 for the jar, 29 exploring, 11 guide, 11 character, 16 narration, 6 voice call, 2 pages, 29 in the Studio. Seven of these failed in the full run and passed when repeated: six because of the clock above, and one voice call that took longer than 20 seconds to connect while a second test browser was running.
- Not checked: a real database (only the stand-in), a physical phone. On a phone held sideways the words cover most of the jar.

### Phase 6: visitors

The Studio shows how many people came to the site, for today, 7, 30 or 90 days, 12 months or any other dates.

- **What the owner sees**: all visitors so far, new and returning ones, visits, pages, time per visit, case studies opened, résumé opened, questions and messages, each compared with the same number of days before. A chart by day, week or month, and the same numbers as a table. For every project how many saw it, opened it, used its drawing, its demo, its live site and its code. Sections, pages, sources, devices, browsers, countries, links, and what was done with Mini Harshith.
- **What a visitor sees**: "1,204 visitors so far" in the footer, once there are 100. The number comes from the database and is at most a minute old. The owner chooses "always", "from 100" or "never".
- **Nobody is identified.** No cookie, no address, no number for a person. The privacy page at `/privacy` says what is counted and kept, and changes with what is switched on.
- **How different people are counted without knowing them** is described in the plan. It was checked against a simulated 300 people over 120 days: for every stretch of days tried, the formula gives exactly the number of different people, also when counting began after some of them had already been there.
- **Not counted**: robots, the owner, test versions, and browsers that send Do Not Track or Global Privacy Control. One address can report 40 visits an hour at most.
- **If the counting fails**, or the database does, the page does not notice.
- Tests: the counting rules, the endpoint, the database functions and the whole way through a browser, from a visit to the number in the Studio. All 431 unit tests pass, and all 114 browser tests on a production build. One of those, a guide test, failed once in the full run because it measured a project's words while the camera was still on its way. It passes alone, and now waits for the camera.
- Found and fixed on the way: a page fetched in advance counted before anybody saw it; the footer's number could never appear, because an empty hidden element is never "in sight"; people whose last visit was before the counting began were missing from the sum.
- Not checked: a real Supabase project, the country (only the hosting service knows it, so it is tested with made-up requests).

### Phase 6b historical baseline before the three workflow tests

Three more pages in the Studio. What is still open is in [REMAINING_TASKS.md](REMAINING_TASKS.md), task 1.

- **Messages** lists what visitors wrote, with a reply by email, an answer on the site, and delete. The menu shows how many are new.
- **Mini Harshith** is an editor for his looks with a live view of him. Saving makes a new picture for his round button.
- **Voice** has the three AI voices to listen to, every line he says, and the place for the owner's own recordings.
- Looked at at 1440 and 390 px. All pages of the Studio were measured at 320, 360, 390 and 768 px, and none is wider than the window.
- All 440 unit tests pass, and all 116 browser tests on a production build. The browser tests cover that these three pages fit a phone and that nobody gets in without signing in. **They do not yet cover what the pages do**: sending, saving and uploading there was only tested in parts, by unit tests.
- Found and fixed on the way: the Voice page brought code into the browser that belongs on the server, and did not open; it was up to 113 px too wide on phones; the admin did not work with the development server; publishing could mark words as live that were typed while it was saving.

## Portfolio 2.0, the design before it

Complete on `feat/portfolio-2`, which stays as the backup. Its content, guide and Studio are the ground the workspace stands on.

| Stage | Scope | State |
|---|---|---|
| 1 | Discovery and architecture | Done |
| 2 | Design system and responsive foundation | Done |
| 3 | Cinematic opening and scrolling | Done |
| 4 | Mini Harshith, made in Blender | Done, and since replaced by the owner's own character |
| 5 | Character behaviour on the site | Done |
| 6 | Interactive skills and project pages | Done |
| 7 | AI portfolio guide (text and voice) | Done. The two paid OpenAI services are written and tested against a stand-in, not yet against OpenAI |
| 8 | Portfolio Studio (`/admin`) and database | Done, except the avatar editor. Tested against a stand-in for Supabase, not yet against a real project |
| 9 | Security, performance, accessibility, release | Moved into the last phase of the new brief below |

The written brief ends partway through Stage 5. Stages 5 to 9 are derived from its sections 9 to 23.

**New direction, 25 December 2026.** The owner's new brief turns the site into an interactive 3D workspace with a realistic
avatar, narration, technical case studies and visitor analytics. It is built on a branch of its own, on top of the content,
guide and Studio made here.

## Stage 1: decisions

| Topic | Decision | Why |
|---|---|---|
| Framework | Keep Next.js, React and TypeScript in `Frontend/` | Already deployed. Gives project routes, server endpoints and `/admin` without a second app. |
| Motion | GSAP with ScrollTrigger, and Lenis | One scroll system. No second animation library. |
| 3D | Three.js everywhere, and Rapier physics for the skills | React Three Fiber was built in and then taken out: one mesh and three lights did not need a second React renderer. It cost 400 KB of script and about 160 ms to start. |
| Character | The owner's own Mini Harshith design, rebuilt in named pieces by Python scripts in Blender 5.3 | The website can recolour each part and change what he wears. Repeatable, and works on a laptop without a graphics card. |
| Content | One published-content module with one zod schema, read by pages, guide and (Stage 8) the studio | The guide cannot drift from the site. |
| Database | Supabase (Postgres, Auth, Storage) with row level security | As briefed. The site falls back to bundled content when it is not configured. |
| Contact form | Into the Studio's inbox. MongoDB still works for whoever has set it up | One place for the owner to read everything. |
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

The first character was modelled here from the portrait on the site. The owner then supplied his own, and that is the one
on the site now. Source, rebuild steps and reference sheets are in [`character/`](character/README.md).

- The design is ported number for number: shapes, proportions, colours and 26 face shapes. It is split into named pieces with one material for each colour, 34 in all, so that it can be dressed and recoloured.
- The movements are new. In the supplied ones the feet slid, the ball's timing was off and one arm crossed the face in flight. There are 31, up from 23: nodding, shaking his head, clapping, reading, listening to music, juggling lights, checking his watch and napping are the additions.
- Compared by eye with the owner's renders from the front, three-quarter, side and back. All 31 movements looked at frame by frame, with close-ups of the hands; ten faces and five outfits looked at with the site's own drawing code.
- 215 KB for computers and 136 KB for phones, both smaller than before. The files are stored packed, because Vercel does not compress 3D models itself. No photograph is stored in the repository's character folder or in the models.
- Old and new compared side by side on the same computer: the new one loads as fast or faster (about 0.4 s) and a frame costs 2.5 ms instead of 1.9 ms, still 60 a second at 1440 px. It is drawn in 41 parts instead of 15, the price of being able to recolour each one.
- Tests open both model files and check that every piece, colour, face and movement the site or the avatar editor uses is in them.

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
- 208 unit and 41 browser tests pass, among them: the example in the brief, a tour that waits when the visitor scrolls, keyboard only, phone, reduced motion, no 3D, a blocked microphone, and a live call with a second endpoint in place of OpenAI, checking that the microphone closes with it.
- Not checked: real OpenAI answers, a real voice call, a physical phone, a real microphone.

## Stage 8: checks run

The Studio edits everything on the site: profile, projects, skills, achievements, résumé, files, the guide, sections and
colour. Draft, preview, check, publish, history and restore. Visitors and the guide read the same published version.

- **Who gets in.** One owner, checked by the server for every page and every action, and again by the database's own rules. Tried as nobody, as someone else with a valid account, with a stolen preview cookie and with an altered session: 18 tests go through every action. Eight wrong passwords in 15 minutes close the door for a while.
- **The database** runs its real migration in the tests, on Postgres inside Node. Its tables cannot be reached from outside at all; the functions that can be called give drafts, files and counts to the owner only.
- **Files** go straight from the browser to private storage. The server then reads the first bytes, throws away anything that is not what it claims, and copies a file to the public side only when it is published. Pictures are made smaller, and what a camera writes into them, such as the place, is left behind.
- **Counts** say how often something was opened, never by whom. No cookie, no address, nothing that was typed.
- 269 unit tests, 41 browser tests of the site and 24 of the Studio pass, on desktop and at 390 px.
- Found and fixed on the way: pages could be drawn twice for slow visitors (19 of 36 cold previews before, 0 of 40 after); text typed before the Studio had loaded could be lost; saving while the preview was loading left it empty; the same question could be under two approved answers.
- Not checked: a real Supabase project, a physical phone.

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

The list is in [REMAINING_TASKS.md](REMAINING_TASKS.md), under "What only you can do".

## Release candidate on feat/workspace

- Task 1. Frame seated poses, pair inbox actions and verify three Studio workflows in Chrome

- Task 2. Add reusable Chrome site-check and verify 20 seeded faults and blocked submission

- Task 3. Refresh the copyright year, supply favicon.ico and distinguish fragment links after 245 Chrome captures

- Task 4. Reserve header space for the guide, improve small screens and provide a room still, 10 Chrome checks passed

- Task 5. Publishable standalone studies for Knowledge Assistant, Campus Pocket and Campus Vehicle with source-linked drawings and Chrome coverage

- Task 6. Enabled GitHub Actions for Gitleaks, unit tests and browser tests. Added browser policies, credits and keyboard review captures. Lighthouse mobile 75 96 100 100, scrolling 57 and 60 fps

- Task 7. Three review rounds, 15 changes, 280 screenshots and keyboard traversal across 35 routes.
- Task 8. Verified the Mumbai migration, disabled public signup, granted the confirmed account owner access, and configured Production and the workspace branch preview. A preview question reached the inbox exactly once. Its row and count were removed.
- Caption timing. Update the sentence and highlighted words together from the playback clock and resync after the room renders. Four consecutive Chrome timing runs passed the original 150 ms tolerance.
- Task 9. See [the release report](FINAL_REPORT.md) for evidence, limits, screenshots and instructions.
- Owner verification. The replacement Supabase user signed in. Preview draft, publish and History recovery passed. The restored version matched the original in the database. The keyboard fix passed four focused runs and all 127 local Chrome tests passed without retries.
- Follow-up. WebP content and uploads, legacy image redirects, room resolution recovery and a live local clock. Production build and 450 unit tests passed. Site-check found zero automated failures across 308 page and width combinations.
