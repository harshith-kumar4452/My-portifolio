# Portfolio release report

**Live on 29 December 2026** at [my-portifolio-six-tau.vercel.app](https://my-portifolio-six-tau.vercel.app/). Vercel launched [commit ef5c310](https://github.com/harshith-kumar4452/My-portifolio/commit/ef5c3101524a99ff66d66e656b594195643501de) from `main`. [Open Studio](https://my-portifolio-six-tau.vercel.app/admin). Enter the password for the existing owner account. A preview login only applies to that preview address.

The connected preview passed the owner checks. All eight [GitHub Actions jobs](https://github.com/harshith-kumar4452/My-portifolio/actions/runs/52452014137) passed for release candidate `ef5c310`. The six browser groups ran 128 checks. Of these, 122 passed on the first attempt and six passed on retry. The retries involved the cube, Mini Harshith on a tablet and in the guide, and three caption layouts. The caption synchronisation check passed on its first attempt. These timing-sensitive interactions merit another look on physical devices.

## Studio

Sign in at `/admin`. **Save draft** keeps edits private. **Preview** checks them on the site. **Publish** updates the site and the guide together. **History** holds earlier versions.

- **Messages** collects contact notes and jar questions. Reply by email prepares a draft in your mail app. Answer it on the site copies the question into Guide. Remove identifying details, write an answer and publish. Mark it answered separately. Delete asks once more and removes the inbox copy. An already published answer must be removed in Guide.
- **Mini Harshith** updates the clothing, colours, face and body used in the room and guide. Movement and Face in the preview only affect the preview. Saving a changed look regenerates the button portrait. Both feet now fit in the laptop pose.
- **Voice** lets you compare Fenrir, George and Omega. The existing selection stays in place until you choose. Download the words, record those exact lines and use the named files for batch upload, or attach one recording next to its line. Listen before publishing. A wording change needs a matching recording. Keep the AI disclosure for generated voices. See [voice instructions](voice/README.md).
- **Projects** controls order, text, media, technology, architecture and links. Featured projects appear on the 3D wall. Standalone case studies have their own address without a place on the wall. Archive removes the project from public view.
- **Visits** shows aggregate totals when connected. The owner and visitors who opt out do not count.

## Theme and clock

Use the sun or moon beside the voice button to change the public site. Dark is the starting theme. Light mode uses ivory backgrounds, dark text, forest green controls and a lighter shade behind the words over the room. The choice stays in this browser when local storage is available. The photos, project drawings and 3D scene retain their colours.

The header shows the visitor’s local time in 24-hour format. It updates every second and resynchronises when the tab becomes visible. The 3D wall clock uses the same local time. With reduced motion its second hand is hidden and its other hands move once a minute. At narrow widths the wall can be out of view, so the digital display remains visible.

The theme and clock test checks time progression, agreement with the browser clock, saved preferences and the header at seven widths from 320 to 1440 pixels. See the [phone](release-pictures/light390.png) and [desktop](release-pictures/light1440.png) views in light mode.

## Pictures

The project screenshots, share card, room still and portraits use WebP. Existing JPEG links redirect. The Apple touch icon stays PNG and favicons retain SVG and ICO. Studio requires a WebP encoder for new picture uploads. Existing library items are unchanged.

The project wall uses the full bundled source files. The room recovers resolution after slow periods and keeps at least one pixel per CSS pixel. The clock reads the visitor’s device time. All three hands rotate around one spindle. Reduced motion updates by the minute and hides the second hand. The static fallback on devices without 3D is a photograph and cannot tell time.

## Content

The existing room, character, guide, privacy page and five featured studies remain. Three new pages use the same interactive architecture viewer. Each part links to the relevant file. These are code reviews. They make no claim about adoption or production results.

| Page | What to follow | Source |
| --- | --- | --- |
| /projects/knowledge-assistant | A question becomes a vector search, then a prompt and an answer returned with retrieved passages | [Pipeline](https://github.com/harshith-kumar4452/Build-with-Rag/blob/HEAD/app.py) and [retriever](https://github.com/harshith-kumar4452/Build-with-Rag/blob/HEAD/retrieval/retriever.py) |
| /projects/campus-pocket | A subject mark overrides a whole-day attendance mark | [Parent view](https://github.com/harshith-kumar4452/CampusPocket/blob/HEAD/app/%28parent%29/attendance.tsx) and [attendance hook](https://github.com/harshith-kumar4452/CampusPocket/blob/HEAD/src/hooks/useAttendance.ts) |
| /projects/campus-vehicle | A plate lookup precedes owner creation, pending registration and review | [Registration](https://github.com/harshith-kumar4452/Campus-Vehicle/blob/HEAD/src/components/RegistrationForm.tsx) and [dashboard](https://github.com/harshith-kumar4452/Campus-Vehicle/blob/HEAD/src/components/AdminDashboard.tsx) |

## Checks

The [site-check skill](.claude/skills/site-check/SKILL.md) runs in Chrome. Its intentionally broken fixture produced 20 failures and no submissions. The first scan mistook valid fragments for empty links. A regression test now covers that distinction. The final run captured 44 addresses including filter variations at 320, 360, 390, 430, 768, 1024 and 1440 pixels. It found no automatic failures. Manual items are separate below. No live contact form was submitted.

| Point | Evidence and limits |
| --- | --- |
| 1. Horizontal scroll | No document wider than the viewport |
| 2. Links | No failed local destinations in the crawl. 12 external destinations returned HTTP 200. LeetCode returned 403 to automation, so its profile still needs checking |
| 3. Mobile menu | Keyboard and resize regression covered by the Chrome suite |
| 4. Favicon | SVG plus a 48 px ICO built from the existing icon |
| 5. Titles | Nonempty on every scanned address |
| 6. Descriptions | Nonempty on every scanned address |
| 7. Footer | Local destinations checked. External status as in point 2. Mail links were not sent |
| 8. Missing page | A missing path returned 404 with the custom home link |
| 9. Year | Footer refreshes after hydration, every minute and when a tab becomes visible |
| 10. Images | Largest measured HTML image was 186,434 bytes. The CSS room still is 190,504 bytes. Neither measure includes the 3D bundle |
| 11. Buttons | Tested main flows. Exhaustive manual activation remains open |
| 12. Success | Local contact and jar submissions confirmed in Studio |
| 13. Errors | Local validation and failed jar storage preserve input |
| 14. Placeholder text | No matches for the skill’s common placeholder phrases |
| 15. Navigation | No empty navigation groups or dead placeholder links detected. Editorial usefulness is a human judgment |
| 16. Phone overflow | No visible protrusions detected by the geometry check |
| 17. Logo | Linked home |
| 18. Phone numbers | Not applicable |
| 19. Email | Visible addresses linked with mailto |
| 20. Phone fit | Desktop Chrome emulation and screenshots. A physical phone remains unverified |

## Review evidence

The third review captured these screens at 360 pixels wide. Studio shows sample data.

| Home | Messages | Mini Harshith | Voice |
| --- | --- | --- | --- |
| ![Home](release-pictures/home.webp) | ![Messages](release-pictures/admin-messages.webp) | ![Appearance](release-pictures/admin-avatar.webp) | ![Voice](release-pictures/admin-voice.webp) |

| Knowledge Assistant | Campus Pocket | Campus Vehicle |
| --- | --- | --- |
| ![Retrieval](release-pictures/projects-knowledge-assistant.webp) | ![Attendance](release-pictures/projects-campus-pocket.webp) | ![Vehicle registration](release-pictures/projects-campus-vehicle.webp) |

The full Chrome run before image conversion had 120 first-pass successes and four retries that passed. Two checks needed updates for the new phone header and moving project wall. Both passed on rerun. After conversion, 17 of 19 targeted checks passed initially. The voice test timed out waiting for playback and the invalid-picture test expected the previous wording. A separate six-test run passed both after the wording assertion was corrected. It also covered room resolution, the no-3D fallback, project navigation and legacy JPEG links. The final site-check results are in `Frontend/test-results-webp/index.html` locally.

Four sets of screenshots document three successive reviews. Each after set also serves as the following round’s before set. The local evidence is under `Frontend/test-results-review/{before,looks,experience,final}`. Each set covers public pages, the custom 404, sign-in, Studio sections and all eight project editors at 360 and 1280 px. These are viewport captures, with a reduced-motion accessibility snapshot and the first eight Tab stops for each route. They do not replace testing every control with an actual screen reader.

| Round | Five issues addressed |
| --- | --- |
| Appearance | Empty project headers now show the system components. Narrow headings balance across lines. Inactive skill groups have stronger contrast. The voice disclosure has room. Movement and expression selectors stack on small screens. |
| Experience | Escape restores menu focus. Leaving the menu or resizing closes it. Case chapter links move keyboard focus. Visible project actions match their accessible names. Studio distinguishes standalone projects. |
| Technology | Lighter devices defer room startup. Devices without a graphics budget skip retries. The avatar camera tracks changes in floor position. Message filtering avoids rebuilding the list for each row. Single recording uploads merge into the current draft. |

The launcher has a reserved header position on phones and short windows. Landscape phones show more room before the text. Small phones reserve extra space above Contact. The mobile footer is opaque. Data-saving and very limited phones get a still of the room.

Keyboard traversal continued past the initial eight stops on all 35 routes in a separate reduced-motion run. The local accessibility evidence uses browser accessibility trees. A real screen reader and phone still need hands-on checks.

## Performance and safety

The production build passed and all 450 unit tests passed with one worker and a 15-second timeout. The clock test covers local time, its shared spindle, the second hand, midnight after a suspended tab and reduced motion. All 37 public WebP files passed format checks.

After conversion, the room averaged 60 fps idle at both widths. Scrolling averaged 54 fps at 1440 × 900 and 58 fps at 390 × 844. The longest intervals were 183 ms and 100 ms respectively. Unit tests ran concurrently, so the difference from the baseline cannot be attributed to the rendering changes alone. The new room still is slightly larger, at 190,504 bytes.

### Earlier baseline

Local Chrome on this laptop, using a production build. In a six-second animation-frame sample, the home page averaged 60 fps idle at both widths. While scrolling it averaged 57 fps at 1440 × 900 and 60 fps at 390 × 844. The longest desktop frame interval was 150 ms. These measure browser frame callbacks, not a physical phone’s GPU. The first mobile Lighthouse run scored 75 performance, 96 accessibility, 100 best practices and 100 SEO. First and largest contentful paint were both 1.2 seconds, with 1,270 ms total blocking time.

The browser policy restricts framing to this origin for Studio previews, prevents object embeds, restricts the base URL, disables camera and geolocation, preserves same-origin microphone use and prevents MIME sniffing. The local pattern check found no matches for common private keys and provider tokens in tracked files. That is not a guarantee. [Credits](CREDITS.md) cover the assets, fonts and speech model.

GitHub Actions runs the [portfolio workflow](.github/workflows/portfolio.yml) on pushes and pull requests. It scans the checkout with Gitleaks, runs the unit tests and divides the browser tests across six jobs. Gitleaks 8.24.3 also found no leaks in the local release snapshot.

## Launch

The routing update passed all eight [hosted checks](https://github.com/harshith-kumar4452/My-portifolio/actions/runs/52456590703), including 129 browser tests with seven retries. On repeated local runs Playwright’s automatic scrolling sometimes moved the project out of view before the click. The test now verifies that the section is aligned, waits for the link to settle under the pointer, and clicks its visible centre. Four consecutive local runs returned to the project wall with the overlay closed and page controls active.

The scroll fix passed six local checks and all eight [follow-up jobs](https://github.com/harshith-kumar4452/My-portifolio/actions/runs/52454799828). The production overlay scrolled 428 pixels with Page Down. A separate live check through **See my projects** revealed that the browser could return to the right address with the overlay still open. The same path failed in local Chrome. The homepage jump and the two links to the main content now use the site router. A regression test checks that the overlay closes and the page becomes interactive again.

The guide opened on the live domain. Contact delivery passed in the isolated test inbox. The production contact form was cleared without submission.

The repeat run after the launch caught a case-study scroll failure. A late first paint could leave the opening animation blocking scroll after the camera had arrived. The follow-up stops the scroll lock at camera arrival and checks vertical scrolling before sending a wheel event.

The production domain returned HTTP 200 for the homepage, privacy, sign-in, the guide, counts and all three new case studies. The live clock advanced. The site remembered light mode after a reload and switched back to dark. A signed-out visit to Studio redirected to sign-in. One visitor was counted and one test question reached the database. The question and its count were removed and verified absent. The verification visit remains in the visitor total.

Signing in, publishing and restoring were tested on the connected preview before launch. Production served the restored headline on both the homepage and in the guide. No separate owner session was started on the production domain. The local Chrome run of the theme build had 127 first-pass results and one Wanderly retry. The following commit fixed early typing and passed that check on GitHub.

Supabase quoted $0 per month for the new Mumbai project. The migration created the Studio schema and both storage buckets. A transaction using the server role recorded one visit and one question, then rolled back. A second query confirmed zero rows in both stores. No real user messages were involved.

One confirmed account has Studio owner access. Public sign-ups are disabled. All three environment variables are configured for Production and the workspace preview only. The preview returned the expected question count and saved one test question to the real inbox. Both the test record and its count were removed. Preview traffic is excluded from visitor analytics.

The full pre-release run caught a caption delay. The player now updates the sentence and highlight together and checks the audio clock again after a 3D render. Four consecutive Chrome runs passed the original 150 ms limit.

The project wall now responds to keyboard focus that arrives before the room is ready. Four consecutive focus tests passed, followed by all 127 local Chrome tests without retries in 15.2 minutes before the theme update.

Hosted tests on software graphics exposed slow interactions. The room now draws less often on software renderers to leave time for clicks, captions and scrolling. The tradeoff is less fluid 3D animation on those devices. The jar and character follow elapsed time more closely. Menu clicks and guide navigation share a fixed scroll duration. Wanderly reads the current question even when typing starts during page load.

The owner signed in to the connected preview. Messages, Visits, Voice and Mini Harshith loaded. A saved headline survived a reload, appeared in private preview and stayed out of the visitor view until publication. History restored the original. The visitor view and database both confirmed the restoration. The history retains the test and recovery entries.

No live voice call, physical microphone, physical phone, real screen reader, human voice comparison or updated résumé was available for this review.

