# The interactive workspace: plan

Written 25 December 2026, before building. Branch: `feat/workspace`. The design before it stays complete on
`feat/portfolio-2`, and the live site stays on `main` until the owner approves.

## The idea

One evening in Harshith's studio. The visitor arrives in the last sunlight, while he is typing. He notices them, gets up,
walks over and shows them round. While they look, the sun goes down. By the end it is night, the desk lamp is on, and he is
back at his desk: "Have an idea? Let's build it."

So the page has one thing that moves everything: time. Scrolling walks the camera through one room and turns the light from
late sun to lamplight. Nothing cuts, nothing teleports.

## The journey

| Scene | Section | Where the camera is | What he does | What the page says |
|---|---|---|---|---|
| 1 | Home | Wide, behind his shoulder, slowly closer | Types, two screens of real code | Who he is, in one sentence |
| 2 | About | Middle of the room | Notices the visitor, turns, stands up, walks over | How he works |
| 3 | Technologies | Along the shelf wall | Shows the shelf, looks at what he names | Six groups, each an object with real skills on it: books are languages, a layered network is AI, disks are databases |
| 4 | Education | The cabinet corner | Stands beside it | Two plaques |
| 5 | Experience, leadership, achievements | The same corner, closer | Points at the passes on the rail | Only what is confirmed |
| 6 | Projects | The projects wall | Stands at the side and introduces each one | The gallery, see below |
| 7 | Questions | The round table by the window, city lights behind it | Stands beside a glass jar and points at it | A sheet to write on: what is written folds itself up and drops into the jar |
| 8 | Contact | Back at the desk, night | Sits down again, faces the visitor | Links and the form |

Sections can still be reordered or hidden in the Studio: each has its own place in the room, and the walk simply visits
those that are shown.

## The projects gallery

Asked for by the owner: like the one on guiferreira.com, on the main page. Large tilted screens slide sideways while the page
scrolls, curved around the one in the middle. Outlined numbers stand behind them, everything but the middle one is dimmed,
and a line at the bottom counts along. The colour change is done with light: lamps along the wall take the project's colour,
so the whole room changes with it. Every screen opens its full case study over the room and closes back to the same spot.

## The jar of questions

Asked for by the owner on 27 December 2026, after the "drop an idea" box on nitishfounderlabs.com: whoever writes something
sees it become a paper, and the paper falls into a jar.

- The sheet on the page and the sheet in the room are the same sheet: it leaves the page where it lies, folds twice, flies
  over the jar and falls in only when the server has said that the question is safe. If something goes wrong it comes back,
  unfolds, and the words are still there.
- The jar starts with one paper for each question that already has an answer. Anyone may pull one out, read it and put it
  back. Every question from a visitor adds one, and only the real number is ever said.
- What a visitor writes is folded shut. Nobody but the owner can read it.
- Without a database it goes to the visitor's own mail app, and the page says so before.
- When Mini Harshith cannot answer something, he offers to write it down, and it is on the paper when the visitor gets there.
- Without the room, with reduced motion or without JavaScript it is an ordinary form with the same answer.

## The person

- **He is Mini Harshith, the owner's own cartoon, and there is no other character on the site.** The brief asked for a
  realistic person first; the owner decided against that on 27 December 2026. The room around him stays realistic.
- He is the same file as the guide, so he is fetched once, and one set of settings changes his clothes, hair and colours
  everywhere.
- He has goals, not a film: each scene names a place and a task, and he gets there himself, at walking pace, from wherever he
  is. That way scrolling fast, back, or jumping by the menu always looks natural.
- His movements for the room are written in [`character/clips.py`](character/clips.py): typing, sitting, getting up,
  sitting down, a long stride. Where he looks and what he points at is worked out while the page runs. His mouth follows the
  exact sound times reported by the voice model.
- There is only ever one of him. Whoever asks for the guide sees him leave his chair, fly out of the room and land on the
  guide's window. The chair stays empty until he is back.
- A figurine of him and the Rubik's cube are on the desk.

## The voice

Kokoro (Apache 2.0) runs on the owner's computer and makes every narration in advance, as sound plus mouth timing. No cost, no key, no
waiting. A small settings file names provider, voice and speed, so another provider or his own trained voice can take over
without touching the site. One narrator, one queue: a new scene fades the old sentence out, so two can never overlap. Nothing
plays until the visitor chooses sound. Captions always work.

## Case studies

Same addresses as now. Added to each: who it is for, the technologies by area, his own part, and an interactive diagram of
how it is really built, read from the repositories. Components can be clicked, requests can be followed step by step, and
nothing is drawn that is not in the code. All of it can be edited in the Studio.

## Visitors

The owner sees how many people came, how many of them came back, how long they stayed, where they came from, what they read
and how far they went with each project, for any stretch of days.

- **No cookie and no identifier.** The browser remembers the day of its last visit and what was already counted in this one. It sends "new", or how many days ago it was here. That is enough to count different people: in the days from A to B, everybody counts on the first day they came, and that is the day whose gap reaches back behind A.
- **A visit** ends after 30 minutes without a sign of life. Days are those of Hyderabad.
- **Every fact has its own total.** The database keeps "27 December, India: 12" and "27 December, Chrome: 31", never which visitor was both.
- **Not counted:** robots, the owner, test versions, browsers that ask not to be tracked, and browsers that keep nothing.
- **If counting fails, the page never notices.** It sends its totals on the side and does not wait for an answer.
- **The public number** stands in the footer once there have been 100 visitors. The owner can show it from the first one, or never.
- `?from=name` at the end of an address names the place a link was put, such as `?from=resume`.

## Kept, changed, removed

- Kept: all content and its single source, the Studio, the guide, the case study addresses, the résumé, the contact form and
  its database, search and sharing texts, the working demos, the cube.
- Changed: the home page, the look, the type (Hubot Sans for headlines, Mona Sans for text), the colours of the brief.
- Removed from the home page: the bouncing skill balls, and Mini Harshith walking over the page. He lives in the room now.

## How it is built

- Next.js, React, TypeScript, Tailwind, GSAP with ScrollTrigger and Lenis, as before. The room is plain Three.js in
  `src/workspace/`, one drawing surface behind ordinary, readable HTML.
- The room is built by scripts in Blender from Poly Haven models and materials (CC0) and own models. Its light is calculated
  once and stored in three layers: sun and sky, lamps, coloured wall. The page only mixes them, which is cheap and looks real.
- Without WebGL, with reduced motion, or on a weak phone, each scene is a still picture of the same room. Without JavaScript,
  the page is complete text.
- Goals, to be measured and not claimed: first text in under 2.5 s on a mid-range phone, 60 frames a second on this laptop,
  room and person under 6 MB together, nothing drawn while the tab is hidden.

## Order of work

1. This plan. 2. The whole journey in simple shapes, with the gallery. 3. Room and light, then the person. 4. Case studies and diagrams.
5. Voice, then the jar of questions. 6. Visitors and the Studio. 7. Phones and speed, with the owner's 20 points as a check that can be
repeated on any site. 8. Tests, three review rounds, report. Every step is pushed when its checks pass.
