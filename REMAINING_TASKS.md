# What is left to do

State of 27 December 2026. This page lists every open task for the portfolio, in the order they should be done. What has
been built and tested so far is in [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md).

## Where the project stands

| Part | Where it is |
|---|---|
| The 3D room, Mini Harshith in it, the wall of projects, five case studies with drawings to explore, the guide | **Live** on [my-portifolio-six-tau.vercel.app](https://my-portifolio-six-tau.vercel.app/) (branch `main`) |
| His AI voice with moving lips, the question jar, the visitor count with its page in the admin, the privacy page | **Live** since 27 December 2026. Counting, the inbox and the admin begin to work once there is a database (task 8) |
| Three new admin pages: Messages, Mini Harshith (his looks) and Voice | Verified locally. Production connection pending |

See [the release report](FINAL_REPORT.md). The workflow and local evidence remain on this computer. Do not update main until the database is connected.

## The tasks

### 1. Finish the three new admin pages

The pages are written. What each one is meant to do:

- **Messages** shows the questions from the jar and the messages from the contact form. You can answer by email, put an answer on the site, mark a message as answered, or delete it. The menu shows how many are new.
- **Mini Harshith** changes his colours, hair, beard, clothes, face and size while you see him live. His round button on the site gets a new picture when you save.
- **Voice** chooses the AI voice and lets you listen to every line. It is also where your own trained voice goes in: download the words, record them, upload the files. The lips follow by themselves.

Left to do:

- [x] Look at all three on a computer and on a phone. The Voice page was wider than a phone. It fits now, and a test watches all pages of the admin for this.
- [x] Mini Harshith: when he sits, for example with his laptop, the lower edge of the picture cuts off his feet.
- [x] Messages: on phones, "Delete" slips onto a line of its own.
- [x] Try each page in a real browser from start to end: answer and delete a message, change his jacket and see it on the site, upload a recording and hear it on the site.
- [x] Write those tries down as automatic tests, next to the others in `Frontend/tests/studio`.
- [x] Explain in `README.md` and `voice/README.md` how to change the voice in the admin.

### 2. Build the 20-point check as a skill

A command called `site-check` that can be used on any website, for example `/site-check https://my-site.com`.

- [x] It opens every page of a site in Chrome, at seven widths from a small phone to a large screen.
- [x] It reports each of the 20 points as passed, failed, look by hand, or does not apply, with a picture or the address as proof.
- [x] It never sends a real message or form on a live site.
- [x] It is tested on pages that have every fault on purpose, so that we know it finds them.
- [x] It is kept in this repository under `.claude/skills/site-check`, and in your personal skills folder so that it works in every project.

### 3. Run the check on this site and fix what it finds

The first scan covered 35 addresses. The final scan covered 44 at seven widths. The [report](FINAL_REPORT.md) supersedes the original baseline below.

| Point | Original baseline |
|---|---|
| 1. No sideways scrolling | None at 360, 390 and 1440 pixels, and none in the admin at 320, 390 and 768. Other widths are open |
| 2. Broken links | Not checked as a whole |
| 3. Mobile menu | Built |
| 4. Favicon | Built, but the file `favicon.ico` that some browsers ask for is missing |
| 5. Page titles | Built |
| 6. Meta descriptions | Built |
| 7. Footer links | Built, not checked one by one |
| 8. Custom 404 page | Built |
| 9. Copyright year | Set when the site is built. After New Year it stays the old one until the next update, so this **needs a fix** |
| 10. Compressed images | Modern formats are used. Sizes are not measured |
| 11. Working buttons | Many are covered by tests, not all |
| 12. Success messages | Built for the contact form and the jar |
| 13. Error messages | Built for the contact form and the jar |
| 14. No placeholder text | None found in the code |
| 15. No unused navigation | Not checked |
| 16. Nothing sticks out on phones | Nothing at 360 and 390 pixels. Smaller and larger phones are open |
| 17. Clickable logo | Built |
| 18. Clickable phone number | Does not apply, because the site shows no phone number |
| 19. Clickable email | Built |
| 20. Every page fits phones | See task 4 |

### 4. Phones

Seen so far, still to be corrected:

- [x] The round "Ask me" button covers part of the "Résumé" button, some text at the lower right, and the lower corner of the question sheet.
- [x] With a phone held sideways, the words cover most of the jar and of the room.
- [x] On very small phones his captions lie over the headline of the contact section.
- [x] On slow phones the 3D room takes long to appear. He and the room should wake up later or be lighter there.
- [x] Look again at the footer, which has a darker ground now so that it can be read over the room.
- [x] In low windows on a laptop, the "Ask me" button lies over the end of a hint next to the jar.
- [x] Without 3D, one half of the window is only dark. A still picture of the room should stand there.

### 5. Deep dives for the smaller projects

Maarg, Wanderly, AgriChain, GenSathi and the Learning Hub have a full page each: problem, solution, technology, challenges and an interactive architecture drawing. Knowledge Assistant, Campus Pocket and Campus Vehicle now have standalone studies.

- [x] Read their code, and write a page for each one whose code shows enough. Nothing may be claimed that the code does not show.

### 6. Speed, safety and credits

- [x] Measure Lighthouse and frame rates again. The last numbers are from before the 3D room.
- [x] Add the security headers that browsers understand, and check that everything still works with them.
- [ ] Enable the local workflow on GitHub. The current login lacks workflow scope. The local scan found no common secret patterns.
- [ ] Check the whole site with the keyboard alone, with a screen reader's view of the page, and with reduced motion.
- [x] Write one list of credits for the free 3D models, textures, fonts and the AI voice.
- [x] Clean up styles that nothing uses any more.

### 7. Three review rounds

One round each for the looks, the experience, and the technology. In every round: take pictures of all pages, name the five weakest things, fix them, and take the pictures again.

### 8. Connect the real services

The migration is applied. The real database passed a transactional test of the visit and question functions. Continue from the account step in [README.md](README.md).

- [x] Create the free Mumbai project and apply the Studio migration.
- [ ] Create and verify the owner login, grant owner rights, disable sign-ups and configure Vercel. Until then the live site has no admin, no visitor count and no inbox, and the forms open the visitor's own mail app.
- [x] Put the finished parts live. Done on 27 December 2026. Later work goes live only after another yes.
- [ ] Try everything once on the real site: a visit is counted, a question arrives, a change is published.

### 9. Final report

What was built and kept, how to use the admin, how to change the voice and the projects, measured speed, known limits, and the last pictures.

## What only you can do

1. Confirm the owner login and Vercel access. Keep passwords and private keys out of chat.
2. **Choose his voice by ear**: Fenrir, George or Omega. I can measure them but not hear them. Later, send your trained voice.
3. **OpenAI key with a spending limit**, if the guide should answer harder questions and take live voice calls. Without it he answers from his own rules.
4. **An up-to-date résumé**, and any certificates, event photos or work experience you want to show.
5. **Read the texts**: About, the case studies, what he says, the question jar and the privacy page.
6. **Try it on a real phone** and with a real microphone. Both were only simulated.

## How to go on

In the same conversation, write: **"Continue with REMAINING_TASKS.md, starting at the first open task."**

In a new conversation, or with another assistant, open this repository and paste:

> Work on the branch `feat/workspace`. Read REMAINING_TASKS.md, DEVELOPMENT_STATUS.md, WORKSPACE_PLAN.md and Frontend/AGENTS.md first. Do the open tasks in REMAINING_TASKS.md in order. I cannot code, so decide technical matters yourself. After every task, run the tests, tick it off in REMAINING_TASKS.md, update DEVELOPMENT_STATUS.md, commit, and push to `feat/workspace`. Do not touch `main`, which is the live site, without asking me.

For a developer, from the folder `Frontend`:

| Command | What it does |
|---|---|
| `npm install` | Installs what the site needs |
| `npm run dev` | The site, on port 3000 |
| `npm run studio` | The site with the admin and a stand-in database, on port 4320 |
| `npx vitest run` | Unit tests |
| `npx playwright test` | Browser tests. They need a production build first: `npm run build` |

## Rules that stay in force

- Mini Harshith, the owner's own cartoon, is the only character. No new or realistic person.
- The original photographs of the owner are never published or put into this repository.
- No invented awards, experience, numbers or test results. Planned things are shown as planned.
- No keys, passwords or secrets in the code.
- The live site changes only after the owner has said yes.
